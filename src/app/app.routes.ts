import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./layouts/billing-shell/billing-shell.component').then(
        (m) => m.BillingShellComponent,
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/billing/billing-editor.component').then(
            (m) => m.BillingEditorComponent,
          ),
      },
      {
        path: 'invoices',
        loadComponent: () =>
          import('./features/billing/invoice-history.component').then(
            (m) => m.InvoiceHistoryComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/billing/shop-settings.component').then(
            (m) => m.ShopSettingsComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
