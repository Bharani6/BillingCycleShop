import { Injectable, computed, signal } from '@angular/core';
import {
  DEFAULT_SHOP_SETTINGS,
  createBlankItem,
  createNewInvoiceDraft,
  createSampleInvoice,
  generateId,
} from '../data/billing-defaults';
import { Invoice, InvoiceItem, ShopSettings } from '../models/billing.model';
import { getFinancialYear } from '../../shared/utils/indian-format';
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

  startNewInvoice(): void {
    const settings = this._settings();
    const invoiceNo = this.formatInvoiceNo(settings.nextInvoiceSeq);
    const fresh = createNewInvoiceDraft(settings, invoiceNo);
    this._draft.set(fresh);
    this.saveDraft(fresh);
  }

  loadSampleIntoDraft(): void {
    const sample = createSampleInvoice();
    this._draft.set(sample);
    this.saveDraft(sample);
  }

  saveCurrentDraft(): Invoice {
    const current = this._draft();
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
      items: cleanedItems,
      createdAt: existingIdx >= 0 ? this._invoices()[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      this._invoices.update((list) =>
        list.map((inv) => (inv.id === savedInvoice.id ? savedInvoice : inv)),
      );
    } else {
      this._invoices.update((list) => [savedInvoice, ...list]);
      // Advance sequence number if the saved invoice matches the current nextInvoiceSeq
      const s = this._settings();
      const seqMatch = savedInvoice.invoiceNo.match(/\/(\d+)$/);
      const usedSeq = seqMatch ? Number(seqMatch[1]) : NaN;
      if (!Number.isNaN(usedSeq) && usedSeq >= s.nextInvoiceSeq) {
        this.updateSettings({ nextInvoiceSeq: usedSeq + 1 });
      }
    }

    this._draft.set(savedInvoice);
    this.persistInvoices();
    this.saveDraft(savedInvoice);
    return savedInvoice;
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
    const copy: Invoice = {
      ...this.cloneInvoice(found),
      id: generateId('inv'),
      invoiceNo: this.formatInvoiceNo(settings.nextInvoiceSeq),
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
      this._invoices.set(parsed.invoices);
      this.persistInvoices();
      return { ok: true, count: parsed.invoices.length };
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
      return Array.isArray(parsed) ? parsed : [];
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
