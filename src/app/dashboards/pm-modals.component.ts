/* ============================================================
   PM modals — create/edit milestone, re-baseline, delete confirm
   ============================================================ */
import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { Milestone } from '../core/models';
import { StoreService } from '../core/store.service';
import { bizDays, fmtDate, fmtShort, AS_OF } from '../core/data';
import { VarianceComponent } from '../core/ui/ui.components';

const OWNERS = ['L. Moreau', 'R. Okafor', 'S. Haddad', 'M. Castellano', 'D. Park', 'A. Virtanen', 'P. Almeida'];

/* ---- create / edit ---- */
@Component({
  selector: 'mc-milestone-form',
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon],
  template: `
    <div class="scrim" (click)="close.emit()"></div>
    <div class="sheet narrow card" role="dialog" aria-modal="true">
      <div class="head">
        <div class="hic"><ion-icon [name]="editing ? 'create-outline' : 'add'"></ion-icon></div>
        <div class="htxt">
          <div class="eyebrow">{{ editing ? 'Edit milestone' : 'New milestone' }}</div>
          <h3>{{ editing ? milestone!.name : (phase ? phase + ' · ' + wp : 'Add to hierarchy') }}</h3>
        </div>
      </div>
      <div class="body">
        <div class="field">
          <label class="label">Milestone name <span class="req">*</span></label>
          <input class="input" [(ngModel)]="name" placeholder="e.g. Cable tray installation complete" />
        </div>
        <div class="dgrid">
          <div class="field">
            <label class="label">Owner</label>
            <select class="select" [(ngModel)]="owner">
              <option value="">Unassigned</option>
              @for (o of owners; track o) { <option [value]="o">{{ o }}</option> }
            </select>
          </div>
          <div class="field">
            <label class="label">Area</label>
            <input class="input" [(ngModel)]="area" placeholder="Area / work package" />
          </div>
        </div>
        <div class="field">
          <label class="label">Scheduled date @if (editing) { <span class="opt">· re-baseline to change</span> }</label>
          <input type="date" class="input mono" [(ngModel)]="scheduled" [disabled]="editing" style="width: 180px" />
        </div>
      </div>
      <div class="foot end">
        <button class="btn" (click)="close.emit()">Cancel</button>
        <button class="btn primary" [disabled]="!name.trim()" (click)="save()">{{ editing ? 'Save changes' : 'Add milestone' }}</button>
      </div>
    </div>
  `,
  styleUrls: ['./modal.shared.scss'],
})
export class MilestoneFormComponent {
  private store = inject(StoreService);
  @Input() milestone: Milestone | null = null;
  @Input() phase = '';
  @Input() wp = '';
  @Output() close = new EventEmitter<void>();
  @Output() created = new EventEmitter<string>();

  owners = OWNERS;
  name = ''; owner = ''; area = ''; scheduled = AS_OF;
  get editing() { return !!this.milestone; }

  ngOnInit() {
    if (this.milestone) {
      this.name = this.milestone.name; this.owner = this.milestone.owner;
      this.area = this.milestone.area; this.scheduled = this.milestone.scheduled;
    } else { this.area = this.wp; }
  }

  save() {
    if (this.editing) {
      this.store.editMilestone(this.milestone!.id, { name: this.name.trim(), owner: this.owner, area: this.area });
    } else {
      const id = this.store.createMilestone({ name: this.name.trim(), owner: this.owner, area: this.area, scheduled: this.scheduled, phase: this.phase, wp: this.wp });
      this.created.emit(id);
    }
    this.close.emit();
  }
}

/* ---- re-baseline ---- */
@Component({
  selector: 'mc-rebaseline-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon, VarianceComponent],
  template: `
    <div class="scrim" (click)="close.emit()"></div>
    <div class="sheet card" role="dialog" aria-modal="true">
      <div class="head">
        <div class="hic warn"><ion-icon name="flag-outline"></ion-icon></div>
        <div class="htxt">
          <div class="eyebrow" style="color: var(--amber-text)">Re-baseline scheduled date</div>
          <h3>{{ m.name }}</h3>
        </div>
        <button class="x" (click)="close.emit()"><ion-icon name="close"></ion-icon></button>
      </div>
      <div class="body">
        <div class="impact" style="color: var(--amber-text); background: var(--amber-bg); border-color: var(--amber-border)">
          <ion-icon name="alert-circle-outline"></ion-icon>
          <span>The Scheduled date is the fixed reference. Moving it is a deliberate, audited re-baseline — the old baseline is preserved in the record.</span>
        </div>
        <div class="dgrid">
          <div class="field">
            <label class="label">Current baseline</label>
            <div class="num" style="font-size: 15px; font-weight: 600; padding: 8px 0">{{ fmt(m.scheduled) }}</div>
          </div>
          <div class="field">
            <label class="label">New baseline</label>
            <input type="date" class="input mono" [(ngModel)]="scheduled" />
          </div>
        </div>
        @if (scheduled !== m.scheduled) {
          <div class="row" style="justify-content: space-between; background: var(--surface-2); border-radius: 10px; padding: 10px 14px">
            <span style="color: var(--ink-2); font-size: 13px">Baseline shifts <b class="num">{{ shift() > 0 ? '+' : '' }}{{ shift() }} d</b> · variance becomes</span>
            <mc-variance [value]="newVar()" [size]="15"></mc-variance>
          </div>
        }
        <div class="field">
          <label class="label">Reason for re-baseline <span class="req">*</span></label>
          <input class="input" [(ngModel)]="reason" placeholder="e.g. Approved change order CO-114 / scope addition" />
        </div>
        <div class="field">
          <label class="label">Justification note <span class="req">*</span></label>
          <textarea [(ngModel)]="note" rows="2" placeholder="Document the authority and rationale for the record…"></textarea>
        </div>
      </div>
      <div class="foot">
        <span class="foot-note"><ion-icon name="time-outline"></ion-icon> Logged as a re-baseline event</span>
        <div class="foot-btns">
          <button class="btn" (click)="close.emit()">Cancel</button>
          <button class="btn primary" [disabled]="!valid()" (click)="save()">Re-baseline</button>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./modal.shared.scss'],
})
export class RebaselineModalComponent {
  private store = inject(StoreService);
  @Input({ required: true }) m!: Milestone;
  @Output() close = new EventEmitter<void>();

  scheduled = ''; reason = ''; note = '';
  ngOnInit() { this.scheduled = this.m.scheduled; }

  shift() { return bizDays(this.m.scheduled, this.scheduled || this.m.scheduled); }
  newVar() { return bizDays(this.scheduled || this.m.scheduled, this.m.real); }
  valid() { return this.scheduled !== this.m.scheduled && this.reason.trim().length > 0 && this.note.trim().length > 0; }
  fmt(s: string) { return fmtDate(s); }

  save() {
    this.store.rebaseline(this.m.id, { scheduled: this.scheduled, reason: this.reason.trim(), note: this.note.trim(), by: 'You' });
    this.close.emit();
  }
}

/* ---- delete confirm ---- */
@Component({
  selector: 'mc-delete-confirm',
  standalone: true,
  imports: [CommonModule, IonIcon],
  template: `
    <div class="scrim" (click)="close.emit()"></div>
    <div class="sheet slim card" role="dialog" aria-modal="true">
      <div class="center">
        <div class="cic"><ion-icon name="close"></ion-icon></div>
        <h3>Delete this milestone?</h3>
        <p><b>{{ m.name }}</b> and its delay log will be removed from the project. This is recorded in the audit trail.</p>
      </div>
      <div class="foot end">
        <button class="btn" (click)="close.emit()">Cancel</button>
        <button class="btn danger" (click)="confirm()">Delete milestone</button>
      </div>
    </div>
  `,
  styleUrls: ['./modal.shared.scss'],
})
export class DeleteConfirmComponent {
  private store = inject(StoreService);
  @Input({ required: true }) m!: Milestone;
  @Output() close = new EventEmitter<void>();
  @Output() deleted = new EventEmitter<void>();
  confirm() { this.store.deleteMilestone(this.m.id); this.deleted.emit(); this.close.emit(); }
}
