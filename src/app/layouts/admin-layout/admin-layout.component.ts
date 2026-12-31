import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { ThemeService } from '../../core/services/theme.service';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';

interface AdminNavItem {
  readonly label: string;
  readonly icon: string;
  readonly route: string;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatMenuModule,
    MatTooltipModule,
    InitialsPipe,
  ],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayoutComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);

  readonly brand = BRAND_CONFIG;
  readonly authService = inject(AuthService);
  readonly themeService = inject(ThemeService);

  readonly isMobile = toSignal(
    this.breakpointObserver.observe('(max-width: 959px)').pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  readonly mobileSidenavOpen = signal(false);

  readonly navItems: readonly AdminNavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', route: '/admin/dashboard' },
    { label: 'Users', icon: 'group', route: '/admin/users' },
    { label: 'Inquiries', icon: 'inbox', route: '/admin/inquiries' },
  ];

  onNavClick(): void {
    if (this.isMobile()) {
      this.mobileSidenavOpen.set(false);
    }
  }

  toggleSidenav(): void {
    this.mobileSidenavOpen.update((open) => !open);
  }

  signOut(): void {
    this.authService.logout();
    this.notification.info('You have been signed out.');
    void this.router.navigate(['/auth/login']);
  }
}
