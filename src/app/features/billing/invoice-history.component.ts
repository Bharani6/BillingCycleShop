import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BillingStoreService } from '../../core/services/billing-store.service';
import { InvoiceExportService } from '../../core/services/invoice-export.service';
import { ComputedInvoice, Invoice } from '../../core/models/billing.model';
import { formatDisplayDate, formatINR } from '../../shared/utils/indian-format';
import { calculateInvoiceTotals } from '../../shared/utils/invoice-calc';

@Component({
  selector: 'app-invoice-history',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './invoice-history.component.html',
  styleUrl: './invoice-history.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceHistoryComponent {
  readonly store = inject(BillingStoreService);
  private readonly exporter = inject(InvoiceExportService);
  private readonly router = inject(Router);

  readonly searchQuery = signal('');
  readonly statusMessage = signal('');

  readonly computedInvoices = computed<ComputedInvoice[]>(() =>
    this.store.invoices().map((invoice) => {
      const { lines, totals } = calculateInvoiceTotals(invoice.items);
      return { invoice, lines, totals };
    }),
  );

  readonly filteredInvoices = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.computedInvoices();
    if (!q) return list;
    return list.filter(
      ({ invoice }) =>
        invoice.invoiceNo.toLowerCase().includes(q) ||
        invoice.customerName.toLowerCase().includes(q) ||
        invoice.customerMobile.toLowerCase().includes(q) ||
        invoice.items.some((it) => it.description.toLowerCase().includes(q)),
    );
  });

  readonly totalBilledAmount = computed(() =>
    this.computedInvoices().reduce((sum, item) => sum + item.totals.netPayableAmount, 0),
  );

  fmt(val: number): string {
    return formatINR(val, true);
  }

  fmtDate(iso: string): string {
    return formatDisplayDate(iso);
  }

  openForEdit(inv: Invoice): void {
    this.store.editSavedInvoice(inv.id);
    this.router.navigate(['/']);
  }

  duplicateInvoice(inv: Invoice): void {
    this.store.duplicateSavedInvoice(inv.id);
    this.router.navigate(['/']);
  }

  sendWhatsAppSummary(item: ComputedInvoice): void {
    this.store.editSavedInvoice(item.invoice.id);
    this.router.navigate(['/']);
  }

  deleteInvoice(inv: Invoice): void {
    const label = `${inv.invoiceNo}${inv.customerName ? ' (' + inv.customerName + ')' : ''}`;
    if (!window.confirm(`Delete saved invoice ${label}?`)) return;
    this.store.deleteSavedInvoice(inv.id);
    this.showStatus(`Deleted invoice ${inv.invoiceNo}.`);
  }

  startNew(): void {
    this.store.startNewInvoice();
    this.router.navigate(['/']);
  }

  exportBackup(): void {
    const json = this.store.exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const stamp = new Date().toISOString().slice(0, 10);
    this.exporter.triggerDownload(blob, `sathya-cycle-mart-invoices-backup-${stamp}.json`);
    this.showStatus('Exported full backup JSON file.');
  }

  async importBackup(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = this.store.importBackupJson(text);
    input.value = '';
    if (res.ok) {
      this.showStatus(`Restored ${res.count} invoices from backup.`);
    } else {
      this.showStatus(res.error || 'Backup import failed.');
    }
  }

  private showStatus(msg: string): void {
    this.statusMessage.set(msg);
    setTimeout(() => {
      if (this.statusMessage() === msg) this.statusMessage.set('');
    }, 4500);
  }
}
