import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BillingStoreService } from '../../core/services/billing-store.service';
import { PaymentModeOption, ShopSettings } from '../../core/models/billing.model';

const SETTINGS_PIN = '654654';

@Component({
  selector: 'app-shop-settings',
  standalone: true,
  imports: [FormsModule, RouterLink],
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

  readonly isUnlocked = signal(false);
  readonly pinInput = signal('');
  readonly pinError = signal('');
  readonly savedNotice = signal(false);
  form: ShopSettings = this.cloneSettings();
  termsText = this.form.terms.join('\n');

  unlock(): void {
    if (this.pinInput().trim() === SETTINGS_PIN) {
      this.isUnlocked.set(true);
      this.pinError.set('');
      this.pinInput.set('');
    } else {
      this.pinError.set('Incorrect password number. Please try again.');
    }
  }

  lock(): void {
    this.isUnlocked.set(false);
    this.pinInput.set('');
    this.pinError.set('');
  }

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
