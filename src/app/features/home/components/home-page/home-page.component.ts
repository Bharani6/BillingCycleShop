import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { BRAND_CONFIG } from '../../../../core/config/brand.config';
import { ErrorHandlerService } from '../../../../core/services/error-handler.service';
import { StateViewComponent } from '../../../../shared/components/state-view/state-view.component';
import { ServiceOffering, ShowcaseOverview } from '../../models/showcase.model';
import { ShowcaseService } from '../../services/showcase.service';
import { InquiryFormComponent } from '../inquiry-form/inquiry-form.component';

type ServiceCategoryFilter = 'all' | ServiceOffering['category'];

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    StateViewComponent,
    InquiryFormComponent,
  ],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent implements OnInit {
  private readonly showcaseService = inject(ShowcaseService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly brand = BRAND_CONFIG;
  readonly overview = signal<ShowcaseOverview | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly activeCategory = signal<ServiceCategoryFilter>('all');

  readonly categoryOptions: readonly { value: ServiceCategoryFilter; label: string }[] = [
    { value: 'all', label: 'All capabilities' },
    { value: 'engineering', label: 'Engineering' },
    { value: 'cloud', label: 'Cloud & DevOps' },
    { value: 'design', label: 'Product Design' },
    { value: 'advisory', label: 'Advisory' },
  ];

  readonly filteredServices = computed<readonly ServiceOffering[]>(() => {
    const data = this.overview();
    if (!data) {
      return [];
    }
    const category = this.activeCategory();
    return category === 'all'
      ? data.services
      : data.services.filter((service) => service.category === category);
  });

  readonly serviceNames = computed<readonly string[]>(
    () => this.overview()?.services.map((service) => service.title) ?? [],
  );

  readonly ratingStars: readonly number[] = [1, 2, 3, 4, 5];

  ngOnInit(): void {
    this.loadOverview();
  }

  loadOverview(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.showcaseService
      .getOverview()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (data) => this.overview.set(data),
        error: (err: unknown) => {
          this.errorMessage.set(
            this.errorHandler.toUserMessage(err, 'Unable to load showcase details right now.'),
          );
        },
      });
  }

  selectCategory(category: ServiceCategoryFilter): void {
    this.activeCategory.set(category);
  }
}
