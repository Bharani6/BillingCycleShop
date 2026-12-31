import { Injectable, signal } from '@angular/core';

export interface WhatsAppStatusResponse {
  ok: boolean;
  connected: boolean;
  status: 'connecting' | 'qr' | 'connected' | 'disconnected' | 'offline';
  qrDataUrl: string | null;
  user: { id: string; name: string; phone: string } | null;
  error?: string | null;
}

export interface SendPdfResponse {
  ok: boolean;
  jid?: string;
  phone?: string;
  fileName?: string;
  needsLink?: boolean;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class WhatsAppApiService {
  readonly baseUrl = this.resolveBaseUrl();
  readonly state = signal<WhatsAppStatusResponse>({
    ok: false,
    connected: false,
    status: 'offline',
    qrDataUrl: null,
    user: null,
  });

  private resolveBaseUrl(): string {
    if (typeof window === 'undefined') return 'http://127.0.0.1:3001';
    const custom = localStorage.getItem('scm_wa_server_url');
    if (custom && custom.trim()) return custom.trim().replace(/\/+$/, '');
    const host = window.location.hostname || '127.0.0.1';
    return `http://${host}:3001`;
  }

  async refreshStatus(): Promise<WhatsAppStatusResponse> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${this.baseUrl}/api/status`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as WhatsAppStatusResponse;
      this.state.set(data);
      return data;
    } catch {
      const offline: WhatsAppStatusResponse = {
        ok: false,
        connected: false,
        status: 'offline',
        qrDataUrl: null,
        user: null,
        error: 'WhatsApp server is not running.',
      };
      this.state.set(offline);
      return offline;
    }
  }

  async sendPdf(phone: string, fileName: string, pdfBlob: Blob): Promise<SendPdfResponse> {
    const formData = new FormData();
    formData.append('phone', phone);
    formData.append('fileName', fileName);
    formData.append('pdf', pdfBlob, fileName);

    try {
      const res = await fetch(`${this.baseUrl}/api/send-pdf`, {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as SendPdfResponse;
      return data;
    } catch {
      return {
        ok: false,
        error: 'WhatsApp server is not running. Start it with "npm run whatsapp-server".',
      };
    }
  }

  async logout(): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/api/logout`, { method: 'POST' });
    } finally {
      await this.refreshStatus();
    }
  }
}
