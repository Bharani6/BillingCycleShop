export type HttpErrorCategory =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'validation'
  | 'server'
  | 'unknown';

export interface AppError {
  readonly status: number;
  readonly category: HttpErrorCategory;
  readonly userMessage: string;
  readonly correlationId: string;
}
