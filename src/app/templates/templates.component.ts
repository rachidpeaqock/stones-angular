import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { TopBarComponent } from '../shell/top-bar.component';

interface Trow {
  id: number;
  kind: 'phase' | 'wp' | 'ms';
  name: string;
  owner?: string;
  area?: string;
  offset?: number;   // working days from project start
  dep?: string;      // predecessor row name
}

interface Template {
  id: string;
  name: string;
  sector: string;
  phases: number;
  milestones: number;
  updated: string;
  seed?: Trow[];
}

const OWNERS = ['L. Moreau', 'R. Okafor', 'S. Haddad', 'M. Castellano', 'D. Park', 'A. Virtanen', 'P. Almeida'];

@Component({
  selector: 'mc-templates',
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, TopBarComponent],
  template: `
    <mc-top-bar app="templates" sub="Templates"></mc-top-bar>

    <ion-content class="scrollarea">
      @if (!editing()) {
        <!-- library -->
        <div class="wrap">
          <div class="lib-head">
            <div>
              <span class="eyebrow">Planners · Admins</span>
              <h1>Milestone templates</h1>
              <p class="lede">Reusable milestone hierarchies for fast project setup. Start from a template or copy a previous project — then tune dates, owners and dependencies in the tree-grid.</p>
            </div>
            <button class="btn primary" (click)="openBlank()"><ion-icon name="add"></ion-icon>New template</button>
          </div>

          <div class="grid">
            @for (t of templates(); track t.id) {
              <div class="card tcard">
                <div class="tc-ic"><ion-icon name="layers-outline"></ion-icon></div>
                <div class="eyebrow">{{ t.sector }}</div>
                <h3>{{ t.name }}</h3>
                <div class="tc-stats"><span class="num">{{ t.phases }}</span> phases · <span class="num">{{ t.milestones }}</span> milestones</div>
                <div class="tc-upd">Updated {{ t.updated }}</div>
                <div class="tc-actions">
                  <button class="btn sm" (click)="edit(t)"><ion-icon name="create-outline"></ion-icon>Edit</button>
                  <button class="btn sm primary" (click)="edit(t)"><ion-icon name="add"></ion-icon>Create project</button>
                </div>
              </div>
            }
            <!-- copy-from-previous -->
            <button class="card copycard" (click)="openBlank()">
              <div class="cc-ic"><ion-icon name="copy-outline"></ion-icon></div>
              <h3>Copy from previous project</h3>
              <p>Clone the hierarchy of a delivered project as a new template.</p>
            </button>
          </div>
        </div>
      } @else {
        <!-- editor -->
        <div class="editor">
          <div class="ed-bar">
            <button class="btn sm" (click)="editing.set(false)"><ion-icon name="chevron-forward" style="transform: rotate(180deg)"></ion-icon>Templates</button>
            <input class="ed-title" [(ngModel)]="edName" />
            <div class="spacer"></div>
            <span class="ed-count num">{{ msCount() }} milestones</span>
            <button class="btn sm"><ion-icon name="copy-outline"></ion-icon>Duplicate</button>
            <button class="btn sm primary"><ion-icon name="add"></ion-icon>Create project from template</button>
          </div>

          <div class="hint-bar"><ion-icon name="grid-outline"></ion-icon>Spreadsheet-style entry — <kbd>Tab</kbd> across fields, <kbd>Enter</kbd> adds a row. Set offsets in working days from project start; pick a predecessor to declare a finish-to-start dependency.</div>

          <div class="grid-wrap scrollarea">
            <div class="gridtable">
              <div class="ghead">
                <span></span>
                <span class="eyebrow">Name</span>
                <span class="eyebrow">Owner</span>
                <span class="eyebrow">Area</span>
                <span class="eyebrow">Start offset (wd)</span>
                <span class="eyebrow">Depends on</span>
                <span></span>
              </div>
              @for (r of rows(); track r.id; let i = $index) {
                <div class="grow" [class.kphase]="r.kind === 'phase'" [class.kwp]="r.kind === 'wp'">
                  <span class="rk">{{ r.kind === 'phase' ? 'PHASE' : r.kind === 'wp' ? 'WP' : '' }}</span>
                  <input class="cell name" [class.indent1]="r.kind === 'wp'" [class.indent2]="r.kind === 'ms'"
                    [(ngModel)]="r.name" (keydown.enter)="addAfter(i, r.kind)" placeholder="{{ r.kind === 'ms' ? 'Milestone name…' : r.kind === 'wp' ? 'Work package…' : 'Phase…' }}" />
                  @if (r.kind === 'ms') {
                    <select class="cell" [(ngModel)]="r.owner"><option value="">—</option>@for (o of owners; track o) { <option [value]="o">{{ o }}</option> }</select>
                    <input class="cell" [(ngModel)]="r.area" placeholder="Area" />
                    <input class="cell num" type="number" [(ngModel)]="r.offset" />
                    <select class="cell" [(ngModel)]="r.dep"><option value="">—</option>@for (p of predecessorOptions(i); track p) { <option [value]="p">{{ p }}</option> }</select>
                  } @else { <span></span><span></span><span></span><span></span> }
                  <button class="del" (click)="removeRow(r.id)"><ion-icon name="close"></ion-icon></button>
                </div>
              }
              <div class="addbar">
                <button class="btn ghost sm" (click)="addRow('phase')"><ion-icon name="add"></ion-icon>Phase</button>
                <button class="btn ghost sm" (click)="addRow('wp')"><ion-icon name="add"></ion-icon>Work package</button>
                <button class="btn ghost sm" (click)="addRow('ms')"><ion-icon name="add"></ion-icon>Milestone</button>
              </div>
            </div>
          </div>
        </div>
      }
    </ion-content>
  `,
  styleUrls: ['./templates.component.scss'],
})
export class TemplatesComponent {
  owners = OWNERS;
  editing = signal(false);
  edName = '';
  private seq = 100;

  templates = signal<Template[]>([
    { id: 't1', name: 'LNG Train — EPC standard', sector: 'Energy · Oil & Gas', phases: 6, milestones: 28, updated: '3 days ago' },
    { id: 't2', name: 'Combined-cycle power block', sector: 'Power Generation', phases: 5, milestones: 22, updated: '2 weeks ago' },
    { id: 't3', name: 'Offshore wind — substation', sector: 'Renewables', phases: 5, milestones: 19, updated: '1 month ago' },
    { id: 't4', name: 'Refinery turnaround', sector: 'Downstream', phases: 4, milestones: 16, updated: '6 weeks ago' },
  ]);

  rows = signal<Trow[]>(this.starter());

  private starter(): Trow[] {
    return [
      { id: 1, kind: 'phase', name: 'Engineering & Design' },
      { id: 2, kind: 'wp', name: 'Process Design' },
      { id: 3, kind: 'ms', name: 'P&ID issued for construction', owner: 'L. Moreau', area: 'Area 100 · Process', offset: 70, dep: '' },
      { id: 4, kind: 'ms', name: 'HAZOP close-out', owner: 'L. Moreau', area: 'Area 100 · Process', offset: 110, dep: 'P&ID issued for construction' },
      { id: 5, kind: 'phase', name: 'Procurement & Long-Lead' },
      { id: 6, kind: 'wp', name: 'Major Equipment' },
      { id: 7, kind: 'ms', name: 'MCHE — PO placed', owner: 'S. Haddad', area: 'Area 300 · Cold Box', offset: 130, dep: '' },
      { id: 8, kind: 'ms', name: 'MCHE delivered to site', owner: 'S. Haddad', area: 'Area 300 · Cold Box', offset: 330, dep: 'MCHE — PO placed' },
    ];
  }

  msCount = computed(() => this.rows().filter((r) => r.kind === 'ms').length);

  openBlank() { this.edName = 'Untitled template'; this.rows.set([{ id: this.seq++, kind: 'phase', name: 'Phase 1' }]); this.editing.set(true); }
  edit(t: Template) { this.edName = t.name; this.rows.set(this.starter()); this.editing.set(true); }

  predecessorOptions(index: number) {
    return this.rows().slice(0, index).filter((r) => r.kind === 'ms').map((r) => r.name).filter(Boolean);
  }

  addRow(kind: Trow['kind']) { this.rows.update((rs) => [...rs, { id: this.seq++, kind, name: '', offset: 0, dep: '' }]); }
  addAfter(index: number, kind: Trow['kind']) {
    this.rows.update((rs) => {
      const copy = [...rs];
      copy.splice(index + 1, 0, { id: this.seq++, kind: kind === 'phase' ? 'wp' : kind, name: '', offset: 0, dep: '' });
      return copy;
    });
  }
  removeRow(id: number) { this.rows.update((rs) => rs.filter((r) => r.id !== id)); }
}
