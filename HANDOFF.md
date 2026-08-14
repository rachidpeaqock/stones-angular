# Handoff: Milestone Command

## Overview
Milestone Command is a milestone system of record for mega industrial projects (energy, oil & gas, infrastructure, EPC). It tracks a Scheduled date vs. a Real date per milestone, computes variance (working days) and RAG health, requires a reason+category on every Real-date change, and surfaces this across three audiences: Dashboards (execs/PMs), Field (site crews, mobile), Templates (planners).

## What's in this bundle — two artifacts, different purposes

1. **`milestone-command-ng/` — the primary deliverable.** A real, buildable **Angular 20 (standalone) + Ionic 8** workspace. This is production-shaped source code (TypeScript, signals, Angular CLI project), not a design reference — continue building directly in it.
   ```
   cd milestone-command-ng && npm install && npm start   # http://localhost:4200
   ```
   > **Working copy:** an identical checkout of this workspace also lives outside the bundle at `../milestone-command-ng`. That one is the active working copy; the copy inside this bundle is the shipped snapshot. Edit one and mirror to the other — do not develop in both.
2. **`html-reference/` — the original design prototype.** Self-contained HTML/React (browser-Babel, no build step) used to design and validate the product before the Angular port. Use it ONLY as a visual/behavioral reference if anything in the Angular port is ambiguous — do not ship this HTML directly; the Angular app is the real target.

## Fidelity
**High-fidelity.** Both artifacts share the same design system (colors, type, spacing, RAG logic) — see Design Tokens below. The Angular port was built by translating the HTML/React prototype component-for-component; a few interaction details (e.g. drag-drop dependency drawing in Templates, deeper what-if simulation) were intentionally simplified and are called out below as open work.

## Known gaps / open work (Angular port)
- **Build-verified** (2026-08-14, Angular 20.3.28): `npm install`, `npm run build` and `npm start` all pass clean — no TypeScript, template or budget warnings; the dev server serves the app on `:4200`. Three fixes were needed to get there, and are already applied:
  - `@angular/animations` and `@angular/platform-browser-dynamic` were listed as dependencies but never imported anywhere in `src/`; `animations` also caused an `ERESOLVE` peer conflict that made `npm install` fail outright. Both removed.
  - Unused standalone imports dropped: `VarianceComponent` from `ReasonModalComponent`, `IonButton` from `FieldComponent` (NG8113).
  - `anyComponentStyle` budget raised 6 kB → 10 kB warn / 16 kB error in `angular.json`; `pm.component.scss` (6.8 kB) and `field.component.scss` (7.4 kB) are legitimately that dense.
- **Templates app**: dependency picker is a same-column predecessor dropdown, not a visual dependency graph.
- **No backend**: all state lives in `StoreService` backed by `localStorage` + `BroadcastChannel` (mocks live sync). Swapping in a real API/WebSocket means replacing the mutation methods in `store.service.ts` and the `pulse`/reload subscription.
- **Auth/roles**: not modeled — "You" / "M. Castellano" are hardcoded actor names.

## Screens / Views

Paths below are relative to `milestone-command-ng/src/app/`. Component logic and templates are inline in each `.component.ts`; **styles for Exec, PM, Field and Templates live in a sibling `.component.scss`** (plus a shared `dashboards/modal.shared.scss` used by every modal). Only Launcher and the top bar keep their styles inline.

### Launcher (`launcher/launcher.component.ts`)
- **Purpose**: entry point; project snapshot + links to the three apps.
- **Layout**: centered column, max-width 1080px. Hero heading + lede paragraph, then a project/health summary card, then a 3-column card grid (Dashboards / Field / Templates), then a footnote about the micro-frontend + live-sync architecture.
- **Components**: app cards are `<a>` links styled as cards with an icon tile, eyebrow, title, description, and a "Open app →" pill that inverts to filled-primary on hover.

### Dashboards shell (`dashboards/dashboards.component.ts`)
- **Purpose**: hosts both dashboard views behind one route.
- **Layout**: shared top bar + an `ion-segment` (Executive / Project manager) + "As of" date + avatar; renders `<mc-exec>` or `<mc-pm>` below. The chosen view persists to `localStorage` under `mc.dash.view`.

### Dashboards → Executive (`dashboards/exec.component.ts`)
- **Purpose**: read-only, 30-second project-health read for a sponsor.
- **Layout**: hero banner (2-col grid: RAG block | slippage number + scheduled/forecast finish dates) → 4-card metric row (On track / At risk / Missed / Done) → 2-col main area (S-curve + top-exposure list | days-lost-by-reason bars).
- **Key components**: RAG hero uses semantic bg/text/border triads (`--green-*`/`--amber-*`/`--red-*`); the planned-vs-real S-curve is hand-drawn SVG with a dashed "future" segment and a TODAY marker line; exposure rows show name, area, last reason badge, a "threatens N downstream" pill (from `store.impact()`), status chip, and variance.

### Dashboards → Project Manager (`dashboards/pm.component.ts`)
- **Purpose**: dense operational tree-table + detail drawer.
- **Layout**: toolbar (search, RAG counts, "New milestone") → 6-col tree-table (Project → Phase → Work Package → Milestone rows, collapsible) → 384px-wide right detail drawer when a milestone is selected.
- **Detail drawer sections**: date pair + variance banner → action buttons (Update real date / Mark done / Re-baseline) → Dependencies (predecessors "Depends on" / successors "Feeds into", FS badges) → Delay impact what-if (downstream list) → re-baseline history (if any) → audit trail (timeline of log entries with reason badge, date, by, note).
- **Row editing**: clicking the Real-date cell opens the reason-capture modal directly (no full-row edit mode).

### Reason-capture modal (`dashboards/reason-modal.component.ts`)
- **Purpose**: the central, high-frequency interaction — used on every Real-date change from PM or Field.
- **Layout**: fixed-width (560px) centered sheet. Header (icon + eyebrow + milestone name) → scheduled/real date pair → date input + quick-set chips (On scheduled / +1wk / +2wk / +1mo) → **live variance banner** (RAG-tinted, recomputes on every date change) → downstream-impact note (if slipping) → reason category grid (7 buttons, one per `REASONS` entry, colored by `hue`) → optional/required note textarea → footer (Cancel / Save, disabled until valid).
- **Validation**: a reason is required whenever the date changes from current Real; a note is required only if reason = "Other".

### PM secondary modals (`dashboards/pm-modals.component.ts`)
Three modals in one file, all sharing `modal.shared.scss` with the reason modal:
- **`mc-milestone-form`** (`MilestoneFormComponent`) — create/edit a milestone (name, owner dropdown, area, scheduled date). Scheduled is **disabled when editing** — changing it is a re-baseline.
- **`mc-rebaseline-modal`** (`RebaselineModalComponent`) — the deliberate, audited move of the Scheduled date; reason **and** justification note both required.
- **`mc-delete-confirm`** (`DeleteConfirmComponent`) — destructive confirm.

### Shared UI primitives (`core/ui/ui.components.ts`)
Four standalone presentational components used across all three apps: `mc-status-chip` (Pending/At risk/Done/Missed, semantic triads), `mc-rag-bead`, `mc-variance` (mono, tabular, late/ahead/on-plan colouring), `mc-reason-badge` (tinted from each `REASONS` entry's `hue`).

### Field app (`field/field.component.ts`)
- **Purpose**: mobile-first, one job — see this week's/next week's milestones, submit updates.
- **Layout**: rendered inside a simulated phone frame (max-width 440px card) centered on the page. Header (eyebrow + "This week"/"Next week" title + avatar) → work-area tag + sync status → 2-tab segmented control with counts → scrollable card list (overdue section pinned first, RAG-left-border cards).
- **Update sheet**: `ion-modal` bottom sheet (`initialBreakpoint: 0.9`). Choice screen (Mark as Done / Update expected date big buttons) → date stepper (± day buttons + quick chips) → live variance banner → reason grid → note → confirm → success state with a "Synced to project record" pill.

### Templates app (`templates/templates.component.ts`)
- **Purpose**: planner tool for fast project setup.
- **Layout**: library view — card grid of templates (sector, phase/milestone counts, last-updated) + a dashed "Copy from previous project" card. Editor view — toolbar (back, editable title, milestone count, Duplicate, Create-project) → hint bar → spreadsheet-style tree-grid (Phase/WP/Milestone rows, indented, inline inputs for name/owner/area/offset/predecessor).

## Interactions & Behavior
- **Live sync**: any `StoreService.commitReal()`/`rebaseline()`/CRUD call persists to `localStorage` and posts on a `BroadcastChannel('milestone-command')`; other open tabs/apps reload state and show a toast (`shell/top-bar.component.ts`) + increment the notification-bell unread count.
- **RAG computation**: `ragOf(variance, status, thresholds)` — Red if status is Missed OR variance > `THRESHOLDS.red`; Amber if variance > `THRESHOLDS.amber`; else Green. Thresholds default `{ amber: 3, red: 10 }` working days.
- **Working-day variance**: `bizDays(a, b)` in `core/data.ts` — signed count of Mon–Fri days between two ISO dates.
- **Re-baseline vs. routine update**: changing Real date never touches Scheduled; changing Scheduled requires the separate Re-baseline modal (reason + justification note both required), and is logged separately to `rebaselines[]`, distinct from the routine `log[]`.
- **Delay-impact / what-if**: `StoreService.downstream(id)` walks the static `depends` graph (`DEPS` in `core/data.ts`) transitively and drops anything already Done; the UI never auto-shifts dates — it only lists what's threatened.
- **Routing**: `provideRouter(routes, withHashLocation())` — every URL is hash-based (`/#/dashboards`, `/#/field`, `/#/templates`), so the built `dist/` can be served from any static host with no SPA rewrite rule.
- **Ionic mode is pinned**: `provideIonicAngular({ mode: 'md' })` in `main.ts` — Material styling applies on every platform, including the Field phone frame. Remove the `mode` option if you want iOS styling on iOS.

## State Management
- **`StoreService`** (`core/store.service.ts`) is the single source of truth: a signal `state` holding `{ overrides, created, deleted, events, rev }`, with `computed()` selectors `milestones`, `byId`, `events`, `unseenCount`.
- View-local state: `pm.component.ts` holds `expanded` (Set of tree keys), `selected` (drawer milestone id), `modal`/`form`/`rebase`/`del` (which modal is open); `field.component.ts` holds `tab`, `sheetId`, `flow` ('choose'|'done'|'expected'|'success'), `date`, `reason`, `note`.

## Design Tokens
Defined in `milestone-command-ng/src/global.scss` (also mirrored into Ionic vars in `theme/variables.scss`). Colors are OKLCH throughout, except pure white (`--surface`, `--on-primary`) which stays `#ffffff`.

**Brand / primary**
- `--primary: oklch(0.50 0.13 256)` (≈ `#2f5fb3`), hover `oklch(0.44 0.13 256)`, press `oklch(0.38 0.12 256)`, weak tints `oklch(0.95 0.03 256)` / `oklch(0.90 0.05 256)`

**Neutrals**
- `--bg: oklch(0.984 0.003 256)`, `--surface: #fff`, `--surface-2/3` progressively darker, `--border`/`--border-2`, `--ink` (`oklch(0.28 0.02 258)`) / `--ink-2` / `--ink-3`

**RAG semantic triads** (solid / text / bg / border each)
- Green: `oklch(0.62 0.12 152)` family
- Amber: `oklch(0.74 0.135 73)` family
- Red: `oklch(0.585 0.19 27)` family
- Variance-specific: `--late` = red-text, `--ahead` = `oklch(0.50 0.11 240)`, `--onplan` = ink-2
- A fourth, non-RAG **neutral** triad (`--neutral`/`-text`/`-bg`/`-border`, `oklch(… 258)`) backs the "Pending" status chip and other unweighted states

**Typography**
- Sans: `'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif`
- Mono (all dates/variance/metrics — tabular figures): `'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace`

**Spacing scale**: 4px base (`--su`), multiplied — the scale is **not contiguous**: `--s1` `--s2` `--s3` `--s4` `--s5` `--s6` `--s8` `--s10` `--s12` `--s16` (4px → 64px)
**Radius**: `--r-sm` 5px, `--r` 8px, `--r-lg` 12px, `--r-pill` 999px
**Shadows**: `--sh-1/2/3` (increasing elevation), `--ring` (focus, primary at 28% alpha)

**Reason categories** (`core/data.ts` → `REASONS`, each with a hue for tinted badges): Weather (210), Design change (280), Supplier (25), Permitting (150), Labour (50), Client change (330), Other (258).

## Assets
- Fonts: Google Fonts CDN (IBM Plex Sans/Mono) — link tags in `src/index.html`.
- Icons: `ionicons` package (see the icon registration list in `main.ts`); a handful of custom inline SVG icons live in the HTML reference (`ds/components.jsx`) for icons not in the Ionicons set used there.
- No raster images/photography used anywhere in the product.

## Files

**Angular source** — everything under `milestone-command-ng/src/app/`:

```
core/     models.ts · data.ts (helpers + seed + REASONS + DEPS) · store.service.ts · ui/ui.components.ts
shell/    top-bar.component.ts            shared bar, notification bell, live toast
launcher/ launcher.component.ts
dashboards/ dashboards.component.ts       exec/pm segment shell
            exec.component.ts|.scss
            pm.component.ts|.scss
            reason-modal.component.ts     ┐
            pm-modals.component.ts        ┴ both use modal.shared.scss
field/    field.component.ts|.scss
templates/ templates.component.ts|.scss
```

**HTML/React reference** — `html-reference/`: root `index.html` launcher, `foundation.html` design-system doc, `ds/` (`tokens.css`, `components.jsx`, `data.js`, `store.js`), `dashboards/`, `field/` (incl. `ios-frame.jsx`), `templates/`.
`dashboards/tweaks-panel.jsx` is prototype **tooling**, not product: a reusable edit-mode/tweaks shell for the design host. It has no Angular counterpart and should not be ported.
