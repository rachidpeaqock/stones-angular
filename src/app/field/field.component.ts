import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonIcon, IonModal,
} from '@ionic/angular/standalone';
import { StoreService } from '../core/store.service';
import { Milestone, Rag, ReasonKey } from '../core/models';
import {
  REASONS, THRESHOLDS, AS_OF, bizDays, ragOf, fmtDate, fmtShort, fmtVar, addDays, parseD,
} from '../core/data';
import { TopBarComponent } from '../shell/top-bar.component';
import { StatusChipComponent, VarianceComponent } from '../core/ui/ui.components';

const ME = 'M. Castellano';
const MS_DAY = 86400000;
const RAG_SOLID: Record<Rag, string> = { green: 'var(--green)', amber: 'var(--amber)', red: 'var(--red)' };
const RAG_TEXT: Record<Rag, string> = { green: 'var(--green-text)', amber: 'var(--amber-text)', red: 'var(--red-text)' };
const RAG_BG: Record<Rag, string> = { green: 'var(--green-bg)', amber: 'var(--amber-bg)', red: 'var(--red-bg)' };

@Component({
  selector: 'mc-field',
  standalone: true,
  imports: [
    CommonModule, FormsModule, IonContent, IonIcon, IonModal,
    TopBarComponent, StatusChipComponent, VarianceComponent,
  ],
  template: `
    <mc-top-bar app="field" sub="Field"></mc-top-bar>

    <ion-content class="stage">
      <div class="phone">
        <!-- header -->
        <div class="fhead">
          <div class="fh-top">
            <div><div class="eyebrow">My milestones</div><div class="fh-title">This week</div></div>
            <div class="ava">MC</div>
          </div>
          <div class="fh-tags">
            <span class="tag"><ion-icon name="grid-outline"></ion-icon>Mechanical Erection</span>
            <span class="synced"><span class="sd"></span>All synced</span>
          </div>
        </div>

        <!-- tabs -->
        <div class="tabs">
          @for (t of tabDefs; track t.key) {
            <button class="tab" [class.on]="tab() === t.key" (click)="tab.set(t.key)">
              {{ t.label }}<span class="tcount num">{{ t.key === 'week' ? thisWeek().length : nextWeek().length }}</span>
            </button>
          }
        </div>

        <!-- list -->
        <ion-content class="list scrollarea">
          <div class="list-pad">
            @if (overdue().length && tab() === 'week') {
              <div class="overdue">
                <div class="od-head"><ion-icon name="alert-circle-outline"></ion-icon><span>{{ overdue().length }} overdue — needs action</span></div>
                @for (m of overdue(); track m.id) {
                  <button class="mcard" [style.borderLeftColor]="solid(m.rag)" (click)="open(m.id)">
                    <div class="mc-top"><span class="mc-name">{{ m.name }}</span>@if (m.edited) { <span class="upd">● UPDATED</span> }</div>
                    <div class="mc-area"><ion-icon name="grid-outline"></ion-icon>{{ m.area }}</div>
                    <div class="mc-bot"><mc-status-chip [status]="m.status"></mc-status-chip><div class="mc-right"><span class="due">Due <b class="num">{{ short(m.real) }}</b></span><mc-variance [value]="m.variance" [size]="14"></mc-variance></div></div>
                  </button>
                }
              </div>
            }
            @for (m of list(); track m.id) {
              <button class="mcard" [style.borderLeftColor]="solid(m.rag)" (click)="open(m.id)">
                <div class="mc-top"><span class="mc-name">{{ m.name }}</span>@if (m.edited) { <span class="upd">● UPDATED</span> }</div>
                <div class="mc-area"><ion-icon name="grid-outline"></ion-icon>{{ m.area }}</div>
                <div class="mc-bot"><mc-status-chip [status]="m.status"></mc-status-chip><div class="mc-right"><span class="due">Due <b class="num">{{ short(m.real) }}</b></span><mc-variance [value]="m.variance" [size]="14"></mc-variance></div></div>
              </button>
            }
            @if (list().length === 0) { <div class="empty">Nothing scheduled for {{ tab() === 'week' ? 'this' : 'next' }} week.</div> }
          </div>
        </ion-content>
      </div>
    </ion-content>

    <!-- update sheet -->
    <ion-modal [isOpen]="!!sheetId()" (didDismiss)="sheetId.set(null)" [initialBreakpoint]="0.9" [breakpoints]="[0, 0.9, 1]">
      <ng-template>
        @if (sheetM(); as m) {
          <div class="sheet scrollarea">
            <div class="s-head">
              @if (flow() !== 'choose' && flow() !== 'success') {
                <button class="s-back" (click)="flow.set('choose')"><ion-icon name="chevron-forward" style="transform: rotate(180deg)"></ion-icon></button>
              }
              <div class="s-htxt"><div class="s-name">{{ m.name }}</div><div class="s-area">{{ m.area }}</div></div>
              <button class="s-x" (click)="sheetId.set(null)"><ion-icon name="close"></ion-icon></button>
            </div>

            <div class="s-body">
              @if (flow() === 'choose') {
                <div class="s-dates">
                  <div class="sd-card"><div class="eyebrow">Scheduled</div><div class="num sd-v">{{ short(m.scheduled) }}</div></div>
                  <div class="sd-card"><div class="eyebrow">Expected (real)</div><div class="num sd-v" [style.color]="text(m.rag)">{{ short(m.real) }}</div></div>
                </div>
                <div class="s-curvar"><span>Current variance</span><mc-variance [value]="m.variance" [size]="16" [showText]="true"></mc-variance></div>
                <div class="s-div"></div>
                <button class="bigact" (click)="start('done', m)">
                  <span class="ba-ic done"><ion-icon name="checkmark"></ion-icon></span>
                  <span class="ba-txt"><div class="ba-t">Mark as Done</div><div class="ba-s">Record the actual completion date</div></span>
                  <ion-icon name="chevron-forward" class="ba-arr"></ion-icon>
                </button>
                <button class="bigact" (click)="start('expected', m)">
                  <span class="ba-ic"><ion-icon name="calendar-outline"></ion-icon></span>
                  <span class="ba-txt"><div class="ba-t">Update expected date</div><div class="ba-s">Forecast moved — log the new date</div></span>
                  <ion-icon name="chevron-forward" class="ba-arr"></ion-icon>
                </button>
              }

              @if (flow() === 'done' || flow() === 'expected') {
                <div class="field">
                  <div class="label">{{ flow() === 'done' ? 'Actual completion date' : 'New expected date' }}</div>
                  <div class="stepper">
                    <button class="step" (click)="date.set(addD(date(), -1))">−</button>
                    <div class="step-mid"><div class="num step-date">{{ fmt(date()) }}</div><div class="step-off">{{ offLabel(date()) }}</div></div>
                    <button class="step" (click)="date.set(addD(date(), 1))">+</button>
                  </div>
                  <div class="qchips">
                    @for (c of quickChips(m); track c[0]) {
                      <button class="qchip" [class.on]="date() === c[1]" (click)="date.set(c[1])">{{ c[0] }}</button>
                    }
                  </div>
                </div>

                <div class="varbanner" [style.background]="bgFor(m)" [style.borderColor]="solidFor(m) + '33'">
                  <div><div class="eyebrow" [style.color]="textFor(m)">{{ flow() === 'done' ? 'Final variance' : 'New variance' }}</div><div class="vb-sub">vs scheduled {{ short(m.scheduled) }}</div></div>
                  <div class="vb-right"><span class="num vb-big" [style.color]="textFor(m)">{{ vfmt(liveVar(m)) }}</span><div class="vb-word" [style.color]="textFor(m)">{{ liveVar(m) > 0 ? 'late' : liveVar(m) < 0 ? 'ahead' : 'on plan' }}</div></div>
                </div>

                @if (reasonNeeded(m)) {
                  <div class="field">
                    <div class="label">Reason for the change <span class="req">*</span></div>
                    <div class="rgrid">
                      @for (r of reasons; track r.key) {
                        <button class="rbtn" [class.on]="reason() === r.key"
                          [style.borderColor]="reason() === r.key ? 'oklch(0.6 0.13 ' + r.hue + ')' : 'var(--border-2)'"
                          [style.background]="reason() === r.key ? 'oklch(0.96 0.04 ' + r.hue + ')' : 'var(--surface)'"
                          [style.color]="reason() === r.key ? 'oklch(0.4 0.1 ' + r.hue + ')' : 'var(--ink-2)'"
                          (click)="reason.set(r.key)">
                          <span class="rd" [style.background]="'oklch(0.6 0.14 ' + r.hue + ')'"></span>{{ r.label }}
                        </button>
                      }
                    </div>
                  </div>
                  @if (reason()) {
                    <div class="field"><div class="label">Note @if (reason() === 'other') { <span class="req">(required)</span> }</div>
                      <textarea [(ngModel)]="note" rows="2" placeholder="Add context for the record…"></textarea></div>
                  }
                } @else {
                  <div class="s-hint">Completing on the expected date — no reason needed.</div>
                }

                <button class="confirm" [disabled]="!valid(m)" (click)="commit(m)"><ion-icon name="checkmark"></ion-icon>{{ flow() === 'done' ? 'Confirm done' : 'Save new date' }}</button>
              }

              @if (flow() === 'success') {
                <div class="success">
                  <div class="su-ic"><ion-icon name="checkmark"></ion-icon></div>
                  <div class="su-t">Update saved</div>
                  <div class="su-s">{{ lastDone() ? 'Marked done' : 'New date logged' }} · {{ fmt(date()) }}</div>
                  <div class="su-sync"><ion-icon name="time-outline"></ion-icon>Synced to project record</div>
                  <button class="confirm" (click)="sheetId.set(null)">Done</button>
                </div>
              }
            </div>
          </div>
        }
      </ng-template>
    </ion-modal>
  `,
  styleUrls: ['./field.component.scss'],
})
export class FieldComponent {
  store = inject(StoreService);
  reasons = REASONS;
  tabDefs = [{ key: 'week' as const, label: 'This week' }, { key: 'next' as const, label: 'Next week' }];

  tab = signal<'week' | 'next'>('week');
  sheetId = signal<string | null>(null);
  flow = signal<'choose' | 'done' | 'expected' | 'success'>('choose');
  date = signal<string>(AS_OF);
  reason = signal<ReasonKey | null>(null);
  note = '';
  lastDone = signal(false);

  sheetM = computed(() => this.sheetId() ? this.store.byId()[this.sheetId()!] : null);

  private mine = computed(() => this.store.milestones().filter((m) => m.owner === ME));
  overdue = computed(() => this.mine().filter((m) => m.status !== 'done' && (m.status === 'missed' || this.dayOff(m.scheduled) < 0)));
  private openList = computed(() => this.mine().filter((m) => m.status !== 'done' && !this.overdue().includes(m)));
  thisWeek = computed(() => this.openList().filter((m) => this.dayOff(m.real) >= 0 && this.dayOff(m.real) <= 7));
  nextWeek = computed(() => this.openList().filter((m) => this.dayOff(m.real) > 7 && this.dayOff(m.real) <= 14));
  list = computed(() => this.tab() === 'week' ? this.thisWeek() : this.nextWeek());

  private dayOff(iso: string) { return Math.round((parseD(iso).getTime() - parseD(AS_OF).getTime()) / MS_DAY); }

  open(id: string) { this.sheetId.set(id); this.flow.set('choose'); this.reason.set(null); this.note = ''; }
  start(kind: 'done' | 'expected', m: Milestone) {
    this.flow.set(kind);
    this.date.set(kind === 'done' ? AS_OF : m.real);
    this.reason.set(null); this.note = '';
  }

  liveVar(m: Milestone) { return bizDays(m.scheduled, this.date()); }
  private liveRag(m: Milestone): Rag { return ragOf(this.liveVar(m), this.flow() === 'done' ? 'done' : 'pending', THRESHOLDS); }
  bgFor(m: Milestone) { return RAG_BG[this.liveRag(m)]; }
  textFor(m: Milestone) { return RAG_TEXT[this.liveRag(m)]; }
  solidFor(m: Milestone) { return RAG_SOLID[this.liveRag(m)]; }

  reasonNeeded(m: Milestone) { return this.flow() === 'done' ? this.date() !== m.real : true; }
  valid(m: Milestone) { return !this.reasonNeeded(m) || (!!this.reason() && (this.reason() !== 'other' || this.note.trim().length > 0)); }

  commit(m: Milestone) {
    const done = this.flow() === 'done';
    const status = done ? 'done' : (bizDays(m.scheduled, this.date()) > THRESHOLDS.amber ? 'atrisk' : 'pending');
    this.store.commitReal(m.id, { real: this.date(), status, reason: this.reason() || 'other', note: this.note, by: ME, app: 'field' });
    this.lastDone.set(done);
    this.flow.set('success');
  }

  quickChips(m: Milestone): [string, string][] {
    return [['Today', AS_OF], ['+3 d', addDays(AS_OF, 3)], ['+1 wk', addDays(AS_OF, 7)], ['+2 wk', addDays(AS_OF, 14)]];
  }
  offLabel(iso: string) { const o = this.dayOff(iso); return o === 0 ? 'Today' : o > 0 ? `in ${o} days` : `${-o} days ago`; }

  solid(r: Rag) { return RAG_SOLID[r]; }
  text(r: Rag) { return RAG_TEXT[r]; }
  short(s: string) { return fmtShort(s); }
  fmt(s: string) { return fmtDate(s); }
  vfmt(v: number) { return fmtVar(v); }
  addD(iso: string, n: number) { return addDays(iso, n); }
}
