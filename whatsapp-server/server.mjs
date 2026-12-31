import express from 'express';
import cors from 'cors';
import multer from 'multer';
import pino from 'pino';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AUTH_DIR = path.join(__dirname, 'auth_info');
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const logger = pino({ level: 'silent' });

let sock = null;
let status = 'connecting'; // 'connecting' | 'qr' | 'connected' | 'disconnected'
let qrDataUrl = null;
let connectedUser = null;
let lastError = null;
let reconnectTimer = null;
let isStarting = false;

function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

function clearAuthDir() {
  if (fs.existsSync(AUTH_DIR)) {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  }
}

function extractPhoneFromJid(jid) {
  if (!jid) return '';
  const num = jid.split('@')[0].split(':')[0];
  return num.length === 12 && num.startsWith('91')
    ? `+91 ${num.slice(2, 7)} ${num.slice(7)}`
    : `+${num}`;
}

async function startWhatsApp() {
  if (isStarting) return;
  isStarting = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  try {
    status = 'connecting';
    lastError = null;
    fs.mkdirSync(AUTH_DIR, { recursive: true });

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      version = undefined;
    }

    sock = makeWASocket({
      ...(version ? { version } : {}),
      auth: state,
      logger,
      printQRInTerminal: false,
      browser: ['Sathya Cycle Mart Billing', 'Chrome', '1.0.0'],
      syncFullHistory: false,
      markOnlineOnConnect: false,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        status = 'qr';
        qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
        connectedUser = null;
        console.log('[WhatsApp] QR code ready — open the billing app to link WhatsApp.');
      }

      if (connection === 'open') {
        status = 'connected';
        qrDataUrl = null;
        const jid = sock?.user?.id || '';
        connectedUser = {
          id: jid,
          name: sock?.user?.name || 'Owner WhatsApp',
          phone: extractPhoneFromJid(jid),
        };
        console.log(`[WhatsApp] Connected as ${connectedUser.phone} (${connectedUser.name})`);
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;
        connectedUser = null;
        qrDataUrl = null;

        if (loggedOut) {
          console.log('[WhatsApp] Device logged out — clearing session & generating new QR...');
          status = 'disconnected';
          clearAuthDir();
          reconnectTimer = setTimeout(() => startWhatsApp(), 1500);
        } else {
          status = 'connecting';
          console.log(`[WhatsApp] Connection closed (${statusCode || 'unknown'}), reconnecting...`);
          reconnectTimer = setTimeout(() => startWhatsApp(), 2500);
        }
      }
    });
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    status = 'disconnected';
    console.error('[WhatsApp] Startup error:', lastError);
    reconnectTimer = setTimeout(() => startWhatsApp(), 4000);
  } finally {
    isStarting = false;
  }
}

app.get('/api/status', (_req, res) => {
  res.json({
    ok: true,
    connected: status === 'connected',
    status,
    qrDataUrl,
    user: connectedUser,
    error: lastError,
  });
});

app.post('/api/send-pdf', upload.single('pdf'), async (req, res) => {
  try {
    if (status !== 'connected' || !sock) {
      return res.status(503).json({
        ok: false,
        needsLink: true,
        error: 'WhatsApp is not linked yet. Scan the QR code once to connect.',
      });
    }

    const phone = normalizeIndianPhone(req.body?.phone);
    if (!phone || phone.length < 10) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid customer mobile number.' });
    }

    if (!req.file || !req.file.buffer?.length) {
      return res.status(400).json({ ok: false, error: 'PDF file is missing.' });
    }

    const fileName = String(req.body?.fileName || 'Invoice.pdf').replace(/[^a-zA-Z0-9._-]+/g, '-');
    const lookupJid = `${phone}@s.whatsapp.net`;

    let targetJid = lookupJid;
    try {
      const results = await sock.onWhatsApp(lookupJid);
      if (Array.isArray(results) && results.length > 0) {
        if (!results[0].exists) {
          return res.status(404).json({
            ok: false,
            error: `The number +${phone} is not registered on WhatsApp.`,
          });
        }
        targetJid = results[0].jid || lookupJid;
      }
    } catch {
      // Proceed with normalized JID if lookup transiently fails
    }

    // Send ONLY the PDF document with NO text message / NO caption
    await sock.sendMessage(targetJid, {
      document: req.file.buffer,
      mimetype: 'application/pdf',
      fileName,
    });

    console.log(`[WhatsApp] Sent PDF "${fileName}" to ${targetJid}`);
    return res.json({
      ok: true,
      jid: targetJid,
      phone: `+${phone}`,
      fileName,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send PDF on WhatsApp.';
    console.error('[WhatsApp] Send error:', message);
    return res.status(500).json({ ok: false, error: message });
  }
});

app.post('/api/logout', async (_req, res) => {
  try {
    if (sock) {
      await sock.logout().catch(() => undefined);
    }
  } finally {
    clearAuthDir();
    status = 'disconnected';
    connectedUser = null;
    qrDataUrl = null;
    reconnectTimer = setTimeout(() => startWhatsApp(), 800);
  }
  res.json({ ok: true });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[WhatsApp Server] Listening on http://127.0.0.1:${PORT}`);
  startWhatsApp();
});
