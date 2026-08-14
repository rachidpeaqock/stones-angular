import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { StoreService } from '../core/store.service';
import { Milestone } from '../core/models';
import { PROJECT, AS_OF, REASONS, parseD, fmtDate } from '../core/data';
import { StatusChipComponent, VarianceComponent, ReasonBadgeComponent } from '../core/ui/ui.components';

@Component({
  selector: 'mc-exec',
  standalone: true,
  imports: [CommonModule, IonIcon, StatusChipComponent, VarianceComponent, ReasonBadgeComponent],
  template: `
    <div class="wrap">
      <!-- HERO -->
      <div class="card hero">
        <div class="hero-rag" [style.background]="ragBg()">
          <span class="eyebrow" [style.color]="ragText()">Overall project health</span>
          <div class="rag-line">
            <span class="rag-orb" [style.background]="ragColor()" [style.boxShadow]="'0 0 0 6px ' + ragBg() + ', 0 0 0 7px ' + ragColor()"></span>
            <span class="rag-word" [style.color]="ragText()">{{ ragWord() }}</span>
          </div>
          <span class="proj">{{ project.name }}</span>
        </div>
        <div class="hero-num">
          <div class="slip">
            <span class="eyebrow">Forecast slippage to handover</span>
            <div class="slip-line">
              <span class="num big" [style.color]="ragText()">+{{ overallSlip() }}</span>
              <span class="slip-unit">working days late</span>
            </div>
          </div>
          <div class="hero-dates">
            <div>
              <span class="eyebrow">Scheduled finish</span>
              <div class="num d">{{ fmt(handover().scheduled) }}</div>
            </div>
            <div>
              <span class="eyebrow" [style.color]="ragText()">Forecast finish</span>
              <div class="num d" [style.color]="ragText()" style="font-weight:700">{{ fmt(handover().real) }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- METRICS -->
      <div class="metrics">
        <div class="card metric">
          <div class="m-top"><span class="eyebrow">On track</span><ion-icon name="checkmark" style="color: var(--green-text)"></ion-icon></div>
          <div class="m-val" style="color: var(--green-text)">{{ onTrack().length }}</div>
          <div class="m-sub">Open · within tolerance</div>
        </div>
        <div class="card metric">
          <div class="m-top"><span class="eyebrow">At risk</span><ion-icon name="alert-circle-outline" style="color: var(--amber-text)"></ion-icon></div>
          <div class="m-val" style="color: var(--amber-text)">{{ atRisk().length }}</div>
          <div class="m-sub">Open · slipping past tolerance</div>
        </div>
        <div class="card metric">
          <div class="m-top"><span class="eyebrow">Missed</span><ion-icon name="flag-outline" style="color: var(--red-text)"></ion-icon></div>
          <div class="m-val" style="color: var(--red-text)">{{ missed().length }}</div>
          <div class="m-sub">Past scheduled, not done</div>
        </div>
        <div class="card metric">
          <div class="m-top"><span class="eyebrow">Done</span></div>
          <div class="m-val">{{ done().length }}<span class="m-unit"> / {{ total() }}</span></div>
          <div class="m-sub">{{ donePct() }}% of milestones complete</div>
        </div>
      </div>

      <!-- MAIN GRID -->
      <div class="main">
        <div class="col">
          <div class="card card-pad">
            <div class="ch">
              <div><h3>Planned vs. real completion</h3><p>Cumulative milestones achieved over time</p></div>
              <div class="legend">
                <span><i style="background: var(--ink-3)"></i>Planned</span>
                <span><i style="background: var(--primary)"></i>Real / forecast</span>
              </div>
            </div>
            <svg [attr.viewBox]="'0 0 ' + W + ' ' + Hh" class="curve">
              @for (t of ticks; track t) {
                <line [attr.x1]="padL" [attr.x2]="W - padR" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="var(--border)" />
                <text [attr.x]="padL - 7" [attr.y]="y(t) + 3.5" text-anchor="end" class="ax">{{ t * 100 }}%</text>
              }
              @for (ym of yearMarks; track ym[0]) {
                <text [attr.x]="xFor(ym[1])" [attr.y]="Hh - 8" text-anchor="middle" class="ax">{{ ym[0] }}</text>
              }
              <line [attr.x1]="todayX()" [attr.x2]="todayX()" [attr.y1]="padT" [attr.y2]="Hh - padB" stroke="var(--ink-2)" stroke-dasharray="3 3" />
              <text [attr.x]="todayX()" [attr.y]="padT - 4" text-anchor="middle" class="today">TODAY</text>
              <path [attr.d]="plannedPath()" fill="none" stroke="var(--ink-3)" stroke-width="2" stroke-linecap="round" />
              <path [attr.d]="realSolid()" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" />
              <path [attr.d]="realDash()" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="5 4" opacity="0.7" />
            </svg>
          </div>

          <div class="card card-pad">
            <div class="ch">
              <div><h3>Top exposure — at risk &amp; missed</h3><p>Ranked by variance against schedule</p></div>
              <span class="num open">{{ exposure().length }} open</span>
            </div>
            @for (m of exposure().slice(0, 7); track m.id; let i = $index) {
              <div class="exp" [class.first]="i === 0">
                <span class="rank num">{{ i + 1 }}</span>
                <div class="exp-body">
                  <div class="exp-name">{{ m.name }}</div>
                  <div class="exp-meta">
                    <span class="exp-area">{{ m.area }}</span>
                    @if (lastReason(m)) { <mc-reason-badge [reason]="lastReason(m)" [small]="true"></mc-reason-badge> }
                    @if (store.impact(m.id).count > 0) {
                      <span class="threat"><ion-icon name="arrow-down" style="color: var(--red-text)"></ion-icon> threatens {{ store.impact(m.id).count }} downstream</span>
                    }
                  </div>
                </div>
                <mc-status-chip [status]="m.status"></mc-status-chip>
                <span class="exp-var"><mc-variance [value]="m.variance" [size]="14"></mc-variance></span>
              </div>
            }
          </div>
        </div>

        <div class="col">
          <div class="card card-pad">
            <div class="ch"><div><h3>Where the days went</h3><p>Total days lost by delay reason</p></div></div>
            <div class="lost">
              <span class="num big2">{{ totalLost() }}</span>
              <span class="lost-sub">working days lost cumulatively</span>
            </div>
            @for (r of reasonRows(); track r.key) {
              <div class="rrow">
                <div class="rrow-top">
                  <span class="rrow-lbl">{{ r.label }}</span>
                  <span class="rrow-nums"><span class="num">{{ r.days }}</span><span class="num pct">{{ pct(r.days) }}%</span></span>
                </div>
                <div class="bar"><div class="fill" [style.width.%]="r.days / maxReason() * 100" [style.background]="'oklch(0.6 0.13 ' + r.hue + ')'"></div></div>
              </div>
            }
          </div>
        </div>
      </div>

      <p class="foot">Read-only sponsor view · Variance shown in working days · As of {{ fmt(asOf) }}</p>
    </div>
  `,
  styleUrls: ['./exec.component.scss'],
})
export class ExecComponent {
  store = inject(StoreService);
  project = PROJECT;
  asOf = AS_OF;

  // chart geometry
  W = 560; Hh = 240; padL = 38; padR = 14; padT = 16; padB = 28;
  ticks = [0, 0.25, 0.5, 0.75, 1];
  yearMarks: [string, string][] = [['2025', '2025-01-01'], ['2026', '2026-01-01'], ['2027', '2027-01-01']];

  private ms = computed(() => this.store.milestones());
  total = computed(() => this.ms().length);
  done = computed(() => this.ms().filter((m) => m.status === 'done'));
  missed = computed(() => this.ms().filter((m) => m.status === 'missed'));
  private open = computed(() => this.ms().filter((m) => m.status !== 'done' && m.status !== 'missed'));
  onTrack = computed(() => this.open().filter((m) => m.rag === 'green'));
  atRisk = computed(() => this.open().filter((m) => m.rag !== 'green'));
  handover = computed(() => this.store.get('m28') || this.ms()[this.ms().length - 1]);
  overallSlip = computed(() => this.handover().variance);
  private overallRag = computed(() => this.handover().rag);
  donePct = computed(() => Math.round(this.done().length / this.total() * 100));

  ragWord = computed(() => ({ green: 'On Plan', amber: 'At Risk', red: 'Critical' }[this.overallRag()]));
  ragColor = computed(() => ({ green: 'var(--green)', amber: 'var(--amber)', red: 'var(--red)' }[this.overallRag()]));
  ragText = computed(() => ({ green: 'var(--green-text)', amber: 'var(--amber-text)', red: 'var(--red-text)' }[this.overallRag()]));
  ragBg = computed(() => ({ green: 'var(--green-bg)', amber: 'var(--amber-bg)', red: 'var(--red-bg)' }[this.overallRag()]));

  exposure = computed(() => this.ms().filter((m) => m.status !== 'done' && m.variance > 0).sort((a, b) => b.variance - a.variance));

  reasonRows = computed(() => {
    const byReason: Record<string, number> = {};
    this.ms().forEach((m) => m.log.forEach((l) => { if (l.days > 0) byReason[l.reason] = (byReason[l.reason] || 0) + l.days; }));
    return REASONS.map((r) => ({ ...r, days: byReason[r.key] || 0 })).filter((r) => r.days > 0).sort((a, b) => b.days - a.days);
  });
  totalLost = computed(() => this.reasonRows().reduce((s, r) => s + r.days, 0));
  maxReason = computed(() => this.reasonRows()[0]?.days || 1);

  // curve data
  private curve = computed(() => {
    const ms = this.ms();
    const total = ms.length;
    const start = parseD(PROJECT.scheduledStart).getTime();
    const end = parseD('2027-04-15').getTime();
    const today = parseD(AS_OF).getTime();
    const step = (end - start) / 40;
    const pts: { t: number; planned: number; forecast: number; future: boolean }[] = [];
    for (let t = start; t <= end + 1; t += step) {
      pts.push({
        t,
        planned: ms.filter((m) => parseD(m.scheduled).getTime() <= t).length / total,
        forecast: ms.filter((m) => parseD(m.real).getTime() <= t).length / total,
        future: t > today,
      });
    }
    return { pts, start, end, today };
  });

  private xVal(t: number) { const c = this.curve(); return this.padL + ((t - c.start) / (c.end - c.start)) * (this.W - this.padL - this.padR); }
  y(p: number) { return this.padT + (1 - p) * (this.Hh - this.padT - this.padB); }
  xFor(d: string) { return this.xVal(parseD(d).getTime()); }
  todayX() { return this.xVal(this.curve().today); }

  plannedPath() { return this.curve().pts.map((p, i) => `${i ? 'L' : 'M'}${this.xVal(p.t).toFixed(1)} ${this.y(p.planned).toFixed(1)}`).join(' '); }
  realSolid() { const a = this.curve().pts.filter((p) => !p.future); return a.map((p, i) => `${i ? 'L' : 'M'}${this.xVal(p.t).toFixed(1)} ${this.y(p.forecast).toFixed(1)}`).join(' '); }
  realDash() {
    const pts = this.curve().pts;
    const a = pts.filter((p, i) => p.future || (pts[i - 1] && !pts[i - 1].future));
    return a.map((p, i) => `${i ? 'L' : 'M'}${this.xVal(p.t).toFixed(1)} ${this.y(p.forecast).toFixed(1)}`).join(' ');
  }

  fmt(s: string) { return fmtDate(s); }
  pct(days: number) { return Math.round(days / this.totalLost() * 100); }
  lastReason(m: Milestone) { return m.log.length ? m.log[m.log.length - 1].reason : null; }
}
