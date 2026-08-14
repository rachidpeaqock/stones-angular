import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonSegment, IonSegmentButton, IonLabel, IonIcon } from '@ionic/angular/standalone';
import { StoreService } from '../core/store.service';
import { AS_OF, fmtDate } from '../core/data';
import { TopBarComponent } from '../shell/top-bar.component';
import { ExecComponent } from './exec.component';
import { PmComponent } from './pm.component';

@Component({
  selector: 'mc-dashboards',
  standalone: true,
  imports: [
    CommonModule, IonContent, IonSegment, IonSegmentButton, IonLabel, IonIcon,
    TopBarComponent, ExecComponent, PmComponent,
  ],
  template: `
    <mc-top-bar app="dashboards" sub="Dashboards">
      <ion-segment class="viewseg" [value]="view()" (ionChange)="setView($any($event.detail.value))">
        <ion-segment-button value="exec">
          <ion-icon name="speedometer-outline"></ion-icon><ion-label>Executive</ion-label>
        </ion-segment-button>
        <ion-segment-button value="pm">
          <ion-icon name="grid-outline"></ion-icon><ion-label>Project manager</ion-label>
        </ion-segment-button>
      </ion-segment>
      <div class="asof"><ion-icon name="calendar-outline"></ion-icon>As of {{ asOf }}</div>
      <div class="ava">PS</div>
    </mc-top-bar>

    @if (view() === 'exec') {
      <ion-content class="scrollarea"><mc-exec></mc-exec></ion-content>
    } @else {
      <mc-pm></mc-pm>
    }
  `,
  styles: [`
    :host { display: block; min-height: 100vh; }
    .viewseg { width: auto; max-width: 320px; --background: var(--surface-3); }
    .asof { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink-3); }
    .ava { width: 30px; height: 30px; border-radius: 50%; background: var(--primary-weak-2); color: var(--primary);
      display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; }
    ion-content { --background: var(--bg); height: calc(100vh - 56px); }
  `],
})
export class DashboardsComponent {
  store = inject(StoreService);
  asOf = fmtDate(AS_OF);
  view = signal<'exec' | 'pm'>((localStorage.getItem('mc.dash.view') as 'exec' | 'pm') || 'exec');
  setView(v: 'exec' | 'pm') { if (v) { this.view.set(v); localStorage.setItem('mc.dash.view', v); } }
}
