import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { StoreService } from '../core/store.service';
import { PROJECT, fmtDate } from '../core/data';

@Component({
  selector: 'mc-launcher',
  standalone: true,
  imports: [CommonModule, RouterLink, IonContent, IonIcon],
  template: `
    <ion-content class="scrollarea">
      <header class="lhead">
        <a routerLink="/" class="brand">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2l10 10-10 10L2 12 12 2z" fill="var(--primary)" opacity="0.16" />
            <path d="M12 6.5l5.5 5.5L12 17.5 6.5 12 12 6.5z" fill="var(--primary)" />
          </svg>
          <b>Milestone Command</b>
        </a>
      </header>

      <div class="wrap">
        <span class="eyebrow">System of record · Milestone tracking</span>
        <h1>One source of truth for every milestone on mega industrial projects.</h1>
        <p class="lede">
          Every milestone carries a <b>Scheduled</b> date and a <b>Real</b> date. Their difference —
          variance, in working days — drives status, RAG health and accountability across three connected apps.
        </p>

        <div class="card proj">
          <div class="proj-info">
            <div class="eyebrow">Live project</div>
            <div class="proj-name">{{ project.name }}</div>
            <div class="proj-sub">{{ project.client }} · {{ project.location }}</div>
          </div>
          <div class="vline"></div>
          <div class="proj-health">
            <span class="hb"></span><b class="crit">Critical</b>
            <span class="dot-sep">|</span>
            <span>Forecast slippage <b class="num crit">+{{ handoverVar }} working days</b></span>
            <span class="dot-sep">|</span>
            <span>Handover <span class="num">{{ schedFinish }}</span> → <span class="num crit">{{ realFinish }}</span></span>
          </div>
        </div>

        <div class="grid">
          @for (a of cards; track a.key) {
            <a class="card applink" [routerLink]="a.route">
              <div class="ic"><ion-icon [name]="a.icon"></ion-icon></div>
              <div class="eyebrow who">{{ a.who }}</div>
              <h3>{{ a.label }}</h3>
              <p>{{ a.desc }}</p>
              <span class="go">Open app <ion-icon name="arrow-forward"></ion-icon></span>
            </a>
          }
        </div>

        <div class="note">
          <ion-icon name="link-outline"></ion-icon>
          <span>Micro-frontend architecture — Angular standalone feature apps over one shared design system and a
          live source of truth. Field updates publish in real time to the dashboards (open Field and Dashboards in two tabs).</span>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: var(--bg); }
    .lhead { display: flex; align-items: center; height: 56px; padding: 0 28px; border-bottom: 1px solid var(--border); background: var(--surface); }
    .brand { display: flex; align-items: center; gap: 9px; text-decoration: none; color: var(--ink); }
    .brand b { font-size: 14.5px; letter-spacing: -0.01em; }
    .wrap { max-width: 1080px; margin: 0 auto; padding: 56px 28px 64px; }
    h1 { font-size: 40px; letter-spacing: -0.025em; margin: 12px 0 14px; max-width: 760px; line-height: 1.08; }
    .lede { font-size: 16px; color: var(--ink-2); max-width: 640px; margin: 0; line-height: 1.5; }
    .proj { margin-top: 28px; padding: 16px 22px; display: flex; align-items: center; gap: 22px; flex-wrap: wrap; }
    .proj-info { min-width: 180px; }
    .proj-name { font-weight: 700; font-size: 15px; margin-top: 3px; }
    .proj-sub { font-size: 12.5px; color: var(--ink-3); }
    .vline { width: 1px; height: 40px; background: var(--border); }
    .proj-health { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 13.5px; color: var(--ink-2); }
    .hb { width: 12px; height: 12px; border-radius: 50%; background: var(--red); box-shadow: 0 0 0 4px var(--red-bg); }
    .crit { color: var(--red-text); }
    .dot-sep { color: var(--border-2); }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-top: 28px; }
    .applink { padding: 22px; display: flex; flex-direction: column; min-height: 240px; text-decoration: none; color: inherit;
      transition: transform .14s, box-shadow .14s, border-color .14s; }
    .applink:hover { transform: translateY(-3px); box-shadow: var(--sh-2); border-color: var(--border-2); }
    .ic { width: 42px; height: 42px; border-radius: 10px; background: var(--primary-weak); color: var(--primary);
      display: flex; align-items: center; justify-content: center; margin-bottom: 16px; font-size: 22px; }
    .who { margin-bottom: 4px; }
    .applink h3 { font-size: 19px; margin-bottom: 8px; }
    .applink p { font-size: 13.5px; color: var(--ink-2); margin: 0; flex: 1; line-height: 1.5; }
    .go { display: inline-flex; align-items: center; gap: 8px; margin-top: 16px; font-size: 13px; font-weight: 600;
      color: var(--ink); border: 1px solid var(--border-2); border-radius: var(--r); padding: 6px 12px; align-self: flex-start; }
    .applink:hover .go { background: var(--primary); color: #fff; border-color: var(--primary); }
    .note { display: flex; align-items: center; gap: 10px; margin-top: 36px; color: var(--ink-3); font-size: 12.5px; }
  `],
})
export class LauncherComponent {
  store = inject(StoreService);
  project = PROJECT;

  private handover = this.store.get('m28')!;
  handoverVar = this.handover.variance;
  schedFinish = fmtDate(this.handover.scheduled);
  realFinish = fmtDate(this.handover.real);

  cards = [
    { key: 'dashboards', icon: 'speedometer-outline', label: 'Dashboards', route: '/dashboards', who: 'Executives · Project managers',
      desc: 'Read project health in 30 seconds, then drill into the milestone hierarchy, edit forecasts and run delay-impact what-ifs.' },
    { key: 'field', icon: 'phone-portrait-outline', label: 'Field', route: '/field', who: 'Site teams · Mobile',
      desc: 'A one-job app for site crews: see this week’s milestones and submit execution updates from the field — big tap targets, sunlight-ready, one tap to publish.' },
    { key: 'templates', icon: 'layers-outline', label: 'Templates', route: '/templates', who: 'Planners · Admins',
      desc: 'Build reusable milestone hierarchies in a spreadsheet-fast tree-grid, set dependencies, and spin up new projects from a template or a prior job.' },
  ];
}
