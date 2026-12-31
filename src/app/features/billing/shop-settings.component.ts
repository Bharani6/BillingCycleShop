import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BillingStoreService } from '../../core/services/billing-store.service';
import { PaymentModeOption, ShopSettings } from '../../core/models/billing.model';

@Component({
  selector: 'app-shop-settings',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './shop-settings.component.html',
  styleUrl: './shop-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopSettingsComponent {
  private readonly store = inject(BillingStoreService);

  readonly paymentModes: PaymentModeOption[] = [
    'Cash/UPI',
    'Cash',
    'UPI',
    'Card',
    'Bank Transfer',
  ];

  readonly savedNotice = signal(false);
  form: ShopSettings = this.cloneSettings();
  termsText = this.form.terms.join('\n');

  save(): void {
    const terms = this.termsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    this.store.updateSettings({
      ...this.form,
      defaultCgstRate: Math.max(0, Number(this.form.defaultCgstRate) || 0),
      defaultSgstRate: Math.max(0, Number(this.form.defaultSgstRate) || 0),
      nextInvoiceSeq: Math.max(1, Math.round(Number(this.form.nextInvoiceSeq) || 1)),
      minDisplayRows: Math.max(3, Math.round(Number(this.form.minDisplayRows) || 7)),
      terms: terms.length > 0 ? terms : this.form.terms,
    });

    this.savedNotice.set(true);
    setTimeout(() => this.savedNotice.set(false), 3500);
  }

  resetDefaults(): void {
    if (!window.confirm('Reset all shop details back to the original Sathya Cycle Mart bill defaults?')) {
      return;
    }
    this.store.resetSettingsToDefault();
    this.form = this.cloneSettings();
    this.termsText = this.form.terms.join('\n');
    this.savedNotice.set(true);
    setTimeout(() => this.savedNotice.set(false), 3500);
  }

  private cloneSettings(): ShopSettings {
    const current = this.store.settings();
    return { ...current, terms: [...current.terms] };
  }
}
