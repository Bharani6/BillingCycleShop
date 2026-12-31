import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, mergeMap, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { CreateInquiryPayload } from '../../features/home/models/showcase.model';
import type { InquiryStatus } from '../../features/inquiries/models/inquiry.model';
import type {
  CreateUserPayload,
  UpdateUserPayload,
  UserStatus,
} from '../../features/users/models/user.model';
import type { LoginRequest, UserRole } from '../models/auth.model';
import { MockApiStoreService, MockResult } from '../services/mock-api-store.service';

function toResponse<T>(result: MockResult<T>) {
  if (result.status >= 400) {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: result.status,
          statusText: 'Mock API Error',
          error: result.body,
        }),
    );
  }

  return of(
    new HttpResponse({
      status: result.status,
      body: {
        data: result.body,
        message: result.message,
        timestamp: new Date().toISOString(),
      },
    }),
  );
}

function parseIntParam(raw: string | null, fallback: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
}

export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.useMockApi || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const store = inject(MockApiStoreService);
  const path = req.url.slice(environment.apiUrl.length).split('?')[0];
  const latency$ = of(null).pipe(delay(environment.mockLatencyMs));

  return latency$.pipe(
    mergeMap(() => {
      // Auth
      if (path === '/auth/login' && req.method === 'POST') {
        return toResponse(store.authenticate(req.body as LoginRequest));
      }

      // Public showcase
      if (path === '/showcase/overview' && req.method === 'GET') {
        return toResponse({ status: 200, body: store.getShowcaseOverview() });
      }

      // Dashboard
      if (path === '/dashboard/summary' && req.method === 'GET') {
        return toResponse({ status: 200, body: store.getDashboardSummary() });
      }

      // Users CRUD
      if (path === '/users' && req.method === 'GET') {
        const result = store.getUsers({
          page: parseIntParam(req.params.get('page'), 0),
          pageSize: parseIntParam(req.params.get('pageSize'), 10) || 10,
          search: req.params.get('search') ?? undefined,
          role: (req.params.get('role') as UserRole | 'all' | null) ?? 'all',
          status: (req.params.get('status') as UserStatus | 'all' | null) ?? 'all',
        });
        return toResponse({ status: 200, body: result });
      }

      if (path === '/users' && req.method === 'POST') {
        return toResponse(store.createUser(req.body as CreateUserPayload));
      }

      const userMatch = /^\/users\/([^/]+)$/.exec(path);
      if (userMatch && req.method === 'PUT') {
        return toResponse(store.updateUser(userMatch[1], req.body as UpdateUserPayload));
      }
      if (userMatch && req.method === 'DELETE') {
        return toResponse(store.deleteUser(userMatch[1]));
      }

      // Inquiries
      if (path === '/inquiries' && req.method === 'POST') {
        return toResponse(store.createInquiry(req.body as CreateInquiryPayload));
      }

      if (path === '/inquiries' && req.method === 'GET') {
        const result = store.getInquiries({
          page: parseIntParam(req.params.get('page'), 0),
          pageSize: parseIntParam(req.params.get('pageSize'), 10) || 10,
          search: req.params.get('search') ?? undefined,
          status: (req.params.get('status') as InquiryStatus | 'all' | null) ?? 'all',
        });
        return toResponse({ status: 200, body: result });
      }

      const inquiryStatusMatch = /^\/inquiries\/([^/]+)\/status$/.exec(path);
      if (inquiryStatusMatch && req.method === 'PATCH') {
        const payload = req.body as { status: InquiryStatus };
        return toResponse(store.updateInquiryStatus(inquiryStatusMatch[1], payload.status));
      }

      const inquiryMatch = /^\/inquiries\/([^/]+)$/.exec(path);
      if (inquiryMatch && req.method === 'DELETE') {
        return toResponse(store.deleteInquiry(inquiryMatch[1]));
      }

      return next(req);
    }),
  );
};
