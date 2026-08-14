# Milestone Command — Angular + Ionic

A standalone **milestone system of record** for mega industrial projects (energy, oil & gas, infrastructure, EPC), built as **Angular 20 standalone** feature apps with **Ionic 8** components over one shared design system and a live source of truth.

> This is the Angular/Ionic port of the Milestone Command concept (v4). It replaces the original React + browser-Babel prototype with a conventional, buildable Angular workspace.

## The core model

- Every milestone has **two dates**: a **Scheduled** date (the fixed plan — never moves on its own) and a **Real** date (expected while pending, actual once done).
- **Variance = Real − Scheduled**, in working days. Positive = late, zero = on plan, negative = ahead.
- Status (Pending / At risk / Done / Missed) + auto-computed **RAG health** (Green / Amber / Red against tolerance thresholds).
- Every Real-date change requires a **reason + category** — logged to an immutable audit trail.
- Downstream milestones are **flagged, never auto-shifted** when something slips. Moving the fixed Scheduled date is a deliberate, audited **re-baseline**.

## Prerequisites

- **Node.js 18.19+ or 20+** and npm
- (optional) Angular CLI / Ionic CLI globally: `npm i -g @angular/cli @ionic/cli`

## Run it

```bash
cd milestone-command-ng
npm install
npm start          # → ng serve, open http://localhost:4200
```

Build for production:

```bash
npm run build      # → dist/milestone-command
```

## Architecture

Single Angular workspace, **standalone components**, **signals** for state, lazy-loaded feature routes — one app per audience over a shared `core` library.

```
src/
  main.ts                       bootstrapApplication + provideIonicAngular + router + icons
  global.scss                   design tokens (ported) + Ionic base css
  theme/variables.scss          Ionic CSS variables mapped to the palette
  app/
    app.component.ts            <ion-app><ion-router-outlet>
    app.routes.ts               lazy routes: / , /dashboards , /field , /templates
    core/
      models.ts                 domain types (Milestone, Rag, Reason, ActivityEvent…)
      data.ts                   seed project + helpers (bizDays, ragOf, fmtVar, deps…)
      store.service.ts          shared signal store + live sync (BroadcastChannel)
      ui/ui.components.ts        StatusChip, RagBead, Variance, ReasonBadge
    shell/top-bar.component.ts   app switcher + notifications bell + live toast
    launcher/                    home / app launcher
    dashboards/                  Executive + Project-manager views
      exec.component.ts          read-only executive dashboard (hero, S-curve, exposure)
      pm.component.ts            tree-table, dependencies, what-if, audit, CRUD
      reason-modal.component.ts  the reason-capture modal (live variance)
      pm-modals.component.ts     create/edit, re-baseline, delete
    field/                       mobile-first Ionic app (this-week list + update sheet)
    templates/                   planner tree-grid editor + template library
```

### Live sync

The `StoreService` is the single source of truth. A **Field** update publishes through it and open **Dashboards** update in real time — a browser-side mock of the v4 MQTT→WebSocket fan-out via the `BroadcastChannel` API + localStorage. Open **Field** and **Dashboards** in two tabs to see the toast + notification bell fire.

## State & data

All state is client-side (localStorage), seeded with a fictional project — *Meridian LNG — Train 3 Expansion*. To wire a real backend (concept v4 implies Spring + Postgres + MQTT/WebSocket), replace the mutation methods in `store.service.ts` with HTTP calls and subscribe the `pulse`/reload to a real WebSocket.

## Notes

- Ionic mode is pinned to `md` (see `main.ts`) for a consistent look across platforms.
- Router uses hash location so the built app can be served from any static path.
