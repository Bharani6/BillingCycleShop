import { UserRole } from '../../../core/models/auth.model';

export type UserStatus = 'active' | 'invited' | 'suspended';

export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;
  readonly department: string;
  readonly status: UserStatus;
  readonly lastActiveAt: string;
  readonly createdAt: string;
}

export interface CreateUserPayload {
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;
  readonly department: string;
  readonly status: UserStatus;
}

export interface UpdateUserPayload {
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;
  readonly department: string;
  readonly status: UserStatus;
}

export interface UserQueryParams {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
  readonly role?: UserRole | 'all';
  readonly status?: UserStatus | 'all';
}
