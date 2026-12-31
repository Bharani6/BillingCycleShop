import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { finalize } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  getControlErrorMessage,
  noWhitespaceOnly,
  optionalPhone,
} from '../../../../shared/utils/form-validators.util';
import { ShowcaseService } from '../../services/showcase.service';

@Component({
  selector: 'app-inquiry-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './inquiry-form.component.html',
  styleUrl: './inquiry-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InquiryFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly showcaseService = inject(ShowcaseService);
  private readonly notification = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly serviceOptions = input<readonly string[]>([]);
  readonly isSubmitting = signal(false);
  readonly submitted = signal(false);

  readonly budgetRanges: readonly string[] = [
    'Under $25k',
    '$25k – $50k',
    '$50k – $100k',
    '$100k+',
  ];

  readonly inquiryForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, noWhitespaceOnly(), Validators.minLength(2), Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    company: ['', [Validators.required, noWhitespaceOnly(), Validators.maxLength(100)]],
    phone: ['', [optionalPhone()]],
    serviceInterest: ['', [Validators.required]],
    budgetRange: ['$50k – $100k', [Validators.required]],
    message: ['', [Validators.required, noWhitespaceOnly(), Validators.minLength(15), Validators.maxLength(1000)]],
    consentAccepted: [false, [Validators.requiredTrue]],
  });

  getError(
    controlName:
      | 'fullName'
      | 'email'
      | 'company'
      | 'phone'
      | 'serviceInterest'
      | 'budgetRange'
      | 'message'
      | 'consentAccepted',
    label: string,
  ): string {
    return getControlErrorMessage(this.inquiryForm.controls[controlName], label);
  }

  onSubmit(): void {
    if (this.inquiryForm.invalid || this.isSubmitting()) {
      this.inquiryForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const raw = this.inquiryForm.getRawValue();
    this.showcaseService
      .submitInquiry({
        fullName: raw.fullName.trim(),
        email: raw.email.trim(),
        company: raw.company.trim(),
        phone: raw.phone.trim() || undefined,
        serviceInterest: raw.serviceInterest,
        budgetRange: raw.budgetRange,
        message: raw.message.trim(),
        consentAccepted: raw.consentAccepted,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.submitted.set(true);
          this.notification.success('Inquiry submitted! Check the Admin Inquiries view to see it live.');
        },
        error: () => {
          // Global error interceptor logs and displays safe user-facing toast
        },
      });
  }

  startAnother(): void {
    this.submitted.set(false);
    this.inquiryForm.reset({
      fullName: '',
      email: '',
      company: '',
      phone: '',
      serviceInterest: '',
      budgetRange: '$50k – $100k',
      message: '',
      consentAccepted: false,
    });
  }
}
