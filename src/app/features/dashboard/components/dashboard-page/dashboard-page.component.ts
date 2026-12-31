import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { ErrorHandlerService } from '../../../../core/services/error-handler.service';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { StateViewComponent } from '../../../../shared/components/state-view/state-view.component';
import { InquiryStatus } from '../../../inquiries/models/inquiry.model';
import { DashboardSummary } from '../../models/dashboard.model';
import { DashboardService } from '../../services/dashboard.service';
import { ActivityFeedComponent } from '../activity-feed/activity-feed.component';
import { StatCardComponent } from '../stat-card/stat-card.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatTableModule,
    PageHeaderComponent,
    StateViewComponent,
    StatCardComponent,
    ActivityFeedComponent,
  ],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPageComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly authService = inject(AuthService);
  readonly summary = signal<DashboardSummary | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly displayedColumns: readonly string[] = [
    'company',
    'serviceInterest',
    'budgetRange',
    'status',
    'createdAt',
  ];

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.dashboardService
      .getSummary()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (data) => this.summary.set(data),
        error: (err: unknown) => {
          this.errorMessage.set(
            this.errorHandler.toUserMessage(err, 'Unable to load dashboard metrics.'),
          );
        },
      });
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
