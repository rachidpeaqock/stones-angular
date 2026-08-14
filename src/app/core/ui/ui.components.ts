/* ============================================================
   Shared standalone presentational components.
   Ported from the original component library.
   ============================================================ */
import { Component, Input, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MilestoneStatus, Rag, ReasonKey } from '../models';
import { REASONS, fmtVar, varClass } from '../data';

/* ---------- status chip ---------- */
const STATUS_META: Record<MilestoneStatus, { cls: string; label: string }> = {
  pending: { cls: 'pending', label: 'Pending' },
  atrisk: { cls: 'atrisk', label: 'At risk' },
  done: { cls: 'done', label: 'Done' },
  missed: { cls: 'missed', label: 'Missed' },
};

@Component({
  selector: 'mc-status-chip',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="chip chip--{{ meta().cls }}">
      <span class="dot"></span>{{ meta().label }}
    </span>
  `,
  styles: [`
    .chip {
      display: inline-flex; align-items: center; gap: 6px;
      height: 22px; padding: 0 9px; border-radius: var(--r-pill);
      font-size: 11.5px; font-weight: 600; letter-spacing: 0.01em;
      white-space: nowrap; border: 1px solid transparent;
    }
    .dot { width: 7px; height: 7px; border-radius: 50%; flex: none; }
    .chip--pending { background: var(--neutral-bg); color: var(--neutral-text); border-color: var(--neutral-border); }
    .chip--pending .dot { background: var(--neutral); }
    .chip--atrisk { background: var(--amber-bg); color: var(--amber-text); border-color: var(--amber-border); }
    .chip--atrisk .dot { background: var(--amber); }
    .chip--done { background: var(--green-bg); color: var(--green-text); border-color: var(--green-border); }
    .chip--done .dot { background: var(--green); }
    .chip--missed { background: var(--red-bg); color: var(--red-text); border-color: var(--red-border); }
    .chip--missed .dot { background: var(--red); }
  `],
})
export class StatusChipComponent {
  status = input<MilestoneStatus>('pending');
  meta = computed(() => STATUS_META[this.status()]);
}

/* ---------- RAG bead ---------- */
const RAG_LABEL: Record<Rag, string> = { green: 'On plan', amber: 'Slipping', red: 'Critical' };

@Component({
  selector: 'mc-rag-bead',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="rag rag--{{ level() }}" [title]="labelText()">
      <span class="bead"></span>
      @if (showLabel()) { <span class="lbl">{{ labelText() }}</span> }
    </span>
  `,
  styles: [`
    .rag { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; }
    .bead { width: 10px; height: 10px; border-radius: 50%; flex: none; box-shadow: 0 0 0 3px var(--halo, transparent); }
    .lbl { font-size: 12px; }
    .rag--green .bead { background: var(--green); --halo: var(--green-bg); }
    .rag--amber .bead { background: var(--amber); --halo: var(--amber-bg); }
    .rag--red .bead { background: var(--red); --halo: var(--red-bg); }
  `],
})
export class RagBeadComponent {
  level = input<Rag>('green');
  showLabel = input<boolean>(false);
  labelText = computed(() => RAG_LABEL[this.level()]);
}

/* ---------- variance ---------- */
@Component({
  selector: 'mc-variance',
  standalone: true,
  imports: [CommonModule],
  template: `<span class="var var--{{ cls() }}" [style.fontSize.px]="size()">{{ text() }}{{ suffix() }}</span>`,
  styles: [`
    .var { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
    .var--late { color: var(--late); }
    .var--ahead { color: var(--ahead); }
    .var--onplan { color: var(--onplan); }
  `],
})
export class VarianceComponent {
  value = input<number>(0);
  size = input<number>(13.5);
  showText = input<boolean>(false);
  cls = computed(() => varClass(this.value()));
  text = computed(() => fmtVar(this.value()));
  suffix = computed(() => {
    if (!this.showText()) return '';
    const v = this.value();
    return v > 0 ? ' late' : v < 0 ? ' ahead' : '';
  });
}

/* ---------- reason badge ---------- */
@Component({
  selector: 'mc-reason-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (reasonMeta(); as r) {
      <span class="rb" [class.rb--sm]="small()"
        [style.color]="'oklch(0.45 0.10 ' + r.hue + ')'"
        [style.background]="'oklch(0.96 0.03 ' + r.hue + ')'"
        [style.borderColor]="'oklch(0.88 0.06 ' + r.hue + ')'">
        <span class="rb-dot" [style.background]="'oklch(0.6 0.14 ' + r.hue + ')'"></span>{{ r.label }}
      </span>
    }
  `,
  styles: [`
    .rb {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 12px; font-weight: 600; border: 1px solid transparent;
      border-radius: var(--r-pill); padding: 2px 10px; white-space: nowrap;
    }
    .rb--sm { font-size: 11px; padding: 1px 8px; }
    .rb-dot { width: 6px; height: 6px; border-radius: 50%; }
  `],
})
export class ReasonBadgeComponent {
  reason = input<ReasonKey | null>(null);
  small = input<boolean>(false);
  reasonMeta = computed(() => REASONS.find((r) => r.key === this.reason()) || null);
}
