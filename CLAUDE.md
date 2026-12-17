# CLAUDE.md — Aether Productivity Suite

This file is Claude Code's operating guide for this repo. It's adapted from `AGENTS.md` (the original architecture blueprint, still valid as the long-term target) with one key addition: a clear statement of **what actually exists right now**, so Claude Code doesn't assume features are built when they aren't.

---

## 0. Current State (read this before touching anything)

The repo has two runnable things: the original **static prototype** and the **real full-stack build**, which is partway through `implementation.md`.

### Prototype (`docs/design/prototype/`) — complete demo, in-memory only
`index.html` + `app.js` + `styles.css`, served by a one-file Node `http` server (`server.js`, port 4200). No build step, no framework, no package.json. All state lives in one in-memory JS object (`state` in `app.js`) and resets on every reload, **except** the light/dark theme (`localStorage`, key `aether-theme`). It demonstrates every feature (Kanban, Pomodoro, notepad, calendar, analytics, Copilot) and is the UX reference for later phases. Its AI features are keyword/regex matching, not a model.

### Full-stack build — **Phases 1 to 5 built** (Phases 2 to 5 pending manual browser checks; Phase 6 not started)
- **`frontend/`** — Angular 22 (standalone components, signals, strict TS), Tailwind **v4** (CSS-first: tokens live in `src/styles.css` under `@theme`; there is no `tailwind.config.js`), Dexie database `AetherLocalDB_<userId>` (schema v3: tasks, pomodoroLogs, notes, aiMessages) with services for tasks, the Pomodoro timer, audio, search, shortcuts and toasts. Built: `ThemeService`, `AuthService` (access token in memory only, refresh token in an httpOnly cookie, only the user profile cached in `localStorage`, shared single-flight refresh), auth interceptor (bearer + refresh-and-retry), `authGuard`/`guestGuard`, app shell (collapsible sidebar, header, profile popover, change-password modal), login/signup views. Sidebar nav, in order: Dashboard (the Bento analytics view; `/analytics` redirects to `/dashboard`), Kanban Tasks, Schedule, Notepad, Focus Timer. **Kanban** (CDK drag-and-drop plus a card menu, task drawer, archive/restore, undo delete, sample data) and **Focus Timer** (dial, three modes, daily goal, header mini-timer) are built. **Notepad** (Markdown with a strict sanitizer, debounced autosave with flush on leave, idempotent task extraction) and **Schedule** (Month/Week/Day calendar, custom date picker) are built. **Dashboard** (`/dashboard`, also where `/analytics` lands) shows the analytics: four KPI cards, the Monday–Sunday focus chart (with tooltips and a table view), a focus streak, and tasks by priority, all computed locally from Dexie by `AnalyticsService` / `utils/analytics-calc.ts`. Every page renders its own `<h1>` via `PageHeaderComponent`. Dev server: port **4401** (set in `angular.json`).
- **`backend/`** — Express 5 + TypeScript (ESM, `tsx` for dev), PostgreSQL via `pg`, zod validation, vitest + supertest tests. Built: `/api/v1/auth/{signup,login,refresh,logout,me,change-password}` and `/api/v1/tasks` (CRUD with subtasks, soft delete, ownership checks, optional `from`/`to` date range), `/api/v1/pomodoros` (log and list), `/api/v1/notes` (CRUD, soft delete; behind auth with a 1 MB body limit, 200,000 characters per note), `/api/v1/ai` (Gemini gateway: status, consent, parse-task, deconstruct, summarize-note, chat) and `GET /api/health`. The AI gateway needs `GEMINI_API_KEY` in `backend/.env` (server-side only, gitignored); the default model is `gemini-flash-lite-latest`. Cloud AI is opt-in per user (`users.ai_consent_at`), limited to 50 requests per user per UTC day plus shared daily and per-minute caps, and every failure falls back to the browser-side local helper. The frontend does not call the task/pomodoro endpoints yet; Dexie is the source of truth until Phase 6 sync. The refresh token is an httpOnly `SameSite=Strict` cookie (`aether_rt`, path `/api/v1/auth`) and is never in a JSON body; `refresh`/`logout` reject a foreign `Origin`. Refresh rotation is atomic; reusing a rotated token revokes the whole token family (except for a 10 s duplicate-request grace window); changing the password revokes all sessions. Login/signup/change-password are rate limited, `helmet` is on, and expired token rows are purged periodically. Port **4400**.
- **Database** — `docker-compose.yml` runs `postgres:16` as `aether-postgres`, published on host port **5433** (a local Postgres often owns 5432). Schema is managed by numbered SQL files in `backend/src/db/migrations/`, applied by `npm run db:migrate` and tracked in `schema_migrations`. Currently: `users`, `refresh_tokens`, `tasks`, `subtasks`, `pomodoro_logs` (migration `002`), `notes` (migration `003`), `ai_usage` and `users.ai_consent_at` (migration `004`).

### What does not exist yet
- There is deliberately no analytics endpoint: metrics are derived from synced records.
- A sync engine or offline mutation queue (Phase 6). The client does not call the task, pomodoro or notes endpoints yet.
- Streaming AI replies, non-English AI parsing, rate limiting for non-auth/AI routes, request logging, an Account Settings page, and Archived Tasks UI (the last two are disabled "Soon" items in the profile menu).

### How to work with this
1. Check what's on disk before assuming a path exists. `implementation.md` is a plan; its checkboxes are not kept in sync, so verify against the code.
2. For "what does this feature do **today**" in the prototype, read `docs/features/<feature>/<feature>-requirements.md` (each has a "Deferred to a future build" section). Those describe the prototype, not the Angular build.
3. Follow `implementation.md`'s guardrail: only work on the active phase; don't start downstream phases until the current phase's acceptance criteria pass. Say which phase a request belongs to.

### Decisions already made (don't relitigate)
- **Tailwind v4, CSS-first.** Add tokens to `@theme` in `src/styles.css`; don't add a v3-style config.
- **Migrations are numbered SQL files** (`NNN_name.sql`) run by `src/db/migrate.ts`. Never edit an applied migration; add a new one. Docker no longer mounts a schema file.
- **Dexie is scoped per user**: database name `AetherLocalDB_<userId>` (Phase 2 work), so accounts sharing a browser never see each other's data.
- **Soft UI only.** Neumorphism was scrapped (see Section 4).
- **Token storage:** refresh token only in the httpOnly cookie; access token only in memory; never put a token in `localStorage`. The API and the app must be same-site in production (cookie is `SameSite=Strict`).
- **AI:** the local helper (`utils/task-parser.ts`, `task-ranking.ts`, `local-ai.ts`) is the only fallback implementation; the server never duplicates it, it returns typed `AI_*` error codes. All model output is validated (zod on the server, again in `AiService`) and rendered as plain text. Never log prompts, answers or the key.
- **Auth API returns** `{ success: true, data }` on success and `{ success: false, message, status }` on error. Passwords are 8–72 bytes (bcrypt limit).

### Decisions from the feature gap analyses (2026-10-24)
Full table: `implementation.md` section 3a. Per-feature analysis and resolutions: `docs/features/*/*-gap-analysis.md`. Highlights:
- **Kanban:** restorable archive (manual plus automatic after 30 days); persistent per-column `position`; a non-drag way to change status; new accounts start empty with an optional "Load sample data".
- **Pomodoro:** Focus, Short Break, Long Break (after every 4th Focus); configurable durations; timestamp-based countdown; the prototype's 528/1056/1584 Hz chime.
- **Data:** per-user Dexie database, client-generated UUIDs, `updatedAt`/`deletedAt` on synced records, a `pomodoroLogs` store; due dates are floating local date plus optional time; weeks start Monday.
- **Notepad:** strict sanitized Markdown (no raw HTML, no remote images); raise the JSON limit only on note/sync routes.
- **Analytics:** logs-based; "Completion rate" replaces "Sprint Velocity"; streak = consecutive local days with a completed Focus.
- **AI:** Gemini behind a provider-agnostic interface; cloud AI opt-in; one shared heuristic module; auth plus rate limit on every AI route.

---

## 1. Technology Stack

### Frontend (`frontend/`)
- **Framework**: Angular with **Standalone Components** (no NgModules).
- **Reactivity & State**: Angular Signals (`signal()`, `computed()`, `effect()`) and RxJS interop.
- **Local Persistence & Offline Cache** *(Phase 2+)*: **Dexie.js** (`IndexedDB`), per-user database name.
- **Styling**: **Tailwind CSS v4** with tokens in `@theme` and CSS variables per theme, matching `brand.md`.
- **Typography**: Geist (display & body), Geist Mono (numbers), Inter fallback.
- **Package Manager & CLI**: `npm` and Angular CLI.

### Backend (`backend/`)
- **Runtime & Framework**: Node.js with **Express 5** and TypeScript (ESM; relative imports end in `.js`).
- **Database**: **PostgreSQL 16** for relational persistence, multi-device sync, and accounts.
- **Authentication**: JWT access token (15m, returned in the body, kept in memory) + rotating refresh token (7d, httpOnly cookie, stored hashed in `refresh_tokens`), `bcrypt` (12 rounds), rate limiting and `helmet`.
- **Validation**: zod schemas applied through `validateBody`.
- **Containerization**: Docker Compose for local PostgreSQL.
- **API Standard**: RESTful JSON under `/api/v1` with centralized error handling.

---

## 2. Repository Layout

```
Todo-app-remake/
├── frontend/                       # Angular client
│   ├── src/app/
│   │   ├── components/             # shared UI (icon)
│   │   ├── guards/                 # authGuard, guestGuard
│   │   ├── interceptors/           # auth.interceptor.ts
│   │   ├── layout/                 # shell, sidebar, header, profile popover, change-password modal
│   │   ├── models/                 # TS interfaces
│   │   ├── services/               # theme.service, auth.service
│   │   ├── views/                  # auth (login/signup), placeholder
│   │   ├── app.config.ts · app.routes.ts · config.ts (API_BASE_URL)
│   ├── src/styles.css              # Tailwind v4 + design tokens
│   └── .postcssrc.json
├── backend/
│   ├── src/
│   │   ├── config/ env.ts
│   │   ├── controllers/ · routes/ · services/ · middlewares/ · utils/
│   │   ├── db/                     # pool.ts, migrate.ts, migrations/NNN_*.sql
│   │   ├── tests/                  # vitest + supertest (needs the database running)
│   │   ├── app.ts                  # createApp()
│   │   └── index.ts                # listen()
│   ├── .env.example                # copy to .env (gitignored)
│   └── package.json · tsconfig.json
├── docker-compose.yml              # aether-postgres
├── docs/
│   ├── design/
│   │   ├── design-system.md
│   │   └── prototype/              # static demo (port 4200)
│   └── features/                   # per-feature requirement docs (describe the prototype)
├── skills/                         # brand and design skill notes
├── implementation.md               # phased plan for frontend/ + backend/
├── brand.md · AGENTS.md · README.md · HOW_TO_RUN.md
└── CLAUDE.md                       # this file
```

---

## 3. State Management, Offline-First & Backend Sync (target architecture)

Sections 3.1 and 3.2 are the intended design; only the auth parts of 3.2 exist today.

### 3.1 Client-Side Local Persistence (Dexie.js) — not built yet
1. **Local Database**: IndexedDB via Dexie, one database per user: `AetherLocalDB_<userId>`.
2. **Signals via `liveQuery`**:
   ```typescript
   import { toSignal } from '@angular/core/rxjs-interop';
   import { liveQuery } from 'dexie';

   tasks = toSignal(liveQuery(() => this.db.tasks.toArray()), { initialValue: [] });
   ```
3. **Instant Optimistic CRUD**: writes go to Dexie first, with `liveQuery` driving the UI and no spinner delay.

### 3.2 Backend Synchronization (Express.js & PostgreSQL)
1. **REST API Under `/api/v1`**: `/auth` (built), then `/tasks`, `/pomodoros`, `/calendar`, `/notes`, `/ai`.
2. **Synchronization Strategy** *(Phase 6)*: `sync.service.ts` tracks dirty mutations and pushes deltas when online; offline mutations queue in Dexie.
3. **Security**: non-public routes require a valid access JWT via `requireAuth` in `auth.middleware.ts`, which sets `req.user`.

---

## 4. Design System & Styling Rules (applies to the prototype and the Angular build)

All UI must embody `brand.md` and `docs/design/design-system.md`.

> **`ui-ux-pro-max` skill (`.claude/skills/`)** is advisory. Its style, palette, and font suggestions never override this section, `brand.md`, or `design-system.md`; when they conflict, this repo's rules win. Use it for accessibility, interaction, and UX-quality checks.

### Visual Aesthetics:
- **Bento Box Grid Architecture**: modular, autonomous rectangular cards of varying proportions, generous padding, `rounded-2xl`/`rounded-3xl` corners.
- **Soft UI (neumorphism is scrapped)**: multi-layered diffuse drop shadows (`shadow-soft-sm/md/lg/inset`) plus a hairline `border-card` communicate elevation. Never use opposing dual-tone extrusion shadows. Any leftover "neumorphic" wording in the repo is a naming leftover, not the intended system.
- **Calm & Pastel Gradients**: Vapor Grey `#E0F2F1`, Celeste `#B2EBF2`, Mint `#B2DFDB` (light); Midnight Nebula `#191970`, Abyssal `#008080`, Lunar Gold `#DAA520` (dark).
- **Micro-Animations**: hover elevation (`hover:-translate-y-0.5`), tactile press (`active:scale-[0.98]`), liquid-ease progress rings. Respect `prefers-reduced-motion`.
- **Frosted Glassmorphism**: `backdrop-blur-md`/`backdrop-blur-xl` for drawers, popovers, and the sticky header. Note that `backdrop-filter` makes an element the containing block for `position: fixed` descendants, so render modals outside such ancestors (the change-password modal lives in the shell for this reason).
- **Dynamic Theming**: driven by `html[data-theme="light"|"dark"]`; use semantic tokens/classes (`bg-canvas`, `bg-surface`, `text-primary`, `text-muted`, `border-card`, `shadow-soft-sm`) rather than hardcoded colors. Theme key in `localStorage`: `aether-theme`.

---

## 5. Development Workflow & Agent Operating Rules

### Rule 1: Requirements alignment
- Today's prototype behavior: `docs/features/<feature>/<feature>-requirements.md`.
- What to build next and acceptance criteria: `implementation.md` (active phase only), plus the decisions and gaps in Section 0.

### Rule 2: Prototype work (`docs/design/prototype/`)
- `app.js` is one file with numbered sections (state, audio, theme, navigation, Pomodoro, Kanban, drawers, notepad, calendar, Copilot, modals, toasts). Find the matching section before adding code.
- Preserve the render pattern: mutate `state`, then call the relevant `render*()` functions (`renderKanban`, `renderBentoDashboard`, `renderAnalytics`); they are not reactive.
- Listeners on elements rebuilt every render (Kanban cards) are re-bound each render; listeners on persistent elements (Kanban columns) are bound exactly once at startup. Getting this backwards previously stacked duplicate drag-and-drop listeners.
- Modals/drawers: `role="dialog" aria-modal="true"`, toggle `aria-hidden`, move focus in on open, restore it on close, close on `Escape`.
- Nothing persists across reload except the theme; don't promise "autosaved" without a `(this session only)` caveat.

### Rule 3: Angular / Express work
- Angular: standalone components (default in current Angular), `@if`/`@for`/`@switch`, `inject()` over constructor injection, signals for state, `ChangeDetectionStrategy.OnPush`, lazy `loadComponent` routes. Modals/menus follow the same accessibility pattern as the prototype.
- Backend layers: Routes → Middlewares → Controllers → Services → Database. Always parameterized queries. Errors go through `HttpError` and `error.middleware.ts` (`{ success: false, message, status }`). Validate input with zod via `validateBody`. New tables go in a new numbered migration.
- Every backend feature ships with vitest/supertest tests; every non-trivial frontend service ships with a spec. Run `npm test` in `backend/` and `npx ng test --watch=false` in `frontend/` before calling work done.

### Rule 4: Self-Annealing Error Resolution
1. Locate the problem: prototype, `frontend/`, `backend/`, or environment (ports, Docker).
2. Fix at the root cause without workarounds. If a requested step fails, report it instead of silently working around it.
3. Verify with the right check (Section 6). There is no browser automation, so say when UI behavior was not visually verified.

---

## 6. Common Commands

### Prototype
```bash
cd docs/design/prototype && node server.js   # http://localhost:4200/  (sanity check: node --check app.js)
```

### Database (Docker, from repo root)
```bash
docker-compose up -d          # postgres on localhost:5433
docker-compose down           # add -v to wipe data
```

### Backend (`backend/`)
```bash
npm install
npm run db:migrate            # apply new migrations
npm run dev                   # API on http://localhost:4400
npm test                      # vitest + supertest (database must be up)
npm run typecheck
npm run build                 # tsc + copies migrations into dist/
```

### Frontend (`frontend/`)
```bash
npm install
npm start                     # http://localhost:4401/
npm run build
npx ng test --watch=false     # vitest
```

Ports: prototype 4200 · Angular 4401 · API 4400 · Postgres 5433.

AI environment (all in `backend/.env`; see `.env.example`): `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_ENABLED`, `AI_USER_DAILY_LIMIT`, `AI_GLOBAL_DAILY_LIMIT`, `AI_GLOBAL_RPM`.
