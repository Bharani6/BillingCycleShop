import { Injectable } from '@angular/core';
import type { ActivityItem, DashboardSummary } from '../../features/dashboard/models/dashboard.model';
import type {
  CreateInquiryPayload,
  ShowcaseOverview,
} from '../../features/home/models/showcase.model';
import type {
  Inquiry,
  InquiryQueryParams,
  InquiryStatus,
} from '../../features/inquiries/models/inquiry.model';
import type {
  CreateUserPayload,
  UpdateUserPayload,
  User,
  UserQueryParams,
} from '../../features/users/models/user.model';
import {
  INITIAL_ACTIVITY,
  INITIAL_INQUIRIES,
  INITIAL_USERS,
  MOCK_CREDENTIALS,
  MOCK_SHOWCASE,
} from '../data/mock-database';
import type { PaginatedResponse } from '../models/api-response.model';
import type { LoginRequest, LoginResponse } from '../models/auth.model';

export interface MockResult<T> {
  readonly status: number;
  readonly body: T;
  readonly message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class MockApiStoreService {
  private users: User[] = [...INITIAL_USERS];
  private inquiries: Inquiry[] = [...INITIAL_INQUIRIES];
  private activity: ActivityItem[] = [...INITIAL_ACTIVITY];
  private nextUserSeq = 9;
  private nextInquirySeq = 106;

  authenticate(payload: LoginRequest): MockResult<LoginResponse | { message: string }> {
    const email = payload.email.trim().toLowerCase();
    const match = MOCK_CREDENTIALS.find(
      (cred) => cred.email.toLowerCase() === email && cred.password === payload.password,
    );

    if (!match) {
      return {
        status: 401,
        body: { message: 'Invalid email or password. Try the demo credentials below.' },
      };
    }

    const tokenPayload = btoa(`${match.user.id}:${match.user.role}:${Date.now()}`);
    return {
      status: 200,
      body: {
        accessToken: `mock.${tokenPayload}.sig`,
        expiresInSeconds: payload.rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 8,
        user: match.user,
      },
      message: `Welcome back, ${match.user.name}.`,
    };
  }

  getShowcaseOverview(): ShowcaseOverview {
    return MOCK_SHOWCASE;
  }

  getDashboardSummary(): DashboardSummary {
    const activeUsers = this.users.filter((u) => u.status === 'active').length;
    const pendingInvites = this.users.filter((u) => u.status === 'invited').length;
    const newInquiries = this.inquiries.filter((i) => i.status === 'new').length;
    const openPipeline = this.inquiries.filter((i) => i.status !== 'archived').length;

    return {
      stats: [
        {
          id: 'stat-users',
          label: 'Total Team Users',
          value: String(this.users.length),
          delta: `${activeUsers} active accounts`,
          trend: 'up',
          icon: 'group',
          accent: 'primary',
        },
        {
          id: 'stat-inquiries',
          label: 'New Inquiries',
          value: String(newInquiries),
          delta: `${openPipeline} active in pipeline`,
          trend: newInquiries > 0 ? 'up' : 'neutral',
          icon: 'inbox',
          accent: 'info',
        },
        {
          id: 'stat-invites',
          label: 'Pending Invitations',
          value: String(pendingInvites),
          delta: 'Awaiting onboarding',
          trend: 'neutral',
          icon: 'mark_email_unread',
          accent: 'warning',
        },
        {
          id: 'stat-sla',
          label: 'SLA Health',
          value: '99.98%',
          delta: '+0.04% vs last quarter',
          trend: 'up',
          icon: 'verified',
          accent: 'success',
        },
      ],
      recentInquiries: this.inquiries.slice(0, 5),
      activity: this.activity.slice(0, 6),
      generatedAt: new Date().toISOString(),
    };
  }

  getUsers(query: UserQueryParams): PaginatedResponse<User> {
    const search = (query.search ?? '').trim().toLowerCase();
    const filtered = this.users.filter((user) => {
      const matchesSearch =
        search.length === 0 ||
        user.name.toLowerCase().includes(search) ||
        user.email.toLowerCase().includes(search) ||
        user.department.toLowerCase().includes(search);
      const matchesRole = !query.role || query.role === 'all' || user.role === query.role;
      const matchesStatus = !query.status || query.status === 'all' || user.status === query.status;
      return matchesSearch && matchesRole && matchesStatus;
    });

    const start = query.page * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  createUser(payload: CreateUserPayload): MockResult<User | { message: string }> {
    const normalizedEmail = payload.email.trim().toLowerCase();
    if (this.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      return {
        status: 409,
        body: { message: 'A user with this email address already exists.' },
      };
    }

    const now = new Date().toISOString();
    const created: User = {
      id: `usr-${String(this.nextUserSeq++).padStart(3, '0')}`,
      name: payload.name.trim(),
      email: normalizedEmail,
      role: payload.role,
      department: payload.department.trim(),
      status: payload.status,
      lastActiveAt: now,
      createdAt: now,
    };

    this.users = [created, ...this.users];
    this.recordActivity(
      'New user added',
      `${created.name} was added to ${created.department} as ${created.role}.`,
      'person_add',
      'primary',
    );
    return { status: 201, body: created, message: 'User created successfully.' };
  }

  updateUser(id: string, payload: UpdateUserPayload): MockResult<User | { message: string }> {
    const index = this.users.findIndex((u) => u.id === id);
    if (index === -1) {
      return { status: 404, body: { message: 'User not found.' } };
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const duplicate = this.users.some(
      (u) => u.id !== id && u.email.toLowerCase() === normalizedEmail,
    );
    if (duplicate) {
      return {
        status: 409,
        body: { message: 'Another user already uses that email address.' },
      };
    }

    const updated: User = {
      ...this.users[index],
      name: payload.name.trim(),
      email: normalizedEmail,
      role: payload.role,
      department: payload.department.trim(),
      status: payload.status,
    };

    this.users = this.users.map((user) => (user.id === id ? updated : user));
    this.recordActivity(
      'User updated',
      `Profile settings updated for ${updated.name}.`,
      'manage_accounts',
      'info',
    );
    return { status: 200, body: updated, message: 'User updated successfully.' };
  }

  deleteUser(id: string): MockResult<{ deletedId: string } | { message: string }> {
    const target = this.users.find((u) => u.id === id);
    if (!target) {
      return { status: 404, body: { message: 'User not found.' } };
    }
    this.users = this.users.filter((u) => u.id !== id);
    this.recordActivity('User removed', `${target.name} was removed from the directory.`, 'person_remove', 'warning');
    return { status: 200, body: { deletedId: id }, message: 'User deleted successfully.' };
  }

  getInquiries(query: InquiryQueryParams): PaginatedResponse<Inquiry> {
    const search = (query.search ?? '').trim().toLowerCase();
    const filtered = this.inquiries.filter((item) => {
      const matchesSearch =
        search.length === 0 ||
        item.fullName.toLowerCase().includes(search) ||
        item.company.toLowerCase().includes(search) ||
        item.email.toLowerCase().includes(search) ||
        item.serviceInterest.toLowerCase().includes(search);
      const matchesStatus = !query.status || query.status === 'all' || item.status === query.status;
      return matchesSearch && matchesStatus;
    });

    const start = query.page * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  createInquiry(payload: CreateInquiryPayload): MockResult<Inquiry> {
    const created: Inquiry = {
      id: `inq-${this.nextInquirySeq++}`,
      fullName: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      company: payload.company.trim(),
      serviceInterest: payload.serviceInterest,
      budgetRange: payload.budgetRange,
      phone: payload.phone?.trim() || undefined,
      message: payload.message.trim(),
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    this.inquiries = [created, ...this.inquiries];
    this.recordActivity(
      'New project inquiry received',
      `${created.company} requested ${created.serviceInterest}.`,
      'mail',
      'info',
    );
    return {
      status: 201,
      body: created,
      message: 'Thank you! Our team will respond within one business day.',
    };
  }

  updateInquiryStatus(id: string, status: InquiryStatus): MockResult<Inquiry | { message: string }> {
    const target = this.inquiries.find((i) => i.id === id);
    if (!target) {
      return { status: 404, body: { message: 'Inquiry not found.' } };
    }

    const updated: Inquiry = { ...target, status };
    this.inquiries = this.inquiries.map((i) => (i.id === id ? updated : i));
    this.recordActivity(
      'Inquiry status updated',
      `${updated.company} marked as ${status.replace('_', ' ')}.`,
      'fact_check',
      'success',
    );
    return { status: 200, body: updated, message: 'Inquiry status updated.' };
  }

  deleteInquiry(id: string): MockResult<{ deletedId: string } | { message: string }> {
    const target = this.inquiries.find((i) => i.id === id);
    if (!target) {
      return { status: 404, body: { message: 'Inquiry not found.' } };
    }
    this.inquiries = this.inquiries.filter((i) => i.id !== id);
    return { status: 200, body: { deletedId: id }, message: 'Inquiry deleted.' };
  }

  private recordActivity(
    title: string,
    description: string,
    icon: string,
    tone: ActivityItem['tone'],
  ): void {
    const entry: ActivityItem = {
      id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      description,
      timestamp: new Date().toISOString(),
      icon,
      tone,
    };
    this.activity = [entry, ...this.activity].slice(0, 12);
  }
}
