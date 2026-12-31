import type { AuthUser, UserRole } from '../models/auth.model';
import type { ActivityItem } from '../../features/dashboard/models/dashboard.model';
import type { ShowcaseOverview } from '../../features/home/models/showcase.model';
import type { Inquiry } from '../../features/inquiries/models/inquiry.model';
import type { User } from '../../features/users/models/user.model';

export interface MockCredential {
  readonly email: string;
  readonly password: string;
  readonly user: AuthUser;
}

export const MOCK_CREDENTIALS: readonly MockCredential[] = [
  {
    email: 'admin@vanguard.example',
    password: 'Password@123',
    user: {
      id: 'usr-001',
      name: 'Elena Vance',
      email: 'admin@vanguard.example',
      role: 'admin',
      title: 'Principal Operations Director',
    },
  },
  {
    email: 'manager@vanguard.example',
    password: 'Password@123',
    user: {
      id: 'usr-002',
      name: 'Marcus Chen',
      email: 'manager@vanguard.example',
      role: 'manager',
      title: 'Client Delivery Manager',
    },
  },
  {
    email: 'viewer@vanguard.example',
    password: 'Password@123',
    user: {
      id: 'usr-004',
      name: 'Priya Nair',
      email: 'viewer@vanguard.example',
      role: 'viewer',
      title: 'Business Analyst',
    },
  },
];

export const MOCK_SHOWCASE: ShowcaseOverview = {
  metrics: [
    { value: '120+', label: 'Enterprise launches shipped' },
    { value: '99.98%', label: 'Average platform uptime' },
    { value: '4.9/5', label: 'Client satisfaction score' },
    { value: '6 wks', label: 'Typical MVP delivery cycle' },
  ],
  services: [
    {
      id: 'svc-web',
      icon: 'web',
      category: 'engineering',
      title: 'Enterprise Web Engineering',
      summary:
        'Scalable Angular and TypeScript web platforms designed with strict architecture, accessibility, and automated testing.',
      deliverables: ['Standalone Angular architecture', 'Design system libraries', 'WCAG AA compliance'],
    },
    {
      id: 'svc-cloud',
      icon: 'cloud_done',
      category: 'cloud',
      title: 'Cloud Architecture & DevOps',
      summary:
        'Modernize legacy infrastructure with resilient cloud-native deployments, observability, and zero-downtime CI/CD pipelines.',
      deliverables: ['Multi-region cloud blueprints', 'CI/CD automation', 'Cost & reliability audits'],
    },
    {
      id: 'svc-design',
      icon: 'design_services',
      category: 'design',
      title: 'Product Design & UX Strategy',
      summary:
        'Research-backed interfaces, interactive prototypes, and scalable token-based design systems tailored to complex workflows.',
      deliverables: ['UX research & flows', 'Tokenized design systems', 'Usability validation'],
    },
    {
      id: 'svc-api',
      icon: 'hub',
      category: 'engineering',
      title: 'API & Platform Integration',
      summary:
        'Connect ERP, CRM, payments, and analytics platforms with clean contracts, typed clients, and centralized security controls.',
      deliverables: ['REST & GraphQL gateways', 'Auth & SSO integration', 'Contract documentation'],
    },
    {
      id: 'svc-data',
      icon: 'insights',
      category: 'advisory',
      title: 'Analytics & Executive Dashboards',
      summary:
        'Turn operational data into responsive real-time dashboards that give leadership clear visibility into revenue and SLA health.',
      deliverables: ['KPI instrumentation', 'Role-based reporting', 'Anomaly alerting'],
    },
    {
      id: 'svc-advisory',
      icon: 'shield',
      category: 'advisory',
      title: 'Technical Advisory & Modernization',
      summary:
        'Hands-on architecture reviews, performance tuning, and incremental migration roadmaps without disrupting active customers.',
      deliverables: ['Codebase health audits', 'Security hardening', 'Team enablement workshops'],
    },
  ],
  caseStudies: [
    {
      id: 'cs-1',
      client: 'Northstar Logistics',
      industry: 'Supply Chain',
      title: 'Unified Freight Operations Portal',
      outcome: 'Consolidated four legacy tracking tools into a single responsive Angular Material workspace.',
      metric: '42% faster dispatch',
      tags: ['Angular', 'Cloud API', 'Design System'],
    },
    {
      id: 'cs-2',
      client: 'Meridian Health Systems',
      industry: 'Healthcare',
      title: 'Patient Intake & Scheduling Suite',
      outcome: 'Streamlined multi-step clinic onboarding with accessible reactive forms and automated verification.',
      metric: '63% fewer intake errors',
      tags: ['UX Strategy', 'Accessibility', 'Security'],
    },
    {
      id: 'cs-3',
      client: 'Caspian FinTech',
      industry: 'Financial Services',
      title: 'Treasury Reporting Console',
      outcome: 'Delivered a real-time executive dashboard handling millions of daily ledger rows with sub-second filters.',
      metric: '99.99% uptime SLA',
      tags: ['Dashboards', 'Performance', 'Architecture'],
    },
  ],
  testimonials: [
    {
      id: 'tm-1',
      quote:
        'Vanguard transformed our scattered internal tools into one crisp, dependable portal. Their engineering standards elevated our whole team.',
      author: 'Hannah Lindqvist',
      role: 'VP of Engineering',
      company: 'Northstar Logistics',
      rating: 5,
    },
    {
      id: 'tm-2',
      quote:
        'Every sprint shipped on schedule with clean documentation, thoughtful UX, and zero surprises at launch. Best partner we have worked with.',
      author: 'David Okafor',
      role: 'Chief Product Officer',
      company: 'Meridian Health Systems',
      rating: 5,
    },
    {
      id: 'tm-3',
      quote:
        'They helped us modernize our core Angular platform incrementally while keeping our enterprise customers running at 99.99% availability.',
      author: 'Sofia Morales',
      role: 'CTO',
      company: 'Caspian FinTech',
      rating: 5,
    },
  ],
  processSteps: [
    {
      stepNumber: '01',
      title: 'Discovery & Alignment',
      description: 'We map business goals, user journeys, and technical constraints into a clear, prioritized delivery plan.',
    },
    {
      stepNumber: '02',
      title: 'Architecture & Design',
      description: 'Define modular frontend architecture, API contracts, and tokenized UI prototypes before writing production code.',
    },
    {
      stepNumber: '03',
      title: 'Iterative Delivery',
      description: 'Ship tested, accessible increments every two weeks with live previews and transparent progress tracking.',
    },
    {
      stepNumber: '04',
      title: 'Launch & Enablement',
      description: 'Smooth rollout, observability checks, and structured handoff so your internal teams move with confidence.',
    },
  ],
};

export const INITIAL_USERS: readonly User[] = [
  {
    id: 'usr-001',
    name: 'Elena Vance',
    email: 'admin@vanguard.example',
    role: 'admin',
    department: 'Operations',
    status: 'active',
    lastActiveAt: '2026-12-31T08:15:00Z',
    createdAt: '2025-02-10T10:00:00Z',
  },
  {
    id: 'usr-002',
    name: 'Marcus Chen',
    email: 'manager@vanguard.example',
    role: 'manager',
    department: 'Client Delivery',
    status: 'active',
    lastActiveAt: '2026-12-31T07:40:00Z',
    createdAt: '2025-03-18T11:30:00Z',
  },
  {
    id: 'usr-003',
    name: 'Hannah Lindqvist',
    email: 'hannah.l@northstar.example',
    role: 'manager',
    department: 'Engineering',
    status: 'active',
    lastActiveAt: '2026-12-30T16:20:00Z',
    createdAt: '2025-05-04T09:15:00Z',
  },
  {
    id: 'usr-004',
    name: 'Priya Nair',
    email: 'viewer@vanguard.example',
    role: 'viewer',
    department: 'Analytics',
    status: 'active',
    lastActiveAt: '2026-12-30T14:05:00Z',
    createdAt: '2025-06-21T13:45:00Z',
  },
  {
    id: 'usr-005',
    name: 'Lucas Meyer',
    email: 'lucas.meyer@caspian.example',
    role: 'viewer',
    department: 'Finance',
    status: 'invited',
    lastActiveAt: '2026-12-28T09:00:00Z',
    createdAt: '2026-12-22T15:10:00Z',
  },
  {
    id: 'usr-006',
    name: 'Amara Osei',
    email: 'amara.osei@vanguard.example',
    role: 'manager',
    department: 'Product Design',
    status: 'active',
    lastActiveAt: '2026-12-31T06:55:00Z',
    createdAt: '2025-08-14T10:20:00Z',
  },
  {
    id: 'usr-007',
    name: 'Daniel Brooks',
    email: 'd.brooks@meridian.example',
    role: 'viewer',
    department: 'Compliance',
    status: 'suspended',
    lastActiveAt: '2026-11-19T12:12:00Z',
    createdAt: '2025-09-02T08:00:00Z',
  },
  {
    id: 'usr-008',
    name: 'Claire Dubois',
    email: 'claire.dubois@vanguard.example',
    role: 'admin',
    department: 'Cloud Platform',
    status: 'active',
    lastActiveAt: '2026-12-31T07:10:00Z',
    createdAt: '2025-04-29T14:00:00Z',
  },
];

export const INITIAL_INQUIRIES: readonly Inquiry[] = [
  {
    id: 'inq-101',
    fullName: 'Rachel Kim',
    email: 'rachel.kim@harborgrid.example',
    company: 'HarborGrid Energy',
    serviceInterest: 'Enterprise Web Engineering',
    budgetRange: '$50k – $100k',
    phone: '+1 (206) 555-0148',
    message: 'Looking to rebuild our grid monitoring portal in Angular with strict role-based dashboards.',
    status: 'new',
    createdAt: '2026-12-30T15:30:00Z',
  },
  {
    id: 'inq-102',
    fullName: 'Tomasz Nowak',
    email: 't.nowak@balticroute.example',
    company: 'Baltic Route Freight',
    serviceInterest: 'Cloud Architecture & DevOps',
    budgetRange: '$100k+',
    phone: '+48 22 555 0199',
    message: 'Need a multi-region cloud migration plan and automated CI/CD for our fleet API platform.',
    status: 'in_review',
    createdAt: '2026-12-29T11:20:00Z',
  },
  {
    id: 'inq-103',
    fullName: 'Nadia Patel',
    email: 'nadia@luminahealth.example',
    company: 'Lumina Health',
    serviceInterest: 'Product Design & UX Strategy',
    budgetRange: '$25k – $50k',
    message: 'Seeking a design system refresh and accessible patient booking experience.',
    status: 'contacted',
    createdAt: '2026-12-27T09:45:00Z',
  },
  {
    id: 'inq-104',
    fullName: 'Owen Gallagher',
    email: 'owen.g@kestrelbio.example',
    company: 'Kestrel BioLabs',
    serviceInterest: 'Analytics & Executive Dashboards',
    budgetRange: '$50k – $100k',
    message: 'We want executive KPI dashboards aggregating lab throughput and QA compliance status.',
    status: 'new',
    createdAt: '2026-12-26T17:10:00Z',
  },
  {
    id: 'inq-105',
    fullName: 'Mei-Ling Zhou',
    email: 'ml.zhou@orbitpay.example',
    company: 'OrbitPay',
    serviceInterest: 'Technical Advisory & Modernization',
    budgetRange: '$25k – $50k',
    message: 'Requesting an architecture audit before our Series B enterprise rollout.',
    status: 'archived',
    createdAt: '2026-12-18T13:05:00Z',
  },
];

export const INITIAL_ACTIVITY: readonly ActivityItem[] = [
  {
    id: 'act-1',
    title: 'New project inquiry received',
    description: 'HarborGrid Energy requested Enterprise Web Engineering.',
    timestamp: '2026-12-30T15:30:00Z',
    icon: 'mail',
    tone: 'info',
  },
  {
    id: 'act-2',
    title: 'User invitation sent',
    description: 'Lucas Meyer (Caspian FinTech) was invited as Viewer.',
    timestamp: '2026-12-28T09:00:00Z',
    icon: 'person_add',
    tone: 'primary',
  },
  {
    id: 'act-3',
    title: 'Inquiry moved to In Review',
    description: 'Baltic Route Freight scoped for Cloud Architecture.',
    timestamp: '2026-12-29T11:45:00Z',
    icon: 'fact_check',
    tone: 'warning',
  },
  {
    id: 'act-4',
    title: 'Security review completed',
    description: 'Quarterly role-permission verification passed cleanly.',
    timestamp: '2026-12-26T10:00:00Z',
    icon: 'verified_user',
    tone: 'success',
  },
];

export function isValidRole(value: string): value is UserRole {
  return value === 'admin' || value === 'manager' || value === 'viewer';
}
