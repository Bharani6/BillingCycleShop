import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { BRAND_CONFIG } from '../../../../core/config/brand.config';
import { AuthService } from '../../../../core/services/auth.service';
import { ErrorHandlerService } from '../../../../core/services/error-handler.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { getControlErrorMessage } from '../../../../shared/utils/form-validators.util';

interface DemoAccount {
  readonly label: string;
  readonly email: string;
  readonly password: string;
}

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly brand = BRAND_CONFIG;
  readonly isSubmitting = signal(false);
  readonly hidePassword = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly demoAccounts: readonly DemoAccount[] = [
    { label: 'Admin', email: 'admin@vanguard.example', password: 'Password@123' },
    { label: 'Manager', email: 'manager@vanguard.example', password: 'Password@123' },
    { label: 'Viewer', email: 'viewer@vanguard.example', password: 'Password@123' },
  ];

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    rememberMe: [true],
  });

  getError(controlName: 'email' | 'password', label: string): string {
    return getControlErrorMessage(this.loginForm.controls[controlName], label);
  }

  fillDemoAccount(account: DemoAccount): void {
    this.errorMessage.set(null);
    this.loginForm.patchValue({
      email: account.email,
      password: account.password,
    });
  }

  togglePasswordVisibility(): void {
    this.hidePassword.update((hidden) => !hidden);
  }

  onSubmit(): void {
    if (this.loginForm.invalid || this.isSubmitting()) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const payload = this.loginForm.getRawValue();
    this.authService
      .login(payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (user) => {
          this.notification.success(`Welcome back, ${user.name}.`);
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const safeReturnUrl = returnUrl && returnUrl.startsWith('/admin') ? returnUrl : '/admin/dashboard';
          void this.router.navigateByUrl(safeReturnUrl);
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            this.errorHandler.toUserMessage(err, 'Unable to sign in. Please verify your credentials.'),
          );
        },
      });
  }
}
