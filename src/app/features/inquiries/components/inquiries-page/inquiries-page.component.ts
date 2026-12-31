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
import { Inquiry, InquiryStatus } from '../../models/inquiry.model';
import { InquiryService } from '../../services/inquiry.service';
import { InquiryDetailDialogComponent } from '../inquiry-detail-dialog/inquiry-detail-dialog.component';

@Component({
  selector: 'app-inquiries-page',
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
  ],
  templateUrl: './inquiries-page.component.html',
  styleUrl: './inquiries-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InquiriesPageComponent implements OnInit {
  private readonly inquiryService = inject(InquiryService);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(NotificationService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadTrigger$ = new Subject<void>();

  readonly authService = inject(AuthService);
  readonly inquiries = signal<readonly Inquiry[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly pageSize = signal(5);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly statusFilterControl = new FormControl<InquiryStatus | 'all'>('all', {
    nonNullable: true,
  });

  readonly statusOptions: readonly { value: InquiryStatus; label: string }[] = [
    { value: 'new', label: 'New' },
    { value: 'in_review', label: 'In Review' },
    { value: 'contacted', label: 'Contacted' },
    { value: 'archived', label: 'Archived' },
  ];

  readonly displayedColumns: readonly string[] = [
    'company',
    'serviceInterest',
    'budgetRange',
    'status',
    'createdAt',
    'actions',
  ];

  ngOnInit(): void {
    merge(
      this.searchControl.valueChanges.pipe(debounceTime(300), distinctUntilChanged()),
      this.statusFilterControl.valueChanges,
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
          return this.inquiryService
            .getInquiries({
              page: this.page(),
              pageSize: this.pageSize(),
              search: this.searchControl.value,
              status: this.statusFilterControl.value,
            })
            .pipe(finalize(() => this.isLoading.set(false)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          this.inquiries.set(response.items);
          this.total.set(response.total);
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            this.errorHandler.toUserMessage(err, 'Unable to load inquiries right now.'),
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
    this.statusFilterControl.setValue('all', { emitEvent: false });
    this.page.set(0);
    this.reloadTrigger$.next();
  }

  openDetails(inquiry: Inquiry): void {
    this.dialog.open<InquiryDetailDialogComponent, Inquiry>(InquiryDetailDialogComponent, {
      data: inquiry,
      width: '540px',
    });
  }

  onStatusChange(inquiry: Inquiry, newStatus: InquiryStatus): void {
    if (inquiry.status === newStatus) {
      return;
    }

    this.inquiryService
      .updateStatus(inquiry.id, newStatus)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.inquiries.update((list) =>
            list.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.notification.success(`Updated status for ${updated.company}.`);
        },
        error: () => {
          // Centralized error interceptor notifies user
        },
      });
  }

  confirmDelete(inquiry: Inquiry): void {
    const data: ConfirmDialogData = {
      title: 'Delete Inquiry',
      message: `Permanently delete the inquiry from ${inquiry.company}?`,
      confirmLabel: 'Delete',
      destructive: true,
    };

    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, { data })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        switchMap(() => this.inquiryService.deleteInquiry(inquiry.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.notification.success(`Deleted inquiry from ${inquiry.company}.`);
          this.reloadTrigger$.next();
        },
        error: () => {
          // Centralized error interceptor notifies user
        },
      });
  }

  canEditStatus(): boolean {
    return this.authService.hasRole(['admin', 'manager']);
  }

  statusBadgeClass(status: InquiryStatus): string {
    switch (status) {
      case 'new':
        return 'status-badge status-badge--info';
      case 'in_review':
        return 'status-badge status-badge--warning';
      case 'contacted':
        return 'status-badge status-badge--success';
      case 'archived':
        return 'status-badge status-badge--neutral';
    }
  }

  formatStatus(status: InquiryStatus): string {
    return status.replace('_', ' ');
  }
}
