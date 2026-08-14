/* ============================================================
   Shared top bar — logo, app switcher, notifications bell,
   and the live "field update" toast. Used by all three apps.
   ============================================================ */
import { Component, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  IonIcon, IonButton, IonBadge, IonPopover, IonContent, IonList, IonItem, IonLabel,
} from '@ionic/angular/standalone';
import { StoreService } from '../core/store.service';
import { ActivityEvent } from '../core/models';
import { REASONS } from '../core/data';
import { ReasonBadgeComponent } from '../core/ui/ui.components';

const EVENT_VERB: Record<string, string> = {
  slipped: 'slipped', recovered: 'recovered', done: 'marked done', updated: 'updated',
  missed: 'missed', atrisk: 'flagged at risk', created: 'added', deleted: 'deleted', rebaselined: 're-baselined',
};

@Component({
  selector: 'mc-top-bar',
  standalone: true,
  imports: [
    CommonModule, RouterLink, IonIcon, IonButton, IonBadge, IonPopover,
    IonContent, IonList, IonItem, IonLabel, ReasonBadgeComponent,
  ],
  template: `
    <header class="topbar">
      <a routerLink="/" class="brand">
        <span class="mark">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2l10 10-10 10L2 12 12 2z" fill="var(--primary)" opacity="0.16" />
            <path d="M12 6.5l5.5 5.5L12 17.5 6.5 12 12 6.5z" fill="var(--primary)" />
          </svg>
        </span>
        <span class="brand-txt">
          <span class="brand-name">Milestone Command</span>
          @if (sub()) { <span class="brand-sub">{{ sub() }}</span> }
        </span>
      </a>

      <div class="sep"></div>

      <!-- app switcher -->
      <ion-button id="app-switch-btn" size="small" fill="outline">
        <ion-icon [name]="curApp().icon" slot="start"></ion-icon>
        {{ curApp().label }}
        <ion-icon name="chevron-down" slot="end"></ion-icon>
      </ion-button>
      <ion-popover trigger="app-switch-btn" [dismissOnSelect]="true" side="bottom" alignment="start">
        <ng-template>
          <ion-content class="switcher-pop">
            <ion-list lines="none">
              @for (a of apps; track a.key) {
                <ion-item button [routerLink]="a.route" [class.active]="a.key === app()">
                  <ion-icon [name]="a.icon" slot="start" [color]="a.key === app() ? 'primary' : 'medium'"></ion-icon>
                  <ion-label>
                    <h3>{{ a.label }}</h3>
                    <p>{{ a.who }}</p>
                  </ion-label>
                </ion-item>
              }
            </ion-list>
          </ion-content>
        </ng-template>
      </ion-popover>

      <div class="spacer"></div>
      <ng-content></ng-content>

      <!-- notifications -->
      <ion-button id="notif-btn" size="small" fill="clear" (click)="onOpenNotif()" class="notif-btn">
        <ion-icon name="notifications-outline" slot="icon-only"></ion-icon>
        @if (store.unseenCount() > 0) {
          <ion-badge color="danger" class="notif-badge">{{ store.unseenCount() }}</ion-badge>
        }
      </ion-button>
      <ion-popover trigger="notif-btn" side="bottom" alignment="end">
        <ng-template>
          <ion-content class="notif-pop">
            <div class="notif-head">
              <span class="notif-title">Activity</span>
              <span class="eyebrow">Live · all apps</span>
            </div>
            @if (store.events().length === 0) {
              <div class="notif-empty">No activity yet. Updates from the Field app appear here in real time.</div>
            }
            @for (e of store.events(); track e.id) {
              <div class="notif-row">
                <span class="notif-ic" [style.background]="tint(e, 0.95, 0.04)" [style.color]="tint(e, 0.45, 0.12)">
                  <ion-icon [name]="iconFor(e)"></ion-icon>
                </span>
                <div class="notif-body">
                  <div class="notif-line"><b>{{ e.name }}</b> {{ verb(e) }}
                    @if (e.days) { · <span class="num" [style.color]="e.days > 0 ? 'var(--red-text)' : 'var(--ahead)'">{{ e.days > 0 ? '+' : '−' }}{{ abs(e.days) }}d</span> }
                  </div>
                  <div class="notif-meta">
                    @if (e.reason) { <mc-reason-badge [reason]="e.reason" [small]="true"></mc-reason-badge> }
                    <span class="ago">{{ e.app === 'field' ? 'Field' : e.by }} · {{ ago(e.at) }}</span>
                  </div>
                </div>
              </div>
            }
          </ion-content>
        </ng-template>
      </ion-popover>
    </header>

    <!-- live toast for remote field updates -->
    @if (store.pulse(); as p) {
      <div class="toast" (click)="store.clearPulse()">
        <span class="toast-ic"><ion-icon name="phone-portrait-outline"></ion-icon></span>
        <div>
          <div class="toast-eyebrow">Live field update</div>
          <div class="toast-line"><b>{{ p.name }}</b> {{ verb(p) }}
            @if (p.days) { <span class="num" [style.color]="p.days > 0 ? 'var(--red-text)' : 'var(--ahead)'">{{ p.days > 0 ? '+' : '−' }}{{ abs(p.days) }}d</span> }
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .topbar { display: flex; align-items: center; gap: 16px; height: 56px; padding: 0 var(--s6);
      background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 30; }
    .brand { display: flex; align-items: center; gap: 9px; text-decoration: none; }
    .brand-txt { line-height: 1.05; }
    .brand-name { display: block; font-weight: 700; font-size: 14.5px; letter-spacing: -0.01em; color: var(--ink); white-space: nowrap; }
    .brand-sub { display: block; font-size: 11px; color: var(--ink-3); font-weight: 600; letter-spacing: 0.02em; }
    .sep { width: 1px; height: 26px; background: var(--border); }
    .spacer { flex: 1; }
    .mark { display: inline-flex; }
    .notif-btn { position: relative; }
    .notif-badge { position: absolute; top: 2px; right: 2px; font-size: 9.5px; --padding-start: 4px; --padding-end: 4px; }
    ion-button { --box-shadow: none; }

    .switcher-pop { --width: 250px; }
    ion-item.active { --background: var(--primary-weak); }

    .notif-pop { --width: 340px; }
    .notif-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid var(--border); }
    .notif-title { font-weight: 700; font-size: 13.5px; }
    .notif-empty { padding: 28px 16px; text-align: center; color: var(--ink-3); font-size: 13px; }
    .notif-row { display: flex; gap: 11px; padding: 11px 16px; border-bottom: 1px solid var(--border); }
    .notif-ic { width: 28px; height: 28px; border-radius: 7px; flex: none; display: flex; align-items: center; justify-content: center; font-size: 15px; }
    .notif-body { min-width: 0; flex: 1; }
    .notif-line { font-size: 12.5px; line-height: 1.35; }
    .notif-meta { display: flex; align-items: center; gap: 7px; margin-top: 4px; }
    .ago { font-size: 11px; color: var(--ink-3); }

    .toast { position: fixed; bottom: 22px; left: 50%; transform: translateX(-50%); z-index: 200;
      display: flex; align-items: center; gap: 12px; padding: 11px 16px 11px 12px;
      background: var(--surface); border: 1px solid var(--border-2); border-radius: var(--r-lg);
      box-shadow: var(--sh-3); cursor: pointer; animation: toastUp .3s cubic-bezier(.2,.8,.2,1); }
    .toast-ic { width: 30px; height: 30px; border-radius: 8px; flex: none; background: var(--primary-weak);
      color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 16px; }
    .toast-eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--primary); }
    .toast-line { font-size: 13px; margin-top: 1px; }
    @keyframes toastUp { from { opacity: 0; transform: translateX(-50%) translateY(12px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
  `],
})
export class TopBarComponent {
  store = inject(StoreService);
  app = input<'dashboards' | 'field' | 'templates'>('dashboards');
  sub = input<string>('');

  apps = [
    { key: 'dashboards', label: 'Dashboards', icon: 'speedometer-outline', route: '/dashboards', who: 'Executives · Managers' },
    { key: 'field', label: 'Field', icon: 'phone-portrait-outline', route: '/field', who: 'Site teams' },
    { key: 'templates', label: 'Templates', icon: 'layers-outline', route: '/templates', who: 'Planners' },
  ];
  curApp = computed(() => this.apps.find((a) => a.key === this.app()) || this.apps[0]);

  verb(e: ActivityEvent) { return EVENT_VERB[e.type] || 'updated'; }
  abs(n: number) { return Math.abs(n); }
  iconFor(e: ActivityEvent) {
    const map: Record<string, string> = {
      slipped: 'alert-circle-outline', recovered: 'checkmark', done: 'checkmark', updated: 'create-outline',
      missed: 'flag-outline', created: 'add', deleted: 'close', rebaselined: 'calendar-outline',
    };
    return map[e.type] || 'create-outline';
  }
  tint(e: ActivityEvent, l: number, c: number) {
    const hue = e.type === 'recovered' || e.type === 'done' ? 152 : e.type === 'slipped' || e.type === 'missed' ? 27 : 256;
    return `oklch(${l} ${c} ${hue})`;
  }
  ago(ts: number) {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    return Math.floor(s / 86400) + 'd ago';
  }
  onOpenNotif() { setTimeout(() => this.store.markSeen(), 600); }
}
