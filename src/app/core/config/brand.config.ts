export interface BrandConfig {
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly description: string;
  readonly email: string;
  readonly phone: string;
  readonly location: string;
  readonly businessHours: string;
  readonly copyrightYear: number;
}

export const BRAND_CONFIG: BrandConfig = {
  name: 'Vanguard Digital',
  shortName: 'VD',
  tagline: 'Product Engineering & Cloud Advisory',
  description:
    'We partner with ambitious enterprises and high-growth startups to design, build, and scale resilient digital platforms.',
  email: 'hello@vanguarddigital.example',
  phone: '+1 (415) 555-0194',
  location: '548 Market St, San Francisco, CA',
  businessHours: 'Mon–Fri, 9:00 AM – 6:00 PM PT',
  copyrightYear: 2026,
};
