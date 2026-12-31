export interface ServiceOffering {
  readonly id: string;
  readonly icon: string;
  readonly title: string;
  readonly summary: string;
  readonly deliverables: readonly string[];
  readonly category: 'engineering' | 'cloud' | 'design' | 'advisory';
}

export interface CaseStudy {
  readonly id: string;
  readonly client: string;
  readonly industry: string;
  readonly title: string;
  readonly outcome: string;
  readonly metric: string;
  readonly tags: readonly string[];
}

export interface Testimonial {
  readonly id: string;
  readonly quote: string;
  readonly author: string;
  readonly role: string;
  readonly company: string;
  readonly rating: number;
}

export interface ProcessStep {
  readonly stepNumber: string;
  readonly title: string;
  readonly description: string;
}

export interface StudioMetric {
  readonly label: string;
  readonly value: string;
}

export interface ShowcaseOverview {
  readonly metrics: readonly StudioMetric[];
  readonly services: readonly ServiceOffering[];
  readonly caseStudies: readonly CaseStudy[];
  readonly testimonials: readonly Testimonial[];
  readonly processSteps: readonly ProcessStep[];
}

export interface CreateInquiryPayload {
  readonly fullName: string;
  readonly email: string;
  readonly company: string;
  readonly serviceInterest: string;
  readonly budgetRange: string;
  readonly phone?: string;
  readonly message: string;
  readonly consentAccepted: boolean;
}
