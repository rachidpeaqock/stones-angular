/* ============================================================
   Shared client store — the "system of record".
   Signal-based override layer over the seed data, persisted to
   localStorage, broadcast live across features/tabs.

   Mocks the v4 backend contract: a Field publish (≈ MQTT) persists
   here and open Dashboards are notified live (≈ WebSocket fan-out)
   via BroadcastChannel + the window 'storage' event.
   ============================================================ */
import { Injectable, computed, signal } from '@angular/core';
import {
  Milestone, ActivityEvent, LogEntry, EventType, MilestoneStatus,
} from './models';
import {
  SEED_MILESTONES, THRESHOLDS, AS_OF, bizDays, ragOf, dependentsOf,
} from './data';

interface Override {
  scheduled?: string;
  real?: string;
  status?: MilestoneStatus;
  log?: LogEntry[];
  rebaselines?: { date: string; from: string; to: string; reason: string; note: string; by?: string }[];
  name?: string;
  owner?: string;
  area?: string;
}

interface StoreState {
  overrides: Record<string, Override>;
  created: Milestone[];
  deleted: string[];
  events: ActivityEvent[];
  rev: number;
}

const KEY = 'mc.store.v1';
const SESSION = Math.random().toString(36).slice(2, 9);

function blank(): StoreState {
  return { overrides: {}, created: [], deleted: [], events: [], rev: 0 };
}

@Injectable({ providedIn: 'root' })
export class StoreService {
  private state = signal<StoreState>(this.load());
  private chan: BroadcastChannel | null = null;

  /** all effective milestones (seed + created − deleted, with overrides applied) */
  readonly milestones = computed<Milestone[]>(() => {
    const s = this.state();
    const seed = SEED_MILESTONES.map((m) => this.applyOverride(m, s));
    const created = s.created.map((m) => this.applyOverride(m, s));
    return [...seed, ...created].filter((m) => !s.deleted.includes(m.id));
  });

  readonly byId = computed<Record<string, Milestone>>(() =>
    Object.fromEntries(this.milestones().map((m) => [m.id, m])),
  );

  readonly events = computed<ActivityEvent[]>(() => this.state().events);
  readonly rev = computed(() => this.state().rev);

  private seenSig = signal<number>(Number(localStorage.getItem('mc.notif.seen') || 0));
  readonly unseenCount = computed(() => {
    const t = this.seenSig();
    return this.state().events.filter((e) => e.at > t).length;
  });

  /** last remote change, for toasts. null after cleared. */
  readonly pulse = signal<ActivityEvent | null>(null);

  constructor() {
    try {
      this.chan = new BroadcastChannel('milestone-command');
      this.chan.onmessage = (e) => {
        if (e.data && e.data.from !== SESSION) {
          this.state.set(this.load());
          const ev = this.state().events[0];
          if (ev) this.pulse.set(ev);
        }
      };
    } catch {
      this.chan = null;
    }
    window.addEventListener('storage', (e) => {
      if (e.key === KEY) {
        this.state.set(this.load());
        const ev = this.state().events[0];
        if (ev) this.pulse.set(ev);
      }
    });
  }

  clearPulse() { this.pulse.set(null); }

  /* ---------- persistence ---------- */
  private load(): StoreState {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      return s && s.overrides ? s : blank();
    } catch {
      return blank();
    }
  }

  private persist() {
    const next = { ...this.state(), rev: this.state().rev + 1 };
    this.state.set(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    if (this.chan) this.chan.postMessage({ rev: next.rev, from: SESSION });
  }

  private applyOverride(base: Milestone, s: StoreState): Milestone {
    const ov = s.overrides[base.id];
    if (!ov) return { ...base, log: [...base.log] };
    const scheduled = ov.scheduled || base.scheduled;
    const real = ov.real || base.real;
    const status = ov.status || base.status;
    const name = ov.name || base.name;
    const owner = ov.owner ?? base.owner;
    const area = ov.area ?? base.area;
    const variance = bizDays(scheduled, real);
    return {
      ...base, name, owner, area, scheduled, real, status, variance,
      rag: ragOf(variance, status, THRESHOLDS),
      log: [...base.log, ...(ov.log || [])],
      rebaselines: ov.rebaselines || [],
      edited: true,
    };
  }

  get(id: string): Milestone | undefined {
    return this.milestones().find((m) => m.id === id);
  }

  private pushEvent(s: StoreState, ev: Omit<ActivityEvent, 'id' | 'at'>) {
    s.events = [
      { ...ev, at: Date.now(), id: Math.random().toString(36).slice(2, 9) },
      ...s.events,
    ].slice(0, 50);
  }

  /* ---------- mutations ---------- */
  commitReal(
    id: string,
    opts: { real: string; status?: MilestoneStatus; reason: LogEntry['reason']; note: string; by?: string; app?: 'pm' | 'field' },
  ) {
    const cur = this.get(id);
    if (!cur) return;
    const base = SEED_MILESTONES.find((m) => m.id === id) || this.state().created.find((c) => c.id === id)!;
    const s = structuredClone(this.state());
    const ov: Override = s.overrides[id] || { log: [] };
    const prevReal = cur.real;
    const changed = opts.real !== prevReal;
    if (changed) {
      ov.log = [
        ...(ov.log || []),
        { date: AS_OF, from: prevReal, to: opts.real, reason: opts.reason, note: opts.note, days: bizDays(prevReal, opts.real), by: opts.by || 'You', app: opts.app || 'pm' },
      ];
    }
    ov.real = opts.real;
    ov.status = opts.status || (bizDays(base.scheduled, opts.real) > THRESHOLDS.amber ? 'atrisk' : 'pending');
    s.overrides[id] = ov;
    const newVar = bizDays(base.scheduled, opts.real);
    const delta = bizDays(prevReal, opts.real);
    const type: EventType = ov.status === 'done' ? 'done' : delta > 0 ? 'slipped' : delta < 0 ? 'recovered' : 'updated';
    this.pushEvent(s, { type, nodeId: id, name: cur.name, area: cur.area, by: opts.by || 'You', app: opts.app || 'pm', reason: opts.reason, note: opts.note, days: delta, variance: newVar });
    this.state.set(s);
    this.persist();
  }

  rebaseline(id: string, opts: { scheduled: string; reason: string; note: string; by?: string }) {
    const cur = this.get(id);
    if (!cur) return;
    const s = structuredClone(this.state());
    const ov: Override = s.overrides[id] || { log: [] };
    const prev = cur.scheduled;
    ov.scheduled = opts.scheduled;
    ov.rebaselines = [...(ov.rebaselines || []), { date: AS_OF, from: prev, to: opts.scheduled, reason: opts.reason, note: opts.note, by: opts.by || 'You' }];
    s.overrides[id] = ov;
    this.pushEvent(s, { type: 'rebaselined', nodeId: id, name: cur.name, area: cur.area, by: opts.by || 'You', from: prev, to: opts.scheduled, reason: undefined, note: opts.note });
    this.state.set(s);
    this.persist();
  }

  createMilestone(node: Partial<Milestone> & { phase: string; wp: string }): string {
    const id = 'c-' + Math.random().toString(36).slice(2, 8);
    const scheduled = node.scheduled || AS_OF;
    const m: Milestone = {
      id, name: node.name || 'New milestone', phase: node.phase, wp: node.wp,
      area: node.area || '', owner: node.owner || '', scheduled, real: scheduled,
      status: 'pending', critical: false, variance: 0, rag: 'green', depends: node.depends || [], log: [],
    };
    const s = structuredClone(this.state());
    s.created.push(m);
    this.pushEvent(s, { type: 'created', nodeId: id, name: m.name, area: m.area, by: 'You' });
    this.state.set(s);
    this.persist();
    return id;
  }

  editMilestone(id: string, patch: Partial<Pick<Milestone, 'name' | 'owner' | 'area'>>) {
    const s = structuredClone(this.state());
    const created = s.created.find((c) => c.id === id);
    if (created) Object.assign(created, patch);
    else s.overrides[id] = { ...(s.overrides[id] || { log: [] }), ...patch };
    this.state.set(s);
    this.persist();
  }

  deleteMilestone(id: string) {
    const cur = this.get(id);
    const s = structuredClone(this.state());
    if (s.created.find((c) => c.id === id)) s.created = s.created.filter((c) => c.id !== id);
    else if (!s.deleted.includes(id)) s.deleted.push(id);
    if (cur) this.pushEvent(s, { type: 'deleted', nodeId: id, name: cur.name, area: cur.area, by: 'You' });
    this.state.set(s);
    this.persist();
  }

  reset() {
    this.state.set(blank());
    localStorage.setItem(KEY, JSON.stringify(this.state()));
    if (this.chan) this.chan.postMessage({ rev: 0, from: SESSION });
  }

  markSeen() {
    const now = Date.now();
    localStorage.setItem('mc.notif.seen', String(now));
    this.seenSig.set(now);
  }

  /* ---------- dependency / delay-impact helpers ---------- */
  dependents(id: string): string[] {
    return dependentsOf(id, this.milestones());
  }

  downstream(id: string): Milestone[] {
    const list = this.milestones();
    const map = Object.fromEntries(list.map((m) => [m.id, m]));
    const seen = new Set<string>();
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop()!;
      list.filter((m) => m.depends.includes(cur)).forEach((d) => {
        if (!seen.has(d.id)) { seen.add(d.id); stack.push(d.id); }
      });
    }
    return [...seen].map((i) => map[i]).filter((m) => m && m.status !== 'done');
  }

  impact(id: string): { count: number; days: number; items: Milestone[] } {
    const src = this.get(id);
    const dn = this.downstream(id);
    return { count: dn.length, days: Math.max(0, src?.variance || 0), items: dn };
  }
}
