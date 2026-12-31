import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AppError, HttpErrorCategory } from '../models/app-error.model';

interface SafeErrorPayload {
  readonly message?: unknown;
}

@Injectable({
  providedIn: 'root',
})
export class ErrorHandlerService {
  normalizeHttpError(error: HttpErrorResponse): AppError {
    const correlationId = this.createCorrelationId();
    const { category, userMessage } = this.resolveCategoryAndMessage(error);

    if (!environment.production) {
      console.error(`[HTTP ${error.status}] (${correlationId})`, {
        url: error.url,
        category,
        statusText: error.statusText,
      });
    }

    return {
      status: error.status,
      category,
      userMessage,
      correlationId,
    };
  }

  toUserMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
    if (this.isAppError(error)) {
      return error.userMessage;
    }
    return fallback;
  }

  isAppError(error: unknown): error is AppError {
    return (
      typeof error === 'object' &&
      error !== null &&
      'userMessage' in error &&
      'category' in error &&
      'status' in error
    );
  }

  private resolveCategoryAndMessage(error: HttpErrorResponse): {
    category: HttpErrorCategory;
    userMessage: string;
  } {
    if (error.status === 0) {
      return {
        category: 'network',
        userMessage: 'Unable to reach the server. Please check your connection and try again.',
      };
    }

    if (error.status === 401) {
      return {
        category: 'unauthorized',
        userMessage: this.extractSafeMessage(error) ?? 'Your session has expired. Please sign in again.',
      };
    }

    if (error.status === 403) {
      return {
        category: 'forbidden',
        userMessage: 'You do not have permission to perform this action.',
      };
    }

    if (error.status === 404) {
      return {
        category: 'not-found',
        userMessage: this.extractSafeMessage(error) ?? 'The requested resource was not found.',
      };
    }

    if (error.status === 409) {
      return {
        category: 'conflict',
        userMessage: this.extractSafeMessage(error) ?? 'A record with the same information already exists.',
      };
    }

    if (error.status === 400 || error.status === 422) {
      return {
        category: 'validation',
        userMessage: this.extractSafeMessage(error) ?? 'Please review the highlighted fields and try again.',
      };
    }

    if (error.status >= 500) {
      return {
        category: 'server',
        userMessage: 'A server error occurred. Please try again shortly.',
      };
    }

    return {
      category: 'unknown',
      userMessage: 'An unexpected error occurred. Please try again.',
    };
  }

  // Only allow short, intentional client-safe messages from 4xx responses
  private extractSafeMessage(error: HttpErrorResponse): string | null {
    if (error.status >= 500 || typeof error.error !== 'object' || error.error === null) {
      return null;
    }

    const payload = error.error as SafeErrorPayload;
    if (typeof payload.message === 'string' && payload.message.trim().length > 0 && payload.message.length <= 160) {
      return payload.message.trim();
    }
    return null;
  }

  private createCorrelationId(): string {
    return `err-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
}
