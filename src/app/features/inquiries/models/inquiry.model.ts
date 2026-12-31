export type InquiryStatus = 'new' | 'in_review' | 'contacted' | 'archived';

export interface Inquiry {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly company: string;
  readonly serviceInterest: string;
  readonly budgetRange: string;
  readonly phone?: string;
  readonly message: string;
  readonly status: InquiryStatus;
  readonly createdAt: string;
}

export interface InquiryQueryParams {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
  readonly status?: InquiryStatus | 'all';
}
