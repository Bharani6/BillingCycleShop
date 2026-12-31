import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/auth.model';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const notification = inject(NotificationService);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/auth/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  const requiredRoles = route.data?.['roles'] as readonly UserRole[] | undefined;
  if (requiredRoles && requiredRoles.length > 0 && !authService.hasRole(requiredRoles)) {
    notification.error('You do not have permission to access that section.');
    return router.createUrlTree(['/admin/dashboard']);
  }

  return true;
};
