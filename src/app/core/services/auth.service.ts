import { HttpClient, HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { map, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../http/http-context.tokens';
import { ApiResponse } from '../models/api-response.model';
import { AuthUser, LoginRequest, LoginResponse, UserRole } from '../models/auth.model';

interface StoredSession {
  readonly accessToken: string;
  readonly expiresAt: number;
  readonly user: AuthUser;
}

const SESSION_KEY = 'vanguard_auth_session';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly sessionSignal = signal<StoredSession | null>(this.readStoredSession());

  readonly currentUser = computed<AuthUser | null>(() => this.sessionSignal()?.user ?? null);
  readonly token = computed<string | null>(() => this.sessionSignal()?.accessToken ?? null);
  readonly userRole = computed<UserRole | null>(() => this.sessionSignal()?.user.role ?? null);
  readonly isAuthenticated = computed<boolean>(() => {
    const session = this.sessionSignal();
    return session !== null && session.expiresAt > Date.now();
  });

  login(credentials: LoginRequest): Observable<AuthUser> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    return this.http
      .post<ApiResponse<LoginResponse>>(`${environment.apiUrl}/auth/login`, credentials, { context })
      .pipe(
        tap((response) => {
          const { accessToken, expiresInSeconds, user } = response.data;
          const session: StoredSession = {
            accessToken,
            expiresAt: Date.now() + expiresInSeconds * 1000,
            user,
          };
          this.sessionSignal.set(session);
          this.persistSession(session, credentials.rememberMe);
        }),
        map((response) => response.data.user),
      );
  }

  logout(): void {
    this.sessionSignal.set(null);
    this.clearStoredSession();
  }

  hasRole(allowedRoles: readonly UserRole[]): boolean {
    const role = this.userRole();
    return role !== null && allowedRoles.includes(role);
  }

  private readStoredSession(): StoredSession | null {
    try {
      const raw =
        sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as StoredSession;
      if (!parsed.accessToken || !parsed.user || parsed.expiresAt <= Date.now()) {
        this.clearStoredSession();
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  private persistSession(session: StoredSession, rememberMe: boolean): void {
    try {
      this.clearStoredSession();
      const target = rememberMe ? localStorage : sessionStorage;
      target.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage errors in private/restricted browsers
    }
  }

  private clearStoredSession(): void {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
