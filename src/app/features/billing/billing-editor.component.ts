import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BillingStoreService } from '../../core/services/billing-store.service';
import { InvoiceExportService } from '../../core/services/invoice-export.service';
import { WhatsAppApiService } from '../../core/services/whatsapp-api.service';
import { InvoiceItem, PaymentModeOption } from '../../core/models/billing.model';
import { InvoiceSheetComponent } from '../../shared/components/invoice-sheet/invoice-sheet.component';
import {
  formatINR,
  formatSignedRoundOff,
  sanitizeWhatsAppPhone,
} from '../../shared/utils/indian-format';

interface ToastBanner {
  type: 'success' | 'info' | 'warning';
  text: string;
}

interface PendingWhatsAppSend {
  blob: Blob;
  fileName: string;
  customerPhone: string;
  invoiceNo: string;
}

@Component({
  selector: 'app-billing-editor',
  standalone: true,
  imports: [FormsModule, RouterLink, InvoiceSheetComponent],
  templateUrl: './billing-editor.component.html',
  styleUrl: './billing-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BillingEditorComponent implements AfterViewInit, OnDestroy {
  readonly store = inject(BillingStoreService);
  readonly waApi = inject(WhatsAppApiService);
  private readonly exporter = inject(InvoiceExportService);

  @ViewChild('previewViewport') previewViewport?: ElementRef<HTMLDivElement>;
  @ViewChild('invoiceSheetHost') invoiceSheetHost?: ElementRef<HTMLDivElement>;

  readonly paymentModes: PaymentModeOption[] = [
    'Cash/UPI',
    'Cash',
    'UPI',
    'Card',
    'Bank Transfer',
  ];

  readonly mobileView = signal<'form' | 'preview'>('form');
  readonly expandedTaxItems = signal<Set<string>>(new Set());
  readonly isBusy = signal<boolean>(false);
  readonly busyLabel = signal<string>('');
  readonly toast = signal<ToastBanner | null>(null);
  readonly showQrModal = signal<boolean>(false);
  readonly previewScale = signal<number>(0.78);

  readonly draft = this.store.draft;
  readonly settings = this.store.settings;
  readonly computedData = this.store.computedDraft;

  readonly customerPhoneDigits = computed(() =>
    sanitizeWhatsAppPhone(this.draft().customerMobile),
  );
  readonly isCustomerPhoneValid = computed(() => this.customerPhoneDigits().length >= 10);

  readonly scaledSheetHeight = computed(() => Math.round(1123 * this.previewScale()));
  readonly scaledSheetWidth = computed(() => Math.round(794 * this.previewScale()));

  private resizeObserver?: ResizeObserver;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private qrPollTimer?: ReturnType<typeof setInterval>;
  private pendingSend: PendingWhatsAppSend | null = null;

  ngAfterViewInit(): void {
    this.observePreviewWidth();
    void this.waApi.refreshStatus();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.stopQrPolling();
  }

  private observePreviewWidth(): void {
    const el = this.previewViewport?.nativeElement;
    if (!el) return;

    const recalc = () => {
      const available = el.clientWidth - 28;
      if (available > 0) {
        const nextScale = Math.min(1, Math.max(0.38, available / 794));
        this.previewScale.set(Number(nextScale.toFixed(3)));
      }
    };

    recalc();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(recalc);
      this.resizeObserver.observe(el);
    }
  }

  setMobileView(view: 'form' | 'preview'): void {
    this.mobileView.set(view);
    if (view === 'preview') {
      setTimeout(() => this.observePreviewWidth(), 50);
    }
  }

  updateField<K extends keyof ReturnType<typeof this.draft>>(
    key: K,
    value: ReturnType<typeof this.draft>[K],
  ): void {
    this.store.updateDraft({ [key]: value });
  }

  updateItemField<K extends keyof InvoiceItem>(itemId: string, key: K, value: InvoiceItem[K]): void {
    this.store.updateDraftItem(itemId, { [key]: value });
  }

  updateItemNumber(itemId: string, key: 'qty' | 'rate' | 'discount' | 'cgstRate' | 'sgstRate', raw: string | number): void {
    const parsed = Number(raw);
    this.store.updateDraftItem(itemId, {
      [key]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
    });
  }

  toggleItemTaxDetails(itemId: string): void {
    this.expandedTaxItems.update((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  isTaxExpanded(itemId: string): boolean {
    return this.expandedTaxItems().has(itemId);
  }

  addItem(): void {
    this.store.addDraftItem();
  }

  removeItem(itemId: string): void {
    this.store.removeDraftItem(itemId);
  }

  duplicateItem(itemId: string): void {
    this.store.duplicateDraftItem(itemId);
  }

  getCalculatedLine(itemId: string) {
    return this.computedData().lines.find((l) => l.id === itemId);
  }

  fmt(value: number): string {
    return formatINR(value, true);
  }

  fmtRoundOff(value: number): string {
    return formatSignedRoundOff(value);
  }

  onSaveInvoice(): void {
    const saved = this.store.saveCurrentDraft();
    this.showToast('success', `Saved invoice ${saved.invoiceNo} in invoice history.`);
  }

  onNewBill(): void {
    this.store.startNewInvoice();
    this.expandedTaxItems.set(new Set());
    this.showToast('info', `Started new invoice ${this.draft().invoiceNo}.`);
  }

  onLoadSample(): void {
    this.store.loadSampleIntoDraft();
    this.showToast('info', 'Loaded sample Rajesh Kumar bill (SCM/2025-26/1042) to preview exact layout.');
  }

  onPrint(): void {
    this.store.saveCurrentDraft();
    this.exporter.printCurrentInvoice();
  }

  async onDownloadPdf(): Promise<void> {
    const sheetEl = this.getSheetElement();
    if (!sheetEl) return;
    await this.runExport('Generating PDF...', async () => {
      const saved = this.store.saveCurrentDraft();
      const fileName = this.exporter.buildFileName(saved.invoiceNo, saved.customerName, 'pdf');
      await this.exporter.downloadPdf(sheetEl, fileName);
      this.showToast('success', `Downloaded ${fileName} (saved in Invoices).`);
    });
  }

  async onDownloadPng(): Promise<void> {
    const sheetEl = this.getSheetElement();
    if (!sheetEl) return;
    await this.runExport('Generating Image...', async () => {
      const saved = this.store.saveCurrentDraft();
      const fileName = this.exporter.buildFileName(saved.invoiceNo, saved.customerName, 'png');
      await this.exporter.downloadPng(sheetEl, fileName);
      this.showToast('success', `Downloaded image ${fileName}.`);
    });
  }

  async onSendWhatsApp(): Promise<void> {
    if (!this.isCustomerPhoneValid()) {
      this.showToast('warning', 'Please enter a valid 10-digit customer mobile number first.');
      return;
    }

    const sheetEl = this.getSheetElement();
    if (!sheetEl) return;

    await this.runExport('Sending PDF on WhatsApp...', async () => {
      const saved = this.store.saveCurrentDraft();
      const fileName = this.exporter.buildFileName(saved.invoiceNo, saved.customerName, 'pdf');
      const blob = await this.exporter.generatePdfBlob(sheetEl);

      // Check WhatsApp server connection
      const status = await this.waApi.refreshStatus();
      if (status.status === 'offline') {
        this.showToast(
          'warning',
          'WhatsApp server is not running. Start it with "npm run whatsapp-server" and click again.',
          7000,
        );
        return;
      }

      if (!status.connected) {
        // Show minimal QR popup once; PDF sends automatically the moment it connects!
        this.pendingSend = {
          blob,
          fileName,
          customerPhone: saved.customerMobile,
          invoiceNo: saved.invoiceNo,
        };
        this.showQrModal.set(true);
        this.startQrPolling();
        return;
      }

      const res = await this.waApi.sendPdf(saved.customerMobile, fileName, blob);
      if (res.ok) {
        this.showToast(
          'success',
          `PDF sent directly to ${res.phone || saved.customerMobile} on WhatsApp!`,
          6000,
        );
      } else if (res.needsLink) {
        this.pendingSend = {
          blob,
          fileName,
          customerPhone: saved.customerMobile,
          invoiceNo: saved.invoiceNo,
        };
        this.showQrModal.set(true);
        this.startQrPolling();
      } else {
        this.showToast('warning', res.error || 'Could not send PDF on WhatsApp.');
      }
    });
  }

  closeQrModal(): void {
    this.showQrModal.set(false);
    this.pendingSend = null;
    this.stopQrPolling();
  }

  private startQrPolling(): void {
    this.stopQrPolling();
    this.qrPollTimer = setInterval(async () => {
      const status = await this.waApi.refreshStatus();
      if (status.connected) {
        this.stopQrPolling();
        this.showQrModal.set(false);
        const pending = this.pendingSend;
        this.pendingSend = null;
        if (pending) {
          this.isBusy.set(true);
          this.busyLabel.set('Sending PDF on WhatsApp...');
          try {
            const res = await this.waApi.sendPdf(
              pending.customerPhone,
              pending.fileName,
              pending.blob,
            );
            if (res.ok) {
              this.showToast(
                'success',
                `WhatsApp linked & PDF sent directly to ${res.phone || pending.customerPhone}!`,
                6000,
              );
            } else {
              this.showToast('warning', res.error || 'Linked, but failed to send PDF.');
            }
          } finally {
            this.isBusy.set(false);
            this.busyLabel.set('');
          }
        }
      }
    }, 2000);
  }

  private stopQrPolling(): void {
    if (this.qrPollTimer) {
      clearInterval(this.qrPollTimer);
      this.qrPollTimer = undefined;
    }
  }

  dismissToast(): void {
    this.toast.set(null);
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  private getSheetElement(): HTMLElement | null {
    const host = this.invoiceSheetHost?.nativeElement;
    if (!host) return null;
    return host.querySelector('[data-invoice-sheet="true"]');
  }

  private async runExport(label: string, fn: () => Promise<void>): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.busyLabel.set(label);
    try {
      await fn();
    } catch (err) {
      console.error(err);
      this.showToast('warning', 'Could not generate file. Please try Print A4 as a fallback.');
    } finally {
      this.isBusy.set(false);
      this.busyLabel.set('');
    }
  }

  private showToast(type: ToastBanner['type'], text: string, durationMs = 5000): void {
    this.toast.set({ type, text });
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), durationMs);
  }
}
