/* ============================================================
   Domain helpers (working-day variance, formatting, RAG) +
   seed project data. Ported from the original data.js.
   Scenario: Meridian LNG — Train 3 Expansion.
   ============================================================ */
import {
  Milestone, MilestoneStatus, Rag, Reason, Thresholds, Project, LogEntry,
} from './models';

export const AS_OF = '2026-06-06';

export const PROJECT: Project = {
  name: 'Meridian LNG — Train 3 Expansion',
  code: 'MRD-T3',
  client: 'Meridian Energy Holdings',
  contractor: 'Northcape EPC',
  location: 'Pointe-Sable Terminal',
  scheduledStart: '2024-06-03',
  scheduledFinish: '2027-02-19',
};

export const THRESHOLDS: Thresholds = { amber: 3, red: 10 };

export const REASONS: Reason[] = [
  { key: 'weather',  label: 'Weather',       hue: 210 },
  { key: 'design',   label: 'Design change',  hue: 280 },
  { key: 'supplier', label: 'Supplier',       hue: 25  },
  { key: 'permit',   label: 'Permitting',     hue: 150 },
  { key: 'labour',   label: 'Labour',         hue: 50  },
  { key: 'client',   label: 'Client change',  hue: 330 },
  { key: 'other',    label: 'Other',          hue: 258 },
];

export const REASON_LABEL: Record<string, string> =
  Object.fromEntries(REASONS.map((r) => [r.key, r.label]));

export const PHASE_ORDER = [
  'Engineering & Design',
  'Procurement & Long-Lead',
  'Civil & Foundations',
  'Mechanical Erection',
  'Pre-Commissioning & Commissioning',
  'Startup & Handover',
];

/* ---------- date / working-day helpers ---------- */
const MS_DAY = 86400000;
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function parseD(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
export function iso(d: Date): string { return d.toISOString().slice(0, 10); }
export function addDays(s: string, n: number): string {
  return iso(new Date(parseD(s).getTime() + n * MS_DAY));
}

/** signed working days from a -> b (Mon–Fri). + = b later than a. */
export function bizDays(a: string, b: string): number {
  let from = parseD(a), to = parseD(b);
  let sign = 1;
  if (to < from) { const t = from; from = to; to = t; sign = -1; }
  let count = 0;
  let cur = new Date(from.getTime() + MS_DAY);
  while (cur <= to) {
    const wd = cur.getUTCDay();
    if (wd !== 0 && wd !== 6) count++;
    cur = new Date(cur.getTime() + MS_DAY);
  }
  return sign * count;
}

export function fmtDate(s: string): string {
  if (!s) return '—';
  const d = parseD(s);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function fmtShort(s: string): string {
  if (!s) return '—';
  const d = parseD(s);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]}`;
}
export function fmtVar(v: number): string {
  if (v === 0) return '0 d';
  return (v > 0 ? '+' : '\u2212') + Math.abs(v) + ' d';
}
export function varClass(v: number): 'late' | 'ahead' | 'onplan' {
  return v > 0 ? 'late' : v < 0 ? 'ahead' : 'onplan';
}

export function ragOf(variance: number, status: MilestoneStatus, t: Thresholds = THRESHOLDS): Rag {
  if (status === 'missed') return 'red';
  if (variance > t.red) return 'red';
  if (variance > t.amber) return 'amber';
  return 'green';
}

/** ids of milestones that declare `id` as a predecessor */
export function dependentsOf(id: string, list: Milestone[]): string[] {
  return list.filter((m) => m.depends.includes(id)).map((m) => m.id);
}

/* ---------- seed milestones ----------
   Tuple: [id, name, phase, wp, area, owner, scheduled, real, status, critical, log[]] */
type Row = [string, string, string, string, string, string, string, string, MilestoneStatus, boolean, [string, string, string, string, string][]];

const M: Row[] = [
  ['m01','P&ID issued for construction','Engineering & Design','Process Design','Area 100 · Process','L. Moreau','2024-09-13','2024-09-13','done',false,[]],
  ['m02','HAZOP close-out','Engineering & Design','Process Design','Area 100 · Process','L. Moreau','2024-11-08','2024-11-22','done',false,[['2024-11-15','2024-11-08','2024-11-22','design','Two recommendations required relief-valve resizing.']]],
  ['m03','Foundation design package issued','Engineering & Design','Structural','Area 200 · Civil','R. Okafor','2024-10-25','2024-10-25','done',false,[]],
  ['m04','Main cryogenic heat exchanger — PO placed','Procurement & Long-Lead','Major Equipment','Area 300 · Cold Box','S. Haddad','2024-12-06','2024-12-06','done',true,[]],
  ['m05','MCHE delivered to site','Procurement & Long-Lead','Major Equipment','Area 300 · Cold Box','S. Haddad','2025-09-19','2025-11-14','done',true,[['2025-08-01','2025-09-19','2025-10-17','supplier','Vendor weld-repair on tube bundle.'],['2025-10-20','2025-10-17','2025-11-14','supplier','Heavy-lift vessel berth congestion at load port.']]],
  ['m06','Compressor train — PO placed','Procurement & Long-Lead','Major Equipment','Area 400 · Compression','S. Haddad','2025-01-17','2025-01-17','done',true,[]],
  ['m07','Compressor train delivered to site','Procurement & Long-Lead','Major Equipment','Area 400 · Compression','S. Haddad','2025-10-31','2025-12-12','done',true,[['2025-11-03','2025-10-31','2025-12-12','supplier','Driver-gearbox FAT failure; re-test required.']]],
  ['m08','Cryogenic piping — fabrication start','Procurement & Long-Lead','Bulk Materials','Area 300 · Cold Box','T. Nilsson','2025-03-14','2025-03-28','done',false,[['2025-03-18','2025-03-14','2025-03-28','supplier','Cryo-grade pipe mill certs rejected on first lot.']]],
  ['m09','Site mobilization complete','Civil & Foundations','Site Prep','Sitewide','R. Okafor','2024-12-20','2024-12-20','done',false,[]],
  ['m10','Bulk earthworks complete','Civil & Foundations','Site Prep','Sitewide','R. Okafor','2025-03-07','2025-04-04','done',false,[['2025-03-10','2025-03-07','2025-04-04','weather','Three weeks lost to monsoon flooding of cut zones.']]],
  ['m11','Compressor foundation — final pour','Civil & Foundations','Foundations','Area 400 · Compression','R. Okafor','2025-05-23','2025-06-20','done',true,[['2025-05-26','2025-05-23','2025-06-20','weather','Repeated rain delays to mass-concrete pour windows.']]],
  ['m12','Pipe rack foundations complete','Civil & Foundations','Foundations','Area 500 · Pipe Rack','R. Okafor','2025-07-18','2025-08-01','done',false,[['2025-07-21','2025-07-18','2025-08-01','weather','Standing water in excavations after storms.']]],
  ['m13','MCHE set on foundation','Mechanical Erection','Equipment Setting','Area 300 · Cold Box','M. Castellano','2025-12-05','2026-01-16','done',true,[['2025-12-08','2025-12-05','2026-01-16','supplier','Knock-on from late MCHE delivery.']]],
  ['m14','Compressor train set','Mechanical Erection','Equipment Setting','Area 400 · Compression','M. Castellano','2026-01-09','2026-02-20','done',true,[['2026-01-12','2026-01-09','2026-02-20','supplier','Knock-on from late compressor delivery.']]],
  ['m15','Pipe rack steel erection complete','Mechanical Erection','Piping & Structural','Area 500 · Pipe Rack','M. Castellano','2026-03-13','2026-03-27','done',false,[['2026-03-16','2026-03-13','2026-03-27','labour','Certified welder shortage on night shift.']]],
  ['m16','Cryogenic piping erection — 50%','Mechanical Erection','Piping & Structural','Area 300 · Cold Box','M. Castellano','2026-04-24','2026-05-15','done',true,[['2026-04-27','2026-04-24','2026-05-15','labour','Welder shortage; cryo qualifications limited crew.']]],
  ['m17','Cryogenic piping erection complete','Mechanical Erection','Piping & Structural','Area 300 · Cold Box','M. Castellano','2026-06-19','2026-07-24','pending',true,[['2026-05-20','2026-06-19','2026-07-10','labour','Carrying 50%-stage slip forward.'],['2026-06-02','2026-07-10','2026-07-24','labour','Cryo welder mobilization delayed two weeks.']]],
  ['m18','Fireproofing application complete','Mechanical Erection','Piping & Structural','Area 500 · Pipe Rack','M. Castellano','2026-05-29','2026-06-26','missed',false,[['2026-05-30','2026-05-29','2026-06-26','labour','Coatings subcontractor under-manned.']]],
  ['m19','Cable tray installation complete','Mechanical Erection','E&I','Area 600 · E&I','D. Park','2026-07-10','2026-07-10','pending',false,[]],
  ['m20','Instrument installation complete','Mechanical Erection','E&I','Area 600 · E&I','D. Park','2026-08-14','2026-09-04','pending',true,[['2026-06-01','2026-08-14','2026-09-04','labour','Instrument fitters shared with Train 2 turnaround.']]],
  ['m29','Cold box spool set — bank 3','Mechanical Erection','Piping & Structural','Area 300 · Cold Box','M. Castellano','2026-06-08','2026-06-08','pending',false,[]],
  ['m30','Pipe rack module M4 — weld-out','Mechanical Erection','Piping & Structural','Area 500 · Pipe Rack','M. Castellano','2026-06-09','2026-06-15','pending',false,[['2026-06-03','2026-06-09','2026-06-15','labour','One welder reassigned to cold-box priority work.']]],
  ['m31','Cryo valve V-301 — set & torque','Mechanical Erection','Piping & Structural','Area 300 · Cold Box','M. Castellano','2026-06-11','2026-06-11','pending',false,[]],
  ['m32','Cable transit sealing — Bank A','Mechanical Erection','E&I','Area 600 · E&I','M. Castellano','2026-06-18','2026-06-18','pending',false,[]],
  ['m21','Piping pressure testing complete','Pre-Commissioning & Commissioning','Pre-Commissioning','Area 300 · Cold Box','A. Virtanen','2026-08-07','2026-09-11','pending',true,[['2026-06-02','2026-08-07','2026-09-11','labour','Forecast slip carried from piping completion.']]],
  ['m22','Loop checks complete','Pre-Commissioning & Commissioning','Pre-Commissioning','Area 600 · E&I','A. Virtanen','2026-09-04','2026-09-25','pending',true,[['2026-06-02','2026-09-04','2026-09-25','labour','Dependent on instrument installation.']]],
  ['m23','Nitrogen purging complete','Pre-Commissioning & Commissioning','Commissioning','Area 300 · Cold Box','A. Virtanen','2026-09-25','2026-10-16','pending',true,[['2026-06-02','2026-09-25','2026-10-16','labour','Forecast slip carried from pre-commissioning.']]],
  ['m24','Refrigerant introduction','Pre-Commissioning & Commissioning','Commissioning','Area 300 · Cold Box','A. Virtanen','2026-10-23','2026-11-13','pending',true,[['2026-06-02','2026-10-23','2026-11-13','labour','Forecast slip carried forward.']]],
  ['m25','First feed gas in','Pre-Commissioning & Commissioning','Commissioning','Area 400 · Compression','A. Virtanen','2026-11-13','2026-12-04','pending',true,[['2026-06-02','2026-11-13','2026-12-04','labour','Forecast slip carried forward.']]],
  ['m26','First LNG production','Startup & Handover','Startup','Sitewide','P. Almeida','2026-12-11','2027-01-08','pending',true,[['2026-06-02','2026-12-11','2027-01-08','labour','Forecast slip carried forward.']]],
  ['m27','Performance test complete','Startup & Handover','Startup','Sitewide','P. Almeida','2027-01-22','2027-02-12','pending',true,[['2026-06-02','2027-01-22','2027-02-12','labour','Forecast slip carried forward.']]],
  ['m28','Provisional acceptance — handover','Startup & Handover','Handover','Sitewide','P. Almeida','2027-02-19','2027-03-12','pending',true,[['2026-06-02','2027-02-19','2027-03-12','labour','Forecast slip carried forward.']]],
];

export const DEPS: Record<string, string[]> = {
  m13: ['m05'], m14: ['m07'], m16: ['m08'],
  m17: ['m16'], m19: [], m20: ['m19'],
  m21: ['m17'], m22: ['m20'], m23: ['m21', 'm22'],
  m24: ['m23'], m25: ['m24'], m26: ['m25'], m27: ['m26'], m28: ['m27'],
};

export const SEED_MILESTONES: Milestone[] = M.map((row) => {
  const [id, name, phase, wp, area, owner, scheduled, real, status, critical, log] = row;
  const variance = bizDays(scheduled, real);
  return {
    id, name, phase, wp, area, owner, scheduled, real, status, critical,
    variance,
    rag: ragOf(variance, status),
    depends: DEPS[id] || [],
    log: log.map((l): LogEntry => ({
      date: l[0], from: l[1], to: l[2], reason: l[3] as any, note: l[4], days: bizDays(l[1], l[2]),
    })),
  };
});
