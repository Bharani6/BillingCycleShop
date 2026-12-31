import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ComputedInvoice, ShopSettings } from '../../../core/models/billing.model';
import {
  formatDisplayDate,
  formatINR,
  formatIndianPhoneDisplay,
  formatSignedRoundOff,
} from '../../utils/indian-format';

@Component({
  selector: 'app-invoice-sheet',
  standalone: true,
  templateUrl: './invoice-sheet.component.html',
  styleUrl: './invoice-sheet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceSheetComponent {
  readonly data = input.required<ComputedInvoice>();
  readonly settings = input.required<ShopSettings>();

  readonly activeLines = computed(() =>
    this.data().lines.filter(
      (l) => l.description.trim().length > 0 || l.grossAmount > 0 || l.totalAmount > 0,
    ),
  );

  readonly emptyRowIndexes = computed(() => {
    const minRows = Math.max(3, this.settings().minDisplayRows || 7);
    const count = Math.max(0, minRows - this.activeLines().length);
    return Array.from({ length: count }, (_, i) => i);
  });

  readonly displayDate = computed(() => formatDisplayDate(this.data().invoice.date));
  readonly displayMobile = computed(() =>
    formatIndianPhoneDisplay(this.data().invoice.customerMobile),
  );
  readonly displayRoundOff = computed(() => formatSignedRoundOff(this.data().totals.roundOff));

  readonly paymentModeLine = computed(() => {
    const inv = this.data().invoice;
    const note = (inv.paymentNote || '').trim();
    if (note) return note;
    return inv.paymentMode || '';
  });

  readonly sellerNameDisplay = computed(() => {
    const inv = (this.data().invoice.sellerName || '').trim();
    if (inv) return inv;
    return (this.settings().defaultSellerName || '').trim();
  });

  fmt(value: number): string {
    return formatINR(value, true);
  }

  fmtQty(value: number): string {
    return Number.isInteger(value) ? String(value) : formatINR(value, true);
  }

  descriptionLines(text: string): string[] {
    return (text || '').split('\n').filter((line) => line.length > 0);
  }
}
