import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  debounceTime,
  distinctUntilChanged,
  filter,
  finalize,
  merge,
  Subject,
  switchMap,
} from 'rxjs';
import { UserRole } from '../../../../core/models/auth.model';
import { AuthService } from '../../../../core/services/auth.service';
import { ErrorHandlerService } from '../../../../core/services/error-handler.service';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { StateViewComponent } from '../../../../shared/components/state-view/state-view.component';
import { HasRoleDirective } from '../../../../shared/directives/has-role.directive';
import { InitialsPipe } from '../../../../shared/pipes/initials.pipe';
import { User, UserStatus } from '../../models/user.model';
import { UserService } from '../../services/user.service';
import {
  UserFormDialogComponent,
  UserFormDialogData,
} from '../user-form-dialog/user-form-dialog.component';

@Component({
  selector: 'app-users-page',
  standalone: true,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    PageHeaderComponent,
    StateViewComponent,
    HasRoleDirective,
    InitialsPipe,
  ],
  templateUrl: './users-page.component.html',
  styleUrl: './users-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPageComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(NotificationService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadTrigger$ = new Subject<void>();

  readonly authService = inject(AuthService);
  readonly users = signal<readonly User[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly pageSize = signal(5);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly roleControl = new FormControl<UserRole | 'all'>('all', { nonNullable: true });
  readonly statusControl = new FormControl<UserStatus | 'all'>('all', { nonNullable: true });

  readonly displayedColumns: readonly string[] = [
    'user',
    'department',
    'role',
    'status',
    'lastActiveAt',
    'actions',
  ];

  ngOnInit(): void {
    merge(
      this.searchControl.valueChanges.pipe(debounceTime(300), distinctUntilChanged()),
      this.roleControl.valueChanges,
      this.statusControl.valueChanges,
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(0);
        this.reloadTrigger$.next();
      });

    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);
          return this.userService
            .getUsers({
              page: this.page(),
              pageSize: this.pageSize(),
              search: this.searchControl.value,
              role: this.roleControl.value,
              status: this.statusControl.value,
            })
            .pipe(finalize(() => this.isLoading.set(false)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          this.users.set(response.items);
          this.total.set(response.total);
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            this.errorHandler.toUserMessage(err, 'Unable to load users right now.'),
          );
        },
      });

    this.reloadTrigger$.next();
  }

  onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.reloadTrigger$.next();
  }

  refresh(): void {
    this.reloadTrigger$.next();
  }

  resetFilters(): void {
    this.searchControl.setValue('', { emitEvent: false });
    this.roleControl.setValue('all', { emitEvent: false });
    this.statusControl.setValue('all', { emitEvent: false });
    this.page.set(0);
    this.reloadTrigger$.next();
  }

  openCreateDialog(): void {
    const data: UserFormDialogData = { mode: 'create' };
    this.dialog
      .open<UserFormDialogComponent, UserFormDialogData, User>(UserFormDialogComponent, {
        data,
        width: '500px',
        disableClose: true,
      })
      .afterClosed()
      .pipe(
        filter((created): created is User => created !== undefined),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((created) => {
        this.notification.success(`Added ${created.name} to the team directory.`);
        this.page.set(0);
        this.reloadTrigger$.next();
      });
  }

  openEditDialog(user: User): void {
    const data: UserFormDialogData = { mode: 'edit', user };
    this.dialog
      .open<UserFormDialogComponent, UserFormDialogData, User>(UserFormDialogComponent, {
        data,
        width: '500px',
        disableClose: true,
      })
      .afterClosed()
      .pipe(
        filter((updated): updated is User => updated !== undefined),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((updated) => {
        this.notification.success(`Updated profile for ${updated.name}.`);
        this.reloadTrigger$.next();
      });
  }

  confirmDelete(user: User): void {
    const data: ConfirmDialogData = {
      title: 'Delete User',
      message: `Remove ${user.name} (${user.email}) from the directory? This action cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    };

    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, { data })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        switchMap(() => this.userService.deleteUser(user.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.notification.success(`Removed ${user.name}.`);
          this.reloadTrigger$.next();
        },
        error: () => {
          // Centralized error interceptor displays safe notification
        },
      });
  }

  statusBadgeClass(status: UserStatus): string {
    switch (status) {
      case 'active':
        return 'status-badge status-badge--success';
      case 'invited':
        return 'status-badge status-badge--warning';
      case 'suspended':
        return 'status-badge status-badge--danger';
    }
  }

  roleBadgeClass(role: UserRole): string {
    switch (role) {
      case 'admin':
        return 'status-badge status-badge--info';
      case 'manager':
        return 'status-badge status-badge--success';
      case 'viewer':
        return 'status-badge status-badge--neutral';
    }
  }
}
