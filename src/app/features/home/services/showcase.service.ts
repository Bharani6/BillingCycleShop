import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../core/models/api-response.model';
import { Inquiry } from '../../inquiries/models/inquiry.model';
import { CreateInquiryPayload, ShowcaseOverview } from '../models/showcase.model';

@Injectable({
  providedIn: 'root',
})
export class ShowcaseService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getOverview(): Observable<ShowcaseOverview> {
    return this.http
      .get<ApiResponse<ShowcaseOverview>>(`${this.apiUrl}/showcase/overview`)
      .pipe(map((response) => response.data));
  }

  submitInquiry(payload: CreateInquiryPayload): Observable<Inquiry> {
    return this.http
      .post<ApiResponse<Inquiry>>(`${this.apiUrl}/inquiries`, payload)
      .pipe(map((response) => response.data));
  }
}
