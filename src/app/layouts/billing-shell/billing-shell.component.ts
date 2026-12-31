import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BillingStoreService } from '../../core/services/billing-store.service';
import { WhatsAppApiService } from '../../core/services/whatsapp-api.service';

@Component({
  selector: 'app-billing-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-shell">
      <header class="topbar no-print">
        <div class="topbar-inner">
          <a routerLink="/" class="brand">
            <span class="brand-icon" aria-hidden="true">
              <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="50" cy="50" r="46" stroke="currentColor" stroke-width="5" />
                <circle cx="55.5" cy="24.5" r="6" fill="currentColor" />
                <path
                  d="M36 45 L47 34 L57 38 L66 43"
                  stroke="currentColor"
                  stroke-width="6.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <circle cx="30" cy="67" r="14" stroke="currentColor" stroke-width="4.5" />
                <circle cx="71" cy="67" r="14" stroke="currentColor" stroke-width="4.5" />
                <path
                  d="M30 67 L46 67 L59 49 L39 50 Z"
                  stroke="currentColor"
                  stroke-width="4"
                  stroke-linejoin="round"
                />
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-name">{{ store.settings().shopName }}</span>
              <span class="brand-sub">Owner Billing Desk</span>
            </span>
          </a>

          <nav class="nav-tabs" aria-label="Primary navigation">
            <a
              routerLink="/"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: true }"
              class="nav-tab"
            >
              <span class="material-icons" aria-hidden="true">receipt_long</span>
              <span>New Bill</span>
            </a>
            <a routerLink="/invoices" routerLinkActive="active" class="nav-tab">
              <span class="material-icons" aria-hidden="true">history</span>
              <span>Invoices</span>
              <span class="tab-badge">{{ store.invoices().length }}</span>
            </a>
            <a routerLink="/settings" routerLinkActive="active" class="nav-tab">
              <span class="material-icons" aria-hidden="true">settings</span>
              <span>Settings</span>
            </a>
          </nav>

          <a
            routerLink="/settings"
            class="owner-wa-chip"
            [class.wa-offline]="!waApi.state().connected"
            title="WhatsApp connection status"
          >
            <span class="wa-dot" aria-hidden="true"></span>
            @if (waApi.state().connected) {
              <span class="wa-label">Connected:</span>
              <span class="wa-num">{{ waApi.state().user?.phone || store.settings().ownerWhatsApp }}</span>
            } @else if (waApi.state().status === 'qr') {
              <span class="wa-num">Scan QR to Link WhatsApp</span>
            } @else {
              <span class="wa-label">WhatsApp:</span>
              <span class="wa-num">{{ store.settings().ownerWhatsApp }}</span>
            }
          </a>
        </div>
      </header>

      <main class="shell-main">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
      }

      .app-shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        background: #eef2f6;
      }

      .topbar {
        position: sticky;
        top: 0;
        z-index: 50;
        background: #163e64;
        color: #ffffff;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.16);
      }

      .topbar-inner {
        max-width: 1520px;
        margin: 0 auto;
        padding: 0.65rem 1.25rem;
        display: flex;
        align-items: center;
        gap: 1.25rem;
        flex-wrap: wrap;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        color: #ffffff;
        text-decoration: none;
        margin-right: auto;
      }

      .brand-icon {
        width: 38px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.12);
        border-radius: 50%;
        padding: 3px;
        flex-shrink: 0;

        svg {
          width: 100%;
          height: 100%;
        }
      }

      .brand-text {
        display: flex;
        flex-direction: column;
        line-height: 1.15;
      }

      .brand-name {
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
        font-size: 0.98rem;
        font-weight: 800;
        letter-spacing: 0.03em;
      }

      .brand-sub {
        font-size: 0.72rem;
        color: #cbd5e1;
        font-weight: 500;
      }

      .nav-tabs {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        background: rgba(255, 255, 255, 0.1);
        padding: 0.25rem;
        border-radius: 10px;
      }

      .nav-tab {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.45rem 0.85rem;
        border-radius: 7px;
        font-size: 0.84rem;
        font-weight: 600;
        color: #e2e8f0;
        transition: background 0.15s ease, color 0.15s ease;
        white-space: nowrap;

        .material-icons {
          font-size: 18px;
        }

        &:hover {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }

        &.active {
          background: #ffffff;
          color: #163e64;
        }
      }

      .tab-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 18px;
        padding: 0 5px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.22);
        font-size: 0.7rem;
        font-weight: 700;
      }

      .nav-tab.active .tab-badge {
        background: #dce6f1;
        color: #163e64;
      }

      .owner-wa-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        background: rgba(37, 211, 102, 0.16);
        border: 1px solid rgba(37, 211, 102, 0.42);
        color: #ecfdf5;
        padding: 0.35rem 0.75rem;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 600;
        white-space: nowrap;
      }

      .wa-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #25d366;
        box-shadow: 0 0 0 3px rgba(37, 211, 102, 0.25);
      }

      .wa-label {
        color: #bbf7d0;
      }

      .owner-wa-chip.wa-offline {
        background: rgba(251, 191, 36, 0.16);
        border-color: rgba(251, 191, 36, 0.45);
        color: #fef3c7;

        .wa-dot {
          background: #fbbf24;
          box-shadow: 0 0 0 3px rgba(251, 191, 36, 0.25);
        }

        .wa-label {
          color: #fde68a;
        }
      }

      .shell-main {
        flex: 1;
        width: 100%;
      }

      @media (max-width: 900px) {
        .owner-wa-chip {
          display: none;
        }
      }

      @media (max-width: 640px) {
        .topbar-inner {
          padding: 0.6rem 0.75rem;
          gap: 0.6rem;
        }

        .nav-tabs {
          width: 100%;
          justify-content: space-between;
        }

        .nav-tab {
          flex: 1;
          justify-content: center;
          padding: 0.42rem 0.45rem;
          font-size: 0.78rem;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BillingShellComponent implements OnInit {
  readonly store = inject(BillingStoreService);
  readonly waApi = inject(WhatsAppApiService);

  ngOnInit(): void {
    void this.waApi.refreshStatus();
  }
}
