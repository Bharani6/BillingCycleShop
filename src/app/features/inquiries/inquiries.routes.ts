import { Routes } from '@angular/router';

export const INQUIRIES_ROUTES: Routes = [
  {
    path: '',
    title: 'Inquiries — Vanguard Digital',
    loadComponent: () =>
      import('./components/inquiries-page/inquiries-page.component').then(
        (m) => m.InquiriesPageComponent,
      ),
  },
];
