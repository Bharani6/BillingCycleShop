import { Injectable, computed, signal } from '@angular/core';
import {
  DEFAULT_SHOP_SETTINGS,
  createBlankItem,
  createNewInvoiceDraft,
  createSampleInvoice,
  generateId,
} from '../data/billing-defaults';
import { Invoice, InvoiceItem, ShopSettings } from '../models/billing.model';
import { getFinancialYear, getTodayIso } from '../../shared/utils/indian-format';
import {
  calculateDiscountFromNetPayable,
  calculateInvoiceTotals,
} from '../../shared/utils/invoice-calc';

const STORAGE_KEYS = {
  settings: 'scm_billing_settings_v1',
  invoices: 'scm_billing_invoices_v1',
  draft: 'scm_billing_draft_v1',
};

interface BackupPayload {
  version: number;
  exportedAt: string;
  settings: ShopSettings;
  invoices: Invoice[];
}

export type SaveInvoiceResult =
  | { ok: true; invoice: Invoice }
  | { ok: false; error: string };

@Injectable({ providedIn: 'root' })
export class BillingStoreService {
  private readonly _settings = signal<ShopSettings>(this.loadSettings());
  private readonly _invoices = signal<Invoice[]>(this.loadInvoices());
  private readonly _draft = signal<Invoice>(this.loadInitialDraft());

  readonly settings = this._settings.asReadonly();
  readonly invoices = this._invoices.asReadonly();
  readonly draft = this._draft.asReadonly();

  readonly computedDraft = computed(() => {
    const inv = this._draft();
    const { lines, totals } = calculateInvoiceTotals(inv.items);
    return { invoice: inv, lines, totals };
  });

  readonly isEditingSavedInvoice = computed(() => {
    const draftId = this._draft().id;
    return this._invoices().some((i) => i.id === draftId);
  });

  readonly nextInvoiceNoPreview = computed(() => {
    const s = this._settings();
    const fy = getFinancialYear(this._draft().date);
    return `${s.invoicePrefix}/${fy}/${s.nextInvoiceSeq}`;
  });

  formatInvoiceNo(seq: number, dateStr?: string): string {
    const s = this._settings();
    const fy = getFinancialYear(dateStr);
    const prefix = (s.invoicePrefix || 'SCM').trim().toUpperCase();
    return `${prefix}/${fy}/${seq}`;
  }

  updateDraft(patch: Partial<Invoice>): void {
    this._draft.update((current) => {
      const next: Invoice = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      this.saveDraft(next);
      return next;
    });
  }

  updateDraftItem(itemId: string, patch: Partial<InvoiceItem>): void {
    this._draft.update((current) => {
      const items = current.items.map((item) => {
        if (item.id !== itemId) return item;
        const updated: InvoiceItem = { ...item, ...patch };
        if (
          updated.targetNetAmount !== undefined &&
          updated.targetNetAmount !== null &&
          Number.isFinite(Number(updated.targetNetAmount))
        ) {
          const gross = (Number(updated.qty) || 0) * (Number(updated.rate) || 0);
          updated.discount = calculateDiscountFromNetPayable(
            gross,
            Number(updated.targetNetAmount),
            Number(updated.cgstRate) || 0,
            Number(updated.sgstRate) || 0,
          );
        }
        return updated;
      });
      const next = { ...current, items, updatedAt: new Date().toISOString() };
      this.saveDraft(next);
      return next;
    });
  }

  addDraftItem(): InvoiceItem {
    const item = createBlankItem(this._settings());
    this._draft.update((current) => {
      const next = {
        ...current,
        items: [...current.items, item],
        updatedAt: new Date().toISOString(),
      };
      this.saveDraft(next);
      return next;
    });
    return item;
  }

  removeDraftItem(itemId: string): void {
    this._draft.update((current) => {
      const remaining = current.items.filter((item) => item.id !== itemId);
      const items = remaining.length > 0 ? remaining : [createBlankItem(this._settings())];
      const next = { ...current, items, updatedAt: new Date().toISOString() };
      this.saveDraft(next);
      return next;
    });
  }

  duplicateDraftItem(itemId: string): void {
    this._draft.update((current) => {
      const idx = current.items.findIndex((i) => i.id === itemId);
      if (idx === -1) return current;
      const original = current.items[idx];
      const copy: InvoiceItem = { ...original, id: generateId('item') };
      const items = [...current.items];
      items.splice(idx + 1, 0, copy);
      const next = { ...current, items, updatedAt: new Date().toISOString() };
      this.saveDraft(next);
      return next;
    });
  }

  private extractTrailingSeq(invoiceNo: string): number {
    const match = String(invoiceNo || '').trim().match(/(\d+)\s*$/);
    const num = match ? Number(match[1]) : NaN;
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  private normalizeInvoiceNo(invoiceNo: string): string {
    return String(invoiceNo || '').trim().toUpperCase();
  }

  private getHighestSavedSeq(): number {
    let max = 0;
    for (const inv of this._invoices()) {
      const seq = this.extractTrailingSeq(inv.invoiceNo);
      if (seq > max) max = seq;
    }
    return max;
  }

  private sortAndDedupeInvoices(list: Invoice[]): Invoice[] {
    const byNo = new Map<string, Invoice>();
    for (const inv of list) {
      const key = this.normalizeInvoiceNo(inv.invoiceNo);
      if (!key) continue;
      const existing = byNo.get(key);
      if (!existing || (inv.updatedAt || '') >= (existing.updatedAt || '')) {
        byNo.set(key, { ...inv, invoiceNo: key });
      }
    }
    return Array.from(byNo.values()).sort((a, b) => {
      const seqDiff = this.extractTrailingSeq(b.invoiceNo) - this.extractTrailingSeq(a.invoiceNo);
      if (seqDiff !== 0) return seqDiff;
      return b.invoiceNo.localeCompare(a.invoiceNo);
    });
  }

  private computeNextAvailableSeq(): number {
    const settingsSeq = Math.max(1, Number(this._settings().nextInvoiceSeq) || 1);
    const highestSaved = this.getHighestSavedSeq();
    return Math.max(settingsSeq, highestSaved + 1);
  }

  startNewInvoice(): void {
    // Never increment sequence here — only advance when an invoice is actually saved/finished.
    const nextSeq = this.computeNextAvailableSeq();
    const invoiceNo = this.formatInvoiceNo(nextSeq);
    const fresh = createNewInvoiceDraft(this._settings(), invoiceNo);
    this._draft.set(fresh);
    this.saveDraft(fresh);
  }

  loadSampleIntoDraft(): void {
    const sample = createSampleInvoice();
    this._draft.set(sample);
    this.saveDraft(sample);
  }

  saveCurrentDraft(): SaveInvoiceResult {
    const current = this._draft();
    const normalizedNo = this.normalizeInvoiceNo(current.invoiceNo);
    if (!normalizedNo) {
      return { ok: false, error: 'Invoice No cannot be empty.' };
    }

    const address = (current.customerAddress || '').trim();
    const sellerName = (current.sellerName || this._settings().defaultSellerName || '').trim();
    const missing: string[] = [];
    if (!address) missing.push('Customer Address');
    if (!sellerName) missing.push('Seller Name');
    if (missing.length > 0) {
      return {
        ok: false,
        error: `Please fill required field${missing.length > 1 ? 's' : ''}: ${missing.join(' and ')}.`,
      };
    }

    // Hard block: never allow two different invoices to share the same Invoice No.
    const duplicate = this._invoices().find(
      (inv) =>
        inv.id !== current.id && this.normalizeInvoiceNo(inv.invoiceNo) === normalizedNo,
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Invoice No ${normalizedNo} already exists. Duplicate invoice numbers are not allowed.`,
      };
    }

    const now = new Date().toISOString();
    const cleanedItems = current.items.map((item) => ({
      ...item,
      qty: Math.max(0, Number(item.qty) || 0),
      rate: Math.max(0, Number(item.rate) || 0),
      discount: Math.max(0, Number(item.discount) || 0),
      cgstRate: Math.max(0, Number(item.cgstRate) || 0),
      sgstRate: Math.max(0, Number(item.sgstRate) || 0),
    }));

    const existingIdx = this._invoices().findIndex((inv) => inv.id === current.id);
    const savedInvoice: Invoice = {
      ...current,
      invoiceNo: normalizedNo,
      customerAddress: address,
      sellerName,
      items: cleanedItems,
      createdAt: existingIdx >= 0 ? this._invoices()[existingIdx].createdAt : now,
      updatedAt: now,
    };

    const nextList =
      existingIdx >= 0
        ? this._invoices().map((inv) => (inv.id === savedInvoice.id ? savedInvoice : inv))
        : [savedInvoice, ...this._invoices()];

    const ordered = this.sortAndDedupeInvoices(nextList);
    this._invoices.set(ordered);

    // Advance nextInvoiceSeq ONLY after a bill is saved/finished.
    const s = this._settings();
    const usedSeq = this.extractTrailingSeq(savedInvoice.invoiceNo);
    const nextSeq = Math.max(s.nextInvoiceSeq, usedSeq + 1, this.getHighestSavedSeq() + 1);
    if (nextSeq > s.nextInvoiceSeq) {
      this.updateSettings({ nextInvoiceSeq: nextSeq });
    }

    this._draft.set(savedInvoice);
    this.persistInvoices();
    this.saveDraft(savedInvoice);
    return { ok: true, invoice: savedInvoice };
  }

  editSavedInvoice(invoiceId: string): boolean {
    const found = this._invoices().find((i) => i.id === invoiceId);
    if (!found) return false;
    const cloned = this.cloneInvoice(found);
    this._draft.set(cloned);
    this.saveDraft(cloned);
    return true;
  }

  duplicateSavedInvoice(invoiceId: string): Invoice | null {
    const found = this._invoices().find((i) => i.id === invoiceId);
    if (!found) return null;
    const now = new Date().toISOString();
    const settings = this._settings();
    const nextSeq = this.computeNextAvailableSeq();
    const copy: Invoice = {
      ...this.cloneInvoice(found),
      id: generateId('inv'),
      invoiceNo: this.formatInvoiceNo(nextSeq),
      date: createNewInvoiceDraft(settings, '').date,
      items: found.items.map((item) => ({ ...item, id: generateId('item') })),
      createdAt: now,
      updatedAt: now,
    };
    this._draft.set(copy);
    this.saveDraft(copy);
    return copy;
  }

  deleteSavedInvoice(invoiceId: string): void {
    this._invoices.update((list) => list.filter((i) => i.id !== invoiceId));
    this.persistInvoices();
  }

  updateSettings(patch: Partial<ShopSettings>): void {
    this._settings.update((current) => {
      const next: ShopSettings = { ...current, ...patch };
      this.persistSettings(next);
      return next;
    });
  }

  resetSettingsToDefault(): void {
    this._settings.set({ ...DEFAULT_SHOP_SETTINGS, terms: [...DEFAULT_SHOP_SETTINGS.terms] });
    this.persistSettings(this._settings());
  }

  exportBackupJson(): string {
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: this._settings(),
      invoices: this._invoices(),
    };
    return JSON.stringify(payload, null, 2);
  }

  importBackupJson(rawJson: string): { ok: boolean; count: number; error?: string } {
    try {
      const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
      if (!parsed || !Array.isArray(parsed.invoices)) {
        return { ok: false, count: 0, error: 'Invalid backup file: missing invoices list.' };
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        const mergedSettings: ShopSettings = {
          ...DEFAULT_SHOP_SETTINGS,
          ...parsed.settings,
          terms: Array.isArray(parsed.settings.terms)
            ? parsed.settings.terms
            : [...DEFAULT_SHOP_SETTINGS.terms],
        };
        this._settings.set(mergedSettings);
        this.persistSettings(mergedSettings);
      }
      const cleaned = this.sortAndDedupeInvoices(parsed.invoices);
      this._invoices.set(cleaned);
      this.persistInvoices();
      const nextSeq = Math.max(this._settings().nextInvoiceSeq, this.getHighestSavedSeq() + 1);
      if (nextSeq > this._settings().nextInvoiceSeq) {
        this.updateSettings({ nextInvoiceSeq: nextSeq });
      }
      return { ok: true, count: cleaned.length };
    } catch {
      return { ok: false, count: 0, error: 'Could not read JSON file.' };
    }
  }

  private cloneInvoice(inv: Invoice): Invoice {
    return {
      ...inv,
      items: inv.items.map((item) => ({ ...item })),
    };
  }

  private loadSettings(): ShopSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.settings);
      if (!raw) return { ...DEFAULT_SHOP_SETTINGS, terms: [...DEFAULT_SHOP_SETTINGS.terms] };
      const parsed = JSON.parse(raw) as Partial<ShopSettings>;
      const merged: ShopSettings = {
        ...DEFAULT_SHOP_SETTINGS,
        ...parsed,
        terms: Array.isArray(parsed.terms) ? parsed.terms : [...DEFAULT_SHOP_SETTINGS.terms],
      };
      // Migrate previous default owner phone/WhatsApp numbers if still saved locally
      const oldNumbers: Array<{ compact: string; spaced: string }> = [
        { compact: '8610484317', spaced: '86104 84317' },
        { compact: '9994837179', spaced: '99948 37179' },
      ];
      let migrated = false;
      for (const old of oldNumbers) {
        if (merged.phones.includes(old.compact)) {
          merged.phones = merged.phones.replace(old.compact, '9498034960');
          migrated = true;
        }
        if (merged.ownerWhatsApp.replace(/\s+/g, '').includes(old.compact)) {
          merged.ownerWhatsApp = merged.ownerWhatsApp
            .replace(old.spaced, '94980 34960')
            .replace(old.compact, '9498034960');
          migrated = true;
        }
      }
      if (migrated) {
        this.persistSettings(merged);
      }
      return merged;
    } catch {
      return { ...DEFAULT_SHOP_SETTINGS, terms: [...DEFAULT_SHOP_SETTINGS.terms] };
    }
  }

  private loadInvoices(): Invoice[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.invoices);
      if (!raw) {
        const seeded = [createSampleInvoice()];
        localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw) as Invoice[];
      if (!Array.isArray(parsed)) return [];
      const ordered = this.sortAndDedupeInvoices(parsed);
      if (ordered.length !== parsed.length) {
        localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(ordered));
      }
      return ordered;
    } catch {
      return [];
    }
  }

  private loadInitialDraft(): Invoice {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.draft);
      if (raw) {
        const parsed = JSON.parse(raw) as Invoice;
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          const savedList = this._invoices();
          const normalizedDraftNo = this.normalizeInvoiceNo(parsed.invoiceNo);
          const isSavedById = savedList.some((inv) => inv.id === parsed.id);
          const collidesWithOther =
            !isSavedById &&
            savedList.some((inv) => this.normalizeInvoiceNo(inv.invoiceNo) === normalizedDraftNo);

          if (collidesWithOther) {
            const freshNo = this.formatInvoiceNo(this.computeNextAvailableSeq());
            const corrected = {
              ...parsed,
              invoiceNo: freshNo,
              date: getTodayIso(),
              updatedAt: new Date().toISOString(),
            };
            this.saveDraft(corrected);
            return corrected;
          }

          const isBlankDraft =
            !parsed.customerName.trim() &&
            !parsed.customerMobile.trim() &&
            !parsed.customerAddress.trim() &&
            parsed.items.every(
              (item) => !item.description.trim() && !(Number(item.rate) > 0) && !(Number(item.discount) > 0),
            );
          const today = getTodayIso();
          if (isBlankDraft && parsed.date !== today) {
            const refreshed = { ...parsed, date: today, updatedAt: new Date().toISOString() };
            this.saveDraft(refreshed);
            return refreshed;
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh invoice below
    }
    const settings = this.loadSettings();
    const fy = getFinancialYear();
    return createNewInvoiceDraft(settings, `${settings.invoicePrefix}/${fy}/${settings.nextInvoiceSeq}`);
  }

  private persistSettings(settings: ShopSettings): void {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Storage quota or unavailable
    }
  }

  private persistInvoices(): void {
    try {
      localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(this._invoices()));
    } catch {
      // Storage quota or unavailable
    }
  }

  private saveDraft(draft: Invoice): void {
    try {
      localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(draft));
    } catch {
      // Storage quota or unavailable
    }
  }
}
