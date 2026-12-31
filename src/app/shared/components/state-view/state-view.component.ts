import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

export type ViewStateKind = 'loading' | 'empty' | 'error';

@Component({
  selector: 'app-state-view',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './state-view.component.html',
  styleUrl: './state-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateViewComponent {
  readonly kind = input.required<ViewStateKind>();
  readonly title = input<string>('');
  readonly message = input<string>('');
  readonly icon = input<string>('inbox');
  readonly actionLabel = input<string>('');
  readonly action = output<void>();
}
