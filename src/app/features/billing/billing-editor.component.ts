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
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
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

interface WhatsAppReadyState {
  file: File;
  fileName: string;
  customerPhone: string;
  customerName: string;
  invoiceNo: string;
  waWebUrl: string;
  waDesktopUrl: SafeUrl;
  canDirectShare: boolean;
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
  private readonly sanitizer = inject(DomSanitizer);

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
  readonly waReady = signal<WhatsAppReadyState | null>(null);
  readonly previewScale = signal<number>(0.78);
  readonly showNativeShare = computed(() => this.exporter.canShareFiles());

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

    await this.runExport('Preparing PDF for WhatsApp...', async () => {
      const saved = this.store.saveCurrentDraft();
      const fileName = this.exporter.buildFileName(saved.invoiceNo, saved.customerName, 'pdf');
      const blob = await this.exporter.generatePdfBlob(sheetEl);
      const file = new File([blob], fileName, { type: 'application/pdf' });

      // Download the PDF immediately so it's ready to drag/attach in WhatsApp
      this.exporter.triggerDownload(blob, fileName);

      // Show a popup-safe, user-gesture-safe WhatsApp panel with direct anchor links
      // and a synchronous Share PDF button (no await before navigator.share or wa.me).
      this.waReady.set({
        file,
        fileName,
        customerPhone: saved.customerMobile,
        customerName: saved.customerName || 'Customer',
        invoiceNo: saved.invoiceNo,
        waWebUrl: this.exporter.buildWhatsAppUrl(saved.customerMobile),
        waDesktopUrl: this.sanitizer.bypassSecurityTrustUrl(
          this.exporter.buildWhatsAppDesktopUrl(saved.customerMobile),
        ),
        canDirectShare: this.exporter.canShareFiles(),
      });
    });
  }

  onShareReadyPdfDirectly(): void {
    const state = this.waReady();
    if (!state) return;
    // Called synchronously inside the click handler so mobile/desktop Share Sheet never blocks it
    this.exporter
      .sharePreparedPdfFile(state.file, `${this.settings().shopName} — ${state.invoiceNo}`)
      .then(() => {
        this.showToast('success', `Shared PDF "${state.fileName}" (PDF only, no message).`);
        this.waReady.set(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        this.showToast(
          'info',
          'Your browser could not open the share sheet. Click "Open WhatsApp Chat" below and attach the downloaded PDF.',
        );
      });
  }

  onDownloadReadyPdfAgain(): void {
    const state = this.waReady();
    if (!state) return;
    this.exporter.triggerDownload(state.file, state.fileName);
  }

  closeWhatsAppModal(): void {
    this.waReady.set(null);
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
