import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../http/http-context.tokens';
import { AuthService } from '../services/auth.service';
import { ErrorHandlerService } from '../services/error-handler.service';
import { NotificationService } from '../services/notification.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const errorHandler = inject(ErrorHandlerService);
  const notification = inject(NotificationService);
  const authService = inject(AuthService);
  const router = inject(Router);
  const skipToast = req.context.get(SKIP_ERROR_TOAST);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        const normalized = errorHandler.normalizeHttpError(error);

        if (normalized.status === 401 && !req.url.endsWith('/auth/login')) {
          authService.logout();
          void router.navigate(['/auth/login']);
        }

        if (!skipToast) {
          notification.error(normalized.userMessage);
        }

        return throwError(() => normalized);
      }

      const fallbackMessage = 'An unexpected error occurred. Please try again.';
      if (!skipToast) {
        notification.error(fallbackMessage);
      }
      return throwError(() => ({
        status: 0,
        category: 'unknown',
        userMessage: fallbackMessage,
        correlationId: `err-${Date.now().toString(36)}`,
      }));
    }),
  );
};
