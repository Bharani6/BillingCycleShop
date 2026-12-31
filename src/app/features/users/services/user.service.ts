import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PaginatedResponse } from '../../../core/models/api-response.model';
import {
  CreateUserPayload,
  UpdateUserPayload,
  User,
  UserQueryParams,
} from '../models/user.model';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  getUsers(query: UserQueryParams): Observable<PaginatedResponse<User>> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize);

    if (query.search && query.search.trim().length > 0) {
      params = params.set('search', query.search.trim());
    }
    if (query.role && query.role !== 'all') {
      params = params.set('role', query.role);
    }
    if (query.status && query.status !== 'all') {
      params = params.set('status', query.status);
    }

    return this.http
      .get<ApiResponse<PaginatedResponse<User>>>(this.baseUrl, { params })
      .pipe(map((response) => response.data));
  }

  createUser(payload: CreateUserPayload): Observable<User> {
    return this.http
      .post<ApiResponse<User>>(this.baseUrl, payload)
      .pipe(map((response) => response.data));
  }

  updateUser(id: string, payload: UpdateUserPayload): Observable<User> {
    return this.http
      .put<ApiResponse<User>>(`${this.baseUrl}/${encodeURIComponent(id)}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteUser(id: string): Observable<{ deletedId: string }> {
    return this.http
      .delete<ApiResponse<{ deletedId: string }>>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(map((response) => response.data));
  }
}
