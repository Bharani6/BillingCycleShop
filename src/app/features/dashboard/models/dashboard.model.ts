import { Inquiry } from '../../inquiries/models/inquiry.model';

export interface DashboardStat {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly delta: string;
  readonly trend: 'up' | 'down' | 'neutral';
  readonly icon: string;
  readonly accent: 'primary' | 'success' | 'warning' | 'info';
}

export interface ActivityItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly timestamp: string;
  readonly icon: string;
  readonly tone: 'primary' | 'success' | 'warning' | 'info';
}

export interface DashboardSummary {
  readonly stats: readonly DashboardStat[];
  readonly recentInquiries: readonly Inquiry[];
  readonly activity: readonly ActivityItem[];
  readonly generatedAt: string;
}
