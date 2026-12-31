export interface ApiResponse<T> {
  readonly data: T;
  readonly message?: string;
  readonly timestamp: string;
}

export interface PaginatedResponse<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

export interface PageQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
}
