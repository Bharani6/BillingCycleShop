import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { finalize } from 'rxjs';
import { UserRole } from '../../../../core/models/auth.model';
import { ErrorHandlerService } from '../../../../core/services/error-handler.service';
import { getControlErrorMessage, noWhitespaceOnly } from '../../../../shared/utils/form-validators.util';
import { User, UserStatus } from '../../models/user.model';
import { UserService } from '../../services/user.service';

export interface UserFormDialogData {
  readonly mode: 'create' | 'edit';
  readonly user?: User;
}

@Component({
  selector: 'app-user-form-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './user-form-dialog.component.html',
  styleUrl: './user-form-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFormDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogRef = inject(MatDialogRef<UserFormDialogComponent, User>);

  readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA);
  readonly isSubmitting = signal(false);
  readonly serverError = signal<string | null>(null);

  readonly roles: readonly { value: UserRole; label: string }[] = [
    { value: 'admin', label: 'Administrator' },
    { value: 'manager', label: 'Manager' },
    { value: 'viewer', label: 'Viewer' },
  ];

  readonly statuses: readonly { value: UserStatus; label: string }[] = [
    { value: 'active', label: 'Active' },
    { value: 'invited', label: 'Invited' },
    { value: 'suspended', label: 'Suspended' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: [
      this.data.user?.name ?? '',
      [Validators.required, noWhitespaceOnly(), Validators.minLength(2), Validators.maxLength(80)],
    ],
    email: [this.data.user?.email ?? '', [Validators.required, Validators.email]],
    department: [
      this.data.user?.department ?? '',
      [Validators.required, noWhitespaceOnly(), Validators.maxLength(60)],
    ],
    role: [this.data.user?.role ?? ('viewer' as UserRole), [Validators.required]],
    status: [this.data.user?.status ?? ('invited' as UserStatus), [Validators.required]],
  });

  get isEditMode(): boolean {
    return this.data.mode === 'edit';
  }

  getError(controlName: 'name' | 'email' | 'department' | 'role' | 'status', label: string): string {
    return getControlErrorMessage(this.form.controls[controlName], label);
  }

  onSubmit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.serverError.set(null);
    const payload = this.form.getRawValue();

    const request$ =
      this.isEditMode && this.data.user
        ? this.userService.updateUser(this.data.user.id, payload)
        : this.userService.createUser(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (savedUser) => this.dialogRef.close(savedUser),
        error: (err: unknown) => {
          this.serverError.set(
            this.errorHandler.toUserMessage(err, 'Unable to save user. Please try again.'),
          );
        },
      });
  }
}
