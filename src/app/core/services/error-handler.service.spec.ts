import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { ErrorHandlerService } from './error-handler.service';

describe('ErrorHandlerService', () => {
  const service = new ErrorHandlerService();

  it('never leaks raw server error messages for 5xx responses', () => {
    const error = new HttpErrorResponse({
      status: 500,
      statusText: 'Internal Server Error',
      error: { message: 'SQLSTATE[42P01]: password hash dump' },
    });

    const normalized = service.normalizeHttpError(error);
    expect(normalized.category).toBe('server');
    expect(normalized.userMessage).toBe('A server error occurred. Please try again shortly.');
    expect(normalized.userMessage).not.toContain('SQLSTATE');
  });

  it('preserves safe short client messages on 409 conflicts', () => {
    const error = new HttpErrorResponse({
      status: 409,
      statusText: 'Conflict',
      error: { message: 'A user with this email address already exists.' },
    });

    const normalized = service.normalizeHttpError(error);
    expect(normalized.category).toBe('conflict');
    expect(normalized.userMessage).toBe('A user with this email address already exists.');
  });

  it('categorizes network errors when status is 0', () => {
    const error = new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' });
    const normalized = service.normalizeHttpError(error);
    expect(normalized.category).toBe('network');
  });
});
