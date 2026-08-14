/* ============================================================
   Reason-capture modal — the heart of the model.
   Live variance feedback + required reason on every Real-date change.
   ============================================================ */
import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { Milestone, ReasonKey } from '../core/models';
import { StoreService } from '../core/store.service';
import {
  REASONS, THRESHOLDS, AS_OF, bizDays, ragOf, fmtDate, fmtShort, fmtVar, addDays,
} from '../core/data';

@Component({
  selector: 'mc-reason-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon],
  template: `
    <div class="scrim" (click)="close.emit()"></div>
    <div class="sheet card" role="dialog" aria-modal="true">
      <!-- header -->
      <div class="head">
        <div class="hic"><ion-icon [name]="markDone ? 'checkmark' : 'calendar-outline'"></ion-icon></div>
        <div class="htxt">
          <div class="eyebrow">{{ markDone ? 'Mark milestone done' : 'Update real date' }}</div>
          <h3>{{ m.name }}</h3>
          <div class="hsub">{{ m.area }} · {{ m.owner || 'Unassigned' }}</div>
        </div>
        <button class="x" (click)="close.emit()"><ion-icon name="close"></ion-icon></button>
      </div>

      <!-- body -->
      <div class="body scrollarea">
        <div class="dgrid">
          <div class="dcard">
            <div class="eyebrow">Scheduled · fixed</div>
            <div class="num dval">{{ fmt(m.scheduled) }}</div>
          </div>
          <div class="dcard">
            <div class="eyebrow">Current real</div>
            <div class="num dval">{{ fmt(m.real) }}</div>
          </div>
        </div>

        <div class="field">
          <label class="label">{{ markDone ? 'Actual completion date' : 'New real date' }}</label>
          <div class="row">
            <input type="date" class="input mono" [ngModel]="date()" (ngModelChange)="date.set($event)" />
            <div class="chips">
              @for (c of chips(); track c[0]) {
                <button class="chip-btn" [class.on]="date() === c[1]" (click)="date.set(c[1])">{{ c[0] }}</button>
              }
            </div>
          </div>
        </div>

        <!-- LIVE variance -->
        <div class="varbox" [style.background]="ragBg()" [style.borderColor]="ragSolid() + '40'">
          <div>
            <div class="eyebrow" [style.color]="ragText()">{{ markDone ? 'Final variance' : 'New variance' }}</div>
            <div class="varsub">
              @if (delta() === 0) { No change from current }
              @else {
                was <span class="num">{{ vfmt(oldVar) }}</span> ·
                <span class="num" [style.fontWeight]="600" [style.color]="delta() > 0 ? 'var(--red-text)' : 'var(--ahead)'">
                  {{ delta() > 0 ? 'slipped ' : 'recovered ' }}{{ absDelta() }} d
                </span>
              }
            </div>
          </div>
          <div class="varnum">
            <span class="num big" [style.color]="ragText()">{{ vfmt(newVar()) }}</span>
            <div class="varword" [style.color]="ragText()">
              {{ newVar() > 0 ? 'working days late' : newVar() < 0 ? 'working days ahead' : 'on plan' }}
            </div>
          </div>
        </div>

        @if (reasonNeeded() && delta() > 0 && impactCount() > 0) {
          <div class="impact">
            <ion-icon name="arrow-down" style="color: var(--red-text)"></ion-icon>
            <span>Plan holds — but this threatens <b>{{ impactCount() }} downstream milestone{{ impactCount() > 1 ? 's' : '' }}</b>.</span>
          </div>
        }

        <!-- reason grid -->
        @if (reasonNeeded()) {
          <div class="field">
            <label class="label">Reason for the change <span class="req">*</span></label>
            <div class="rgrid">
              @for (r of reasons; track r.key) {
                <button class="rbtn" [class.on]="reason() === r.key"
                  [style.borderColor]="reason() === r.key ? 'oklch(0.6 0.13 ' + r.hue + ')' : 'var(--border-2)'"
                  [style.background]="reason() === r.key ? 'oklch(0.96 0.04 ' + r.hue + ')' : 'var(--surface)'"
                  [style.color]="reason() === r.key ? 'oklch(0.4 0.1 ' + r.hue + ')' : 'var(--ink-2)'"
                  (click)="reason.set(r.key)">
                  <span class="rdot" [style.background]="'oklch(0.6 0.14 ' + r.hue + ')'"></span>{{ r.label }}
                </button>
              }
            </div>
          </div>

          @if (reason()) {
            <div class="field">
              <label class="label">Note @if (reason() === 'other') { <span class="req">(required)</span> } @else { <span class="opt">(optional)</span> }</label>
              <textarea [ngModel]="note()" (ngModelChange)="note.set($event)" rows="2" placeholder="Add context for the audit trail…"></textarea>
            </div>
          }
        } @else {
          <div class="hint">{{ markDone ? 'Completing on the current expected date — no reason needed.' : 'Pick a new date to record a change.' }}</div>
        }
      </div>

      <!-- footer -->
      <div class="foot">
        <span class="foot-note"><ion-icon name="time-outline"></ion-icon> Logged immutably to the audit trail</span>
        <div class="foot-btns">
          <button class="btn" (click)="close.emit()">Cancel</button>
          <button class="btn primary" [disabled]="!valid()" (click)="confirm()">{{ markDone ? 'Confirm done' : 'Save change' }}</button>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./modal.shared.scss'],
})
export class ReasonModalComponent {
  private store = inject(StoreService);
  @Input({ required: true }) m!: Milestone;
  @Input() markDone = false;
  @Output() close = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  reasons = REASONS;
  date = signal<string>('');
  reason = signal<ReasonKey | null>(null);
  note = signal<string>('');

  ngOnInit() { this.date.set(this.markDone ? AS_OF : this.m.real); }
  get oldVar() { return this.m.variance; }

  newVar = computed(() => bizDays(this.m.scheduled, this.date() || this.m.real));
  delta = computed(() => bizDays(this.m.real, this.date() || this.m.real));
  absDelta = computed(() => Math.abs(this.delta()));
  reasonNeeded = computed(() => (this.date() || this.m.real) !== this.m.real);
  private rag = computed(() => ragOf(this.newVar(), this.markDone ? 'done' : 'pending', THRESHOLDS));
  ragSolid = computed(() => ({ green: 'var(--green)', amber: 'var(--amber)', red: 'var(--red)' }[this.rag()]));
  ragText = computed(() => ({ green: 'var(--green-text)', amber: 'var(--amber-text)', red: 'var(--red-text)' }[this.rag()]));
  ragBg = computed(() => ({ green: 'var(--green-bg)', amber: 'var(--amber-bg)', red: 'var(--red-bg)' }[this.rag()]));
  impactCount = computed(() => this.store.impact(this.m.id).count);
  valid = computed(() => !this.reasonNeeded() || (!!this.reason() && (this.reason() !== 'other' || this.note().trim().length > 0)));

  chips() {
    return [
      ['On scheduled', this.m.scheduled],
      ['+1 wk', addDays(this.m.real, 7)],
      ['+2 wk', addDays(this.m.real, 14)],
      ['+1 mo', addDays(this.m.real, 30)],
    ] as [string, string][];
  }

  fmt(s: string) { return fmtDate(s); }
  short(s: string) { return fmtShort(s); }
  vfmt(v: number) { return fmtVar(v); }

  confirm() {
    const status = this.markDone ? 'done' : (bizDays(this.m.scheduled, this.date()) > THRESHOLDS.amber ? 'atrisk' : 'pending');
    this.store.commitReal(this.m.id, { real: this.date(), status, reason: this.reason() || 'other', note: this.note(), by: 'You', app: 'pm' });
    this.saved.emit();
    this.close.emit();
  }
}
