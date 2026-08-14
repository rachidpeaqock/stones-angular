import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { StoreService } from '../core/store.service';
import { Milestone, Rag } from '../core/models';
import { PROJECT, PHASE_ORDER, THRESHOLDS, fmtShort, fmtDate, parseD } from '../core/data';
import { StatusChipComponent, RagBeadComponent, VarianceComponent, ReasonBadgeComponent } from '../core/ui/ui.components';
import { ReasonModalComponent } from './reason-modal.component';
import { MilestoneFormComponent, RebaselineModalComponent, DeleteConfirmComponent } from './pm-modals.component';

const RAG_SOLID: Record<Rag, string> = { green: 'var(--green)', amber: 'var(--amber)', red: 'var(--red)' };
const RAG_TEXT: Record<Rag, string> = { green: 'var(--green-text)', amber: 'var(--amber-text)', red: 'var(--red-text)' };
const RAG_BG: Record<Rag, string> = { green: 'var(--green-bg)', amber: 'var(--amber-bg)', red: 'var(--red-bg)' };

interface Group { name: string; done: number; total: number; worst: number; rag: Rag; }

@Component({
  selector: 'mc-pm',
  standalone: true,
  imports: [
    CommonModule, FormsModule, IonIcon,
    StatusChipComponent, RagBeadComponent, VarianceComponent, ReasonBadgeComponent,
    ReasonModalComponent, MilestoneFormComponent, RebaselineModalComponent, DeleteConfirmComponent,
  ],
  template: `
    <div class="pm">
      <!-- toolbar -->
      <div class="toolbar">
        <div>
          <h2>Milestone hierarchy</h2>
          <div class="tsub">{{ project.name }} · {{ proj().done }}/{{ proj().total }} done</div>
        </div>
        <div class="spacer"></div>
        <div class="search">
          <ion-icon name="search-outline"></ion-icon>
          <input class="input" [(ngModel)]="query" placeholder="Find milestone…" />
        </div>
        <div class="rag-counts">
          <span><mc-rag-bead level="green"></mc-rag-bead>{{ ragCount('green') }}</span>
          <span><mc-rag-bead level="amber"></mc-rag-bead>{{ ragCount('amber') }}</span>
          <span><mc-rag-bead level="red"></mc-rag-bead>{{ ragCount('red') }}</span>
        </div>
        <button class="btn primary sm" (click)="newMilestone()"><ion-icon name="add"></ion-icon>New milestone</button>
      </div>

      <div class="split">
        <!-- table -->
        <div class="table scrollarea">
          <div class="colhead">
            @for (h of headers; track h; let i = $index) { <span class="eyebrow" [style.paddingLeft.px]="i === 0 ? 23 : 0">{{ h }}</span> }
          </div>

          <!-- project row -->
          <div class="grow d0" (click)="toggle('__project')">
            <div class="gname">
              <ion-icon [name]="isOpen('__project') ? 'chevron-down' : 'chevron-forward'"></ion-icon>
              <span class="pn">{{ project.name }}</span>
              <span class="count num">{{ proj().done }}/{{ proj().total }}</span>
            </div>
            <div></div><div></div>
            <div>@if (proj().worst > 0) { <mc-variance [value]="proj().worst" [size]="13"></mc-variance> }</div>
            <div><mc-rag-bead [level]="proj().rag" [showLabel]="true"></mc-rag-bead></div>
            <div></div>
          </div>

          @if (isOpen('__project')) {
            @for (p of tree(); track p.phase) {
              <div class="grow d1" (click)="toggle('p:' + p.phase)">
                <div class="gname" style="padding-left: 20px">
                  <ion-icon [name]="isOpen('p:' + p.phase) ? 'chevron-down' : 'chevron-forward'"></ion-icon>
                  <span class="phn">{{ p.phase }}</span>
                  <span class="count num">{{ p.roll.done }}/{{ p.roll.total }}</span>
                </div>
                <div></div><div></div>
                <div>@if (p.roll.worst > 0) { <mc-variance [value]="p.roll.worst" [size]="13"></mc-variance> }</div>
                <div><mc-rag-bead [level]="p.roll.rag" [showLabel]="true"></mc-rag-bead></div>
                <div></div>
              </div>

              @if (isOpen('p:' + p.phase)) {
                @for (w of p.wps; track w.wp) {
                  <div class="grow d2" (click)="toggle('w:' + p.phase + '|' + w.wp)">
                    <div class="gname" style="padding-left: 40px">
                      <ion-icon [name]="isOpen('w:' + p.phase + '|' + w.wp) ? 'chevron-down' : 'chevron-forward'"></ion-icon>
                      <span class="wpn">{{ w.wp }}</span>
                      <span class="count num">{{ w.roll.done }}/{{ w.roll.total }}</span>
                    </div>
                    <div></div><div></div>
                    <div>@if (w.roll.worst > 0) { <mc-variance [value]="w.roll.worst" [size]="13"></mc-variance> }</div>
                    <div><mc-rag-bead [level]="w.roll.rag" [showLabel]="true"></mc-rag-bead></div>
                    <div></div>
                  </div>

                  @if (isOpen('w:' + p.phase + '|' + w.wp)) {
                    @for (m of w.ms; track m.id) {
                      <div class="mrow" [class.sel]="selected() === m.id" [class.red]="m.rag === 'red'"
                        [style.borderLeftColor]="selected() === m.id ? 'var(--primary)' : solid(m.rag)" (click)="select(m.id)">
                        <div class="mname">
                          <span class="nm">{{ m.name }}</span>
                          @if (m.critical) { <span class="cp" title="Critical path">CP</span> }
                        </div>
                        <div class="num sched">{{ short(m.scheduled) }}</div>
                        <button class="realcell" (click)="edit(m, false, $event)">
                          <span class="num rd" [style.color]="m.status === 'done' ? 'var(--ink)' : text(m.rag)">{{ short(m.real) }}</span>
                          @if (m.status !== 'done') { <ion-icon name="create-outline" class="pencil"></ion-icon> }
                        </button>
                        <div><mc-variance [value]="m.variance" [size]="13"></mc-variance></div>
                        <div><mc-status-chip [status]="m.status"></mc-status-chip></div>
                        <div class="owner">
                          <span class="av">{{ initials(m.owner) }}</span>
                          <span class="on">{{ m.owner || 'Unassigned' }}</span>
                        </div>
                      </div>
                    }
                    <div class="addrow">
                      <button class="btn ghost sm" (click)="addTo(p.phase, w.wp)"><ion-icon name="add"></ion-icon>Add milestone</button>
                    </div>
                  }
                }
              }
            }
          }
          <div style="height: 40px"></div>
        </div>

        <!-- detail drawer -->
        @if (current(); as m) {
          <aside class="drawer scrollarea">
            <div class="dhead">
              <div>
                <div class="drag"><mc-rag-bead [level]="m.rag"></mc-rag-bead><span class="eyebrow">{{ m.phase }}</span></div>
                <h3>{{ m.name }}</h3>
                <div class="dsub">{{ m.area }} · {{ m.owner || 'Unassigned' }}</div>
              </div>
              <div class="dactions">
                <button class="ib" title="Edit" (click)="editMeta(m)"><ion-icon name="create-outline"></ion-icon></button>
                <button class="ib" title="Delete" (click)="del.set(m)"><ion-icon name="close"></ion-icon></button>
                <button class="ib" (click)="selected.set(null)"><ion-icon name="chevron-forward"></ion-icon></button>
              </div>
            </div>

            <div class="dbody">
              <div class="ddates">
                <div class="dc"><div class="eyebrow">Scheduled</div><div class="num v">{{ fmt(m.scheduled) }}</div></div>
                <div class="dc"><div class="eyebrow">Real</div><div class="num v" [style.color]="text(m.rag)">{{ fmt(m.real) }}</div></div>
              </div>
              <div class="dvar" [style.background]="bg(m.rag)">
                <span>Variance</span><span class="num vbig" [style.color]="text(m.rag)">{{ vfmt(m.variance) }}</span>
              </div>

              @if (m.status !== 'done') {
                <div class="dbtns">
                  <button class="btn primary grow1" (click)="edit(m, false)"><ion-icon name="calendar-outline"></ion-icon>Update real date</button>
                  <button class="btn" (click)="edit(m, true)"><ion-icon name="checkmark"></ion-icon>Mark done</button>
                  <button class="btn" (click)="rebase.set(m)"><ion-icon name="flag-outline"></ion-icon>Re-baseline</button>
                </div>
              } @else {
                <div class="donebox"><ion-icon name="checkmark"></ion-icon>Completed — real date locked</div>
              }

              <!-- dependencies -->
              <div class="sect">
                <div class="sh"><ion-icon name="link-outline"></ion-icon><h4>Dependencies</h4></div>
                <div class="deplists">
                  <div>
                    <div class="deplbl"><span class="eyebrow">Depends on</span><span class="deph">predecessors</span></div>
                    @if (preds(m).length === 0) { <p class="dempty">No predecessors — this can start anytime.</p> }
                    @for (d of preds(m); track d.id) {
                      <div class="depitem"><mc-rag-bead [level]="d.rag"></mc-rag-bead><span class="depn">{{ d.name }}</span><span class="fs">FS</span><mc-variance [value]="d.variance" [size]="12"></mc-variance></div>
                    }
                  </div>
                  <div>
                    <div class="deplbl"><span class="eyebrow">Feeds into</span><span class="deph">successors</span></div>
                    @if (succs(m).length === 0) { <p class="dempty">Nothing depends on this milestone.</p> }
                    @for (d of succs(m); track d.id) {
                      <div class="depitem"><mc-rag-bead [level]="d.rag"></mc-rag-bead><span class="depn">{{ d.name }}</span><span class="fs">FS</span><mc-variance [value]="d.variance" [size]="12"></mc-variance></div>
                    }
                  </div>
                </div>
              </div>

              <!-- what-if -->
              <div class="sect">
                <div class="sh"><ion-icon name="arrow-down"></ion-icon><h4>Delay impact — what-if</h4></div>
                @if (store.impact(m.id).count === 0) {
                  <p class="dempty">No downstream milestones depend on this one.</p>
                } @else {
                  <p class="whatif">The plan stays put. A slip here threatens <b class="crit">{{ store.impact(m.id).count }} downstream milestone{{ store.impact(m.id).count > 1 ? 's' : '' }}</b>:</p>
                  <div class="implist">
                    @for (d of store.impact(m.id).items.slice(0, 6); track d.id) {
                      <div class="depitem"><span class="depn">{{ d.name }}</span><span class="impr"><mc-rag-bead [level]="d.rag"></mc-rag-bead><mc-variance [value]="d.variance" [size]="12"></mc-variance></span></div>
                    }
                  </div>
                }
              </div>

              <!-- rebaseline history -->
              @if (m.rebaselines && m.rebaselines.length) {
                <div class="sect">
                  <div class="sh"><ion-icon name="flag-outline" style="color: var(--amber-text)"></ion-icon><h4>Re-baseline history</h4></div>
                  @for (rb of reversed(m.rebaselines); track rb.date) {
                    <div class="rbitem"><div class="num">{{ short(rb.from) }} → {{ short(rb.to) }}</div><div class="rbmeta">{{ rb.reason }} · {{ short(rb.date) }} · {{ rb.by }}</div></div>
                  }
                </div>
              }

              <!-- audit trail -->
              <div class="sect">
                <div class="sh"><ion-icon name="time-outline"></ion-icon><h4>Delay log &amp; audit trail</h4></div>
                @if (m.log.length === 0) {
                  <p class="dempty">No changes — real date still equals scheduled.</p>
                } @else {
                  @for (l of reversed(m.log); track $index; let i = $index) {
                    <div class="tl">
                      <div class="tl-rail"><span class="tl-dot" [style.background]="l.days > 0 ? 'var(--red)' : 'var(--green)'"></span>@if (i < m.log.length - 1) { <span class="tl-line"></span> }</div>
                      <div class="tl-body">
                        <div class="tl-top"><span class="num">{{ short(l.from) }} → {{ short(l.to) }}</span><mc-variance [value]="l.days" [size]="12"></mc-variance></div>
                        <div class="tl-meta">@if (l.reason) { <mc-reason-badge [reason]="l.reason" [small]="true"></mc-reason-badge> }<span class="tl-when">{{ short(l.date) }}{{ l.by ? ' · ' + l.by : '' }}{{ l.app === 'field' ? ' · Field' : '' }}</span></div>
                        @if (l.note) { <p class="tl-note">{{ l.note }}</p> }
                      </div>
                    </div>
                  }
                }
              </div>
            </div>
          </aside>
        }
      </div>
    </div>

    <!-- modals -->
    @if (modal(); as md) {
      <mc-reason-modal [m]="md.m" [markDone]="md.markDone" (close)="modal.set(null)"></mc-reason-modal>
    }
    @if (form(); as f) {
      <mc-milestone-form [milestone]="f.milestone" [phase]="f.phase" [wp]="f.wp" (close)="form.set(null)" (created)="selected.set($event)"></mc-milestone-form>
    }
    @if (rebase(); as r) { <mc-rebaseline-modal [m]="r" (close)="rebase.set(null)"></mc-rebaseline-modal> }
    @if (del(); as d) { <mc-delete-confirm [m]="d" (close)="del.set(null)" (deleted)="onDeleted(d.id)"></mc-delete-confirm> }
  `,
  styleUrls: ['./pm.component.scss'],
})
export class PmComponent {
  store = inject(StoreService);
  project = PROJECT;
  headers = ['Milestone', 'Scheduled', 'Real date', 'Variance', 'Status', 'Owner'];

  query = '';
  expanded = signal<Set<string>>(new Set());
  selected = signal<string | null>(null);
  modal = signal<{ m: Milestone; markDone: boolean } | null>(null);
  form = signal<{ milestone: Milestone | null; phase: string; wp: string } | null>(null);
  rebase = signal<Milestone | null>(null);
  del = signal<Milestone | null>(null);

  private all = computed(() => this.store.milestones());
  current = computed(() => this.selected() ? this.store.byId()[this.selected()!] : null);

  phaseOrder = computed(() => {
    const extra = [...new Set(this.all().map((m) => m.phase))].filter((p) => !PHASE_ORDER.includes(p));
    return [...PHASE_ORDER, ...extra];
  });

  tree = computed(() => {
    const q = this.query.toLowerCase();
    return this.phaseOrder().map((phase) => {
      const pms = this.all().filter((m) => m.phase === phase && (!q || m.name.toLowerCase().includes(q)));
      const wpNames = [...new Set(pms.map((m) => m.wp))];
      const wps = wpNames.map((wp) => { const ms = pms.filter((m) => m.wp === wp); return { wp, ms, roll: this.rollup(ms) }; });
      return { phase, pms, wps, roll: this.rollup(pms) };
    }).filter((p) => p.pms.length);
  });

  proj = computed(() => this.rollup(this.all()));

  constructor() {
    const s = new Set<string>(['__project']);
    this.phaseOrder().forEach((p) => s.add('p:' + p));
    this.all().forEach((m) => s.add('w:' + m.phase + '|' + m.wp));
    this.expanded.set(s);
  }

  private rollup(list: Milestone[]): Group {
    const done = list.filter((x) => x.status === 'done').length;
    const worst = Math.max(0, ...list.map((x) => x.variance));
    const rag: Rag = list.some((x) => x.rag === 'red') ? 'red' : list.some((x) => x.rag === 'amber') ? 'amber' : 'green';
    return { name: '', done, total: list.length, worst, rag };
  }

  ragCount(r: Rag) { return this.all().filter((m) => m.rag === r).length; }
  isOpen(k: string) { return this.expanded().has(k); }
  toggle(k: string) { const n = new Set(this.expanded()); n.has(k) ? n.delete(k) : n.add(k); this.expanded.set(n); }
  select(id: string) { this.selected.set(id); }

  edit(m: Milestone, markDone: boolean, ev?: Event) { ev?.stopPropagation(); this.modal.set({ m, markDone }); }
  editMeta(m: Milestone) { this.form.set({ milestone: m, phase: m.phase, wp: m.wp }); }
  newMilestone() { const last = this.all()[this.all().length - 1]; this.form.set({ milestone: null, phase: last?.phase || this.phaseOrder()[0], wp: last?.wp || '' }); }
  addTo(phase: string, wp: string) { this.form.set({ milestone: null, phase, wp }); }
  onDeleted(id: string) { if (this.selected() === id) this.selected.set(null); }

  preds(m: Milestone) { const b = this.store.byId(); return (m.depends || []).map((id) => b[id]).filter(Boolean); }
  succs(m: Milestone) { const b = this.store.byId(); return this.store.dependents(m.id).map((id) => b[id]).filter(Boolean); }
  reversed<T>(a: T[]) { return [...a].reverse(); }

  solid(r: Rag) { return RAG_SOLID[r]; }
  text(r: Rag) { return RAG_TEXT[r]; }
  bg(r: Rag) { return RAG_BG[r]; }
  short(s: string) { return fmtShort(s); }
  fmt(s: string) { return fmtDate(s); }
  vfmt(v: number) { const a = Math.abs(v); return v === 0 ? '0 d' : (v > 0 ? '+' : '\u2212') + a + ' d'; }
  initials(o: string) { return o ? o.split(' ').map((s) => s[0]).join('').slice(0, 2) : '—'; }
}
