import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PaginatedResponse } from '../../../core/models/api-response.model';
import { Inquiry, InquiryQueryParams, InquiryStatus } from '../models/inquiry.model';

@Injectable({
  providedIn: 'root',
})
export class InquiryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/inquiries`;

  getInquiries(query: InquiryQueryParams): Observable<PaginatedResponse<Inquiry>> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize);

    if (query.search && query.search.trim().length > 0) {
      params = params.set('search', query.search.trim());
    }
    if (query.status && query.status !== 'all') {
      params = params.set('status', query.status);
    }

    return this.http
      .get<ApiResponse<PaginatedResponse<Inquiry>>>(this.baseUrl, { params })
      .pipe(map((response) => response.data));
  }

  updateStatus(id: string, status: InquiryStatus): Observable<Inquiry> {
    return this.http
      .patch<ApiResponse<Inquiry>>(`${this.baseUrl}/${encodeURIComponent(id)}/status`, { status })
      .pipe(map((response) => response.data));
  }

  deleteInquiry(id: string): Observable<{ deletedId: string }> {
    return this.http
      .delete<ApiResponse<{ deletedId: string }>>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(map((response) => response.data));
  }
}
