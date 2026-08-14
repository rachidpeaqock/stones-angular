/* ============================================================
   Domain model types
   ============================================================ */

export type MilestoneStatus = 'pending' | 'atrisk' | 'done' | 'missed';
export type Rag = 'green' | 'amber' | 'red';
export type ReasonKey =
  | 'weather' | 'design' | 'supplier' | 'permit'
  | 'labour' | 'client' | 'other';

export interface LogEntry {
  date: string;
  from: string;
  to: string;
  reason: ReasonKey;
  note: string;
  days: number;
  by?: string;
  app?: 'pm' | 'field';
}

export interface Rebaseline {
  date: string;
  from: string;
  to: string;
  reason: string;
  note: string;
  by?: string;
}

export interface Milestone {
  id: string;
  name: string;
  phase: string;
  wp: string;
  area: string;
  owner: string;
  scheduled: string;
  real: string;
  status: MilestoneStatus;
  critical: boolean;
  variance: number;
  rag: Rag;
  depends: string[];
  log: LogEntry[];
  rebaselines?: Rebaseline[];
  edited?: boolean;
}

export interface Reason {
  key: ReasonKey;
  label: string;
  hue: number;
}

export interface Thresholds {
  amber: number;
  red: number;
}

export type EventType =
  | 'slipped' | 'recovered' | 'done' | 'updated'
  | 'missed' | 'atrisk' | 'created' | 'deleted' | 'rebaselined';

export interface ActivityEvent {
  id: string;
  at: number;
  type: EventType;
  nodeId: string;
  name: string;
  area?: string;
  by?: string;
  app?: 'pm' | 'field';
  reason?: ReasonKey;
  note?: string;
  days?: number;
  variance?: number;
  from?: string;
  to?: string;
}

export interface Project {
  name: string;
  code: string;
  client: string;
  contractor: string;
  location: string;
  scheduledStart: string;
  scheduledFinish: string;
}
