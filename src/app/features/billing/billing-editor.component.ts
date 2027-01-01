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

interface PendingSharePayload {
  file: File;
  title: string;
  customerMobile: string;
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
  readonly showValidation = signal<boolean>(false);
  readonly pendingShare = signal<PendingSharePayload | null>(null);
  readonly previewScale = signal<number>(0.78);

  readonly draft = this.store.draft;
  readonly settings = this.store.settings;
  readonly computedData = this.store.computedDraft;

  readonly customerPhoneDigits = computed(() =>
    sanitizeWhatsAppPhone(this.draft().customerMobile),
  );
  readonly isCustomerPhoneValid = computed(() => this.customerPhoneDigits().length >= 10);
  readonly isAddressValid = computed(() => (this.draft().customerAddress || '').trim().length > 0);
  readonly isSellerNameValid = computed(
    () => (this.draft().sellerName || this.settings().defaultSellerName || '').trim().length > 0,
  );

  readonly scaledSheetHeight = computed(() => Math.round(1123 * this.previewScale()));
  readonly scaledSheetWidth = computed(() => Math.round(794 * this.previewScale()));

  private resizeObserver?: ResizeObserver;
  private toastTimer?: ReturnType<typeof setTimeout>;

  ngAfterViewInit(): void {
    this.observePreviewWidth();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.toastTimer) clearTimeout(this.toastTimer);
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

  getNetPayableInputValue(item: InvoiceItem): number | '' {
    if (item.targetNetAmount !== undefined && Number.isFinite(item.targetNetAmount)) {
      return item.targetNetAmount;
    }
    if (item.discount > 0) {
      const calc = this.getCalculatedLine(item.id);
      if (calc && calc.totalAmount > 0) return calc.totalAmount;
    }
    return '';
  }

  updateItemNetPayable(itemId: string, raw: string | number | null): void {
    if (raw === '' || raw === null || raw === undefined) {
      this.store.updateDraftItem(itemId, {
        targetNetAmount: undefined,
        discount: 0,
      });
      return;
    }
    const parsed = Number(raw);
    this.store.updateDraftItem(itemId, {
      targetNetAmount: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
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
    const result = this.store.saveCurrentDraft();
    if (!result.ok) {
      this.showValidation.set(true);
      this.showToast('warning', result.error, 6000);
      return;
    }
    this.showValidation.set(false);
    this.showToast('success', `Saved invoice ${result.invoice.invoiceNo} in invoice history.`);
  }

  onNewBill(): void {
    this.store.startNewInvoice();
    this.showValidation.set(false);
    this.expandedTaxItems.set(new Set());
    this.showToast('info', `Ready for invoice ${this.draft().invoiceNo}.`);
  }

  onLoadSample(): void {
    this.store.loadSampleIntoDraft();
    this.showValidation.set(false);
    this.showToast('info', 'Loaded sample Rajesh Kumar bill (SCM/2025-26/1042) to preview exact layout.');
  }

  onPrint(): void {
    const result = this.store.saveCurrentDraft();
    if (!result.ok) {
      this.showValidation.set(true);
      this.showToast('warning', result.error, 6000);
      return;
    }
    this.showValidation.set(false);
    this.exporter.printCurrentInvoice();
  }

  async onDownloadPdf(): Promise<void> {
    const sheetEl = this.getSheetElement();
    if (!sheetEl) return;
    await this.runExport('Generating PDF...', async () => {
      const result = this.store.saveCurrentDraft();
      if (!result.ok) {
        this.showValidation.set(true);
        this.showToast('warning', result.error, 6000);
        return;
      }
      this.showValidation.set(false);
      const fileName = this.exporter.buildFileName(
        result.invoice.invoiceNo,
        result.invoice.customerName,
        'pdf',
      );
      await this.exporter.downloadPdf(sheetEl, fileName);
      this.showToast('success', `Downloaded ${fileName} (saved in Invoices).`);
    });
  }

  async onDownloadPng(): Promise<void> {
    const sheetEl = this.getSheetElement();
    if (!sheetEl) return;
    await this.runExport('Generating Image...', async () => {
      const result = this.store.saveCurrentDraft();
      if (!result.ok) {
        this.showValidation.set(true);
        this.showToast('warning', result.error, 6000);
        return;
      }
      this.showValidation.set(false);
      const fileName = this.exporter.buildFileName(
        result.invoice.invoiceNo,
        result.invoice.customerName,
        'png',
      );
      await this.exporter.downloadPng(sheetEl, fileName);
      this.showToast('success', `Downloaded image ${fileName}.`);
    });
  }

  onSendWhatsApp(): void {
    if (!this.isCustomerPhoneValid()) {
      this.showToast('warning', 'Please enter a valid 10-digit customer mobile number first.');
      return;
    }

    const result = this.store.saveCurrentDraft();
    if (!result.ok) {
      this.showValidation.set(true);
      this.showToast('warning', result.error, 6000);
      return;
    }
    this.showValidation.set(false);
    this.pendingShare.set(null);
    const message = this.exporter.buildWhatsAppThankYouMessage(
      result.invoice.customerName,
      this.settings().shopName,
    );
    this.exporter.openWhatsAppChat(result.invoice.customerMobile, message);
    this.showToast(
      'success',
      `Opened WhatsApp chat for ${result.invoice.customerMobile} with the thank-you & review message.`,
      6000,
    );
  }

  async onSharePdfWithMessage(): Promise<void> {
    const sheetEl = this.getSheetElement();
    if (!sheetEl) return;

    await this.runExport('Preparing PDF to share...', async () => {
      const result = this.store.saveCurrentDraft();
      if (!result.ok) {
        this.showValidation.set(true);
        this.showToast('warning', result.error, 6000);
        return;
      }
      this.showValidation.set(false);

      const fileName = this.exporter.buildFileName(
        result.invoice.invoiceNo,
        result.invoice.customerName,
        'pdf',
      );
      const title = `${this.settings().shopName} — ${result.invoice.invoiceNo}`;
      const blob = await this.exporter.generatePdfBlob(sheetEl);
      const file = new File([blob], fileName, { type: 'application/pdf' });

      if (this.exporter.canShareFiles()) {
        try {
          await this.exporter.sharePreparedPdfFile(file, title);
          this.pendingShare.set(null);
          this.showToast('success', `Shared PDF ${fileName}.`);
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          // Browser expired click gesture during PDF rendering — expose synchronous 1-tap button.
          this.pendingShare.set({
            file,
            title,
            customerMobile: result.invoice.customerMobile,
          });
          this.showToast('info', 'PDF ready! Tap "Tap to Share PDF in WhatsApp" below.', 6000);
          return;
        }
      }

      // Desktop browsers without file Share Sheet: download PDF so owner can attach in WhatsApp.
      this.exporter.triggerDownload(blob, fileName);
      this.showToast(
        'info',
        `Downloaded ${fileName}. Attach this PDF in WhatsApp.`,
        7000,
      );
    });
  }

  onConfirmPendingShare(): void {
    const payload = this.pendingShare();
    if (!payload) return;
    // Called synchronously inside click handler so mobile/OS Share Sheet opens immediately.
    this.exporter
      .sharePreparedPdfFile(payload.file, payload.title)
      .then(() => {
        this.pendingShare.set(null);
        this.showToast('success', `Shared PDF ${payload.file.name}.`);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        this.exporter.triggerDownload(payload.file, payload.file.name);
        this.pendingShare.set(null);
        this.showToast(
          'info',
          `Downloaded ${payload.file.name}. Attach it in WhatsApp.`,
          6500,
        );
      });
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
