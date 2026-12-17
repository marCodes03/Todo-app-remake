# Aether Productivity Suite: Phased Implementation Plan

> **Document**: `implementation.md`  
> **Status**: Approved Architecture Blueprint  
> **Target Stack**: Angular (Standalone Components + Signals) · Dexie.js (IndexedDB) · Tailwind CSS · Node.js (Express + TypeScript) · PostgreSQL · Docker Compose  
> **Progress**: Phase 1 complete (see "Phase 1 Status" below). Phases 2 to 6 not started.  
> **Design Philosophy**: Bento Box Grid Architecture · Soft UI Evolution · Frosted Glassmorphism · Calm Pastel Tones  

---

## 1. Architectural Blueprint & Technical Strategy

The **Aether Productivity Suite** is built on an **offline-first, zero-spinner-lag** architecture. The application is segregated into distinct client and server projects:

```
Todo-app-remake/
├── frontend/                          # Angular standalone client application (Angular 22 at scaffold time)
│   ├── src/app/
│   │   ├── models/                    # Shared TypeScript interfaces & DTOs
│   │   ├── services/                  # Dexie DB, Signals, Sync, Audio, AI
│   │   ├── components/                # Reusable Bento widgets, dialogs, drawers
│   │   └── views/                     # Route views: kanban, pomodoro, notes, calendar, analytics
├── backend/                           # Node.js + Express.js + TypeScript API
│   ├── src/
│   │   ├── controllers/               # REST route handlers (/api/v1/...)
│   │   ├── middlewares/               # JWT auth, CORS, error handler
│   │   ├── db/                        # PostgreSQL pool & migration scripts
│   │   └── services/                  # Business logic, sync engine, AI gateway
├── docker-compose.yml                 # Local PostgreSQL container service
└── docs/                              # PRDs and Design System documentation
```

### Core Architecture Axioms:
1. **Local-First Reactivity**: All user actions write directly to Dexie.js (`AetherLocalDB_<userId>`, one database per user). Dexie `liveQuery` feeds Angular Signals (`toSignal(liveQuery(...))`), guaranteeing instantaneous UI reactivity with zero network-dependent spinner lag.
2. **Design Fidelity**: Strict adherence to [brand.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/brand.md) and [docs/design/design-system.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/design/design-system.md). Light mode features Vapor Grey (`#E0F2F1`) with Celeste (`#B2EBF2`) and Flowing Mint (`#B2DFDB`); Dark mode features Midnight Nebula (`#191970`) with Abyssal Stream (`#008080`) and Lunar Gold (`#DAA520`).
3. **Phased Delivery**: Each phase encompasses **1 to 2 tightly coupled features**, ensuring incremental validation, clean separation of concerns, and full traceability back to PRD user stories.

---

## 2. Phase-by-Phase Roadmap Overview

| Phase | Features Included | Core PRD Alignment | Primary Deliverables |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Foundation, App Shell & Authentication Core** (2 Features) | `US-AUTH-01` to `US-AUTH-09` | Angular workspace, Tailwind tokens, theme engine, collapsible dock, Express JWT auth, PostgreSQL container |
| **Phase 2** | **Kanban Board & Pomodoro Focus Timer** (2 Features) | `US-KAN-01` to `US-KAN-09`<br>`US-POM-01` to `US-POM-05` | Dexie `tasks` store, Kanban DnD board, task drawer, 30-day auto-archive, Pomodoro dial, Web Audio tones, topbar mini-timer |
| **Phase 3** | **Markdown Notepad & Calendar Scheduling** (2 Features) | `US-NOT-01` to `US-NOT-04`<br>`US-CAL-01` to `US-CAL-05` | Multi-note sidebar, debounced autosave, Markdown previewer, Month/Week/Day calendar, custom Soft UI DateTimePicker |
| **Phase 4** | **Productivity Analytics & Metrics Dashboard** (1 Feature) | `US-ANA-01` to `US-ANA-04` | Bento KPI cards, weekly focus histogram, priority distribution bar tracks, dynamic local Dexie aggregation |
| **Phase 5** | **AI Copilot & Conversational Intelligence** (1 Feature) | `US-AI-01` to `US-AI-06` | Floating breathing trigger, glass drawer, natural language task creator, subtask decomposition, AI focus coach, offline heuristic fallback |
| **Phase 6** | **Cloud Synchronization, Hardening & Production Release** (1 Feature) | Core Arch & Cross-PRD Sync | Bi-directional delta sync engine, dirty mutation queue, conflict resolution, WCAG AA/AAA audit, production verification |

---

## 3. Detailed Phase Breakdown

---

### Phase 1: Foundation, App Shell & Authentication Core

> **Theme**: Infrastructure, Soft UI Bento Foundations, and Secure Identity  
> **Features**:  
> 1. Feature 1.1: Core Design System, Theme Engine & App Shell  
> 2. Feature 1.2: Authentication, Profile Management & Express Backend Core  
> **User Stories Covered**: `US-AUTH-01` to `US-AUTH-09` (`US-AUTH-04`, global search and shortcuts, is delivered in Phase 2)

#### 1. Objectives & Scope
- Initialize the Angular client workspace with standalone component architecture and Tailwind CSS custom configuration matching [brand.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/brand.md).
- Create the Express.js TypeScript backend service with PostgreSQL Docker Compose orchestration and `/api/v1` base route structure.
- Implement the primary responsive App Shell: collapsible sidebar dock, global header with theme switcher (Frosted Ice `#E0F2F1` vs. Abyssal Cosmic `#191970`), and user profile popover.
- Implement user authentication (JWT signup/login/refresh) and offline profile management.

#### 2. Frontend Work Packages (`frontend/`)
- [x] **Workspace Setup**: Initialize Angular application with TypeScript strict mode, routing enabled, and standalone components default.
- [x] **Design Tokens & Tailwind**:
  - Configure Tailwind v4 (CSS-first via `@tailwindcss/postcss` and `.postcssrc.json`; there is no `tailwind.config.js`) with semantic color tokens defined in an `@theme` block in `src/styles.css`, backed by per-theme CSS variables on `html[data-theme]` (`canvas`, `surface`, `surface-inset`, `primary`, `mint`, `gold`, `alert-red`, `ancientForest`, `cosmicDust`).
  - Configure diffuse Soft UI elevation shadow classes (`shadow-soft-sm`, `shadow-soft-md`, `shadow-soft-lg`, `shadow-soft-inset`) in `src/styles.css`.
  - Import Geist and Inter typography families via Google Fonts.
- [x] **Theme Service (`theme.service.ts`)**:
  - Manage active theme state (`'light' | 'dark'`) using Angular Signal.
  - Automatically update `data-theme` attribute and `dark` class on root `<html>`.
  - Persist user preference to `localStorage`.
- [x] **App Shell Components**:
  - `SidebarComponent`: Collapsible dock with smooth transition (`w-64` to `w-20`), navigation links, tooltip labels on hover, active route indicators.
  - `HeaderComponent`: Brand orb, theme toggle button with sun/moon SVG icons, topbar mini-timer slot placeholder, and profile menu trigger.
  - `ProfilePopoverComponent`: Floating glassmorphic card with Account Settings, Change Password, Archived Tasks trigger, and Logout.
  - `ChangePasswordModalComponent`: Offline-friendly credential update modal with validation feedback.
- [x] **Auth State & Service (`auth.service.ts`)**:
  - Reactive `currentUser` signal and `isAuthenticated` computed signal.
  - Access token held in memory only; refresh token lives in an httpOnly cookie (never readable by scripts or stored in `localStorage`); only the user profile is cached in `localStorage` so the app opens offline. Auto-refresh with a single shared in-flight request.

#### 3. Backend Work Packages (`backend/`)
- [x] **Docker PostgreSQL Setup**: Configure `docker-compose.yml` with PostgreSQL 16 image, volume persistence, and environment credentials.
- [x] **Express Application Bootstrap**:
  - Configure TypeScript `tsconfig.json`, `npm run dev` with `tsx watch`, and production `npm run build`.
  - Setup centralized `error.middleware.ts` returning standard `{ success: false, message, status }` JSON envelope.
  - Setup `cors.ts` allowing frontend origin with credential support.
- [x] **Database Schema & Connection (`backend/src/db/`)**:
  - PostgreSQL connection pool via `pg`.
  - Numbered SQL migrations in `src/db/migrations/` (applied by `npm run db:migrate`, tracked in `schema_migrations`) creating the `users` and `refresh_tokens` tables. `users`:
    ```sql
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(100) NOT NULL,
      role VARCHAR(50) DEFAULT 'user',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    ```
- [x] **Auth Controller & Routes (`/api/v1/auth`)**:
  - `POST /api/v1/auth/signup`: Register user with `bcrypt` salt/hash (12 rounds).
  - `POST /api/v1/auth/login`: Validate credentials, issue access JWT (15m expiry) and refresh JWT (7d expiry).
  - `POST /api/v1/auth/refresh`: Read the refresh token from the httpOnly cookie, rotate it atomically (the old one is revoked), and issue a new access token. Presenting an already-rotated token revokes the whole token family unless it was rotated within a short duplicate grace window (default 10 s).
  - `POST /api/v1/auth/change-password`: Verify the current password, update the hash, revoke all sessions, and return a fresh token pair.
  - `POST /api/v1/auth/logout`: Revoke the presented refresh token (idempotent).
  - `GET /api/v1/auth/me`: Return the current user from the access token.
  - Request bodies are validated with zod (password 8 to 72 bytes, the bcrypt limit); `GET /api/health` checks database connectivity.
  - `auth.middleware.ts`: Bearer token verification with user injection into `req.user`.

#### 4. Acceptance & Verification Criteria
- [ ] Toggling theme instantly updates root classes and swaps color variables between Frosted Ice and Abyssal Cosmic without page reload. *(Implemented and unit-tested; pending a manual browser check.)*
- [ ] Sidebar collapses smoothly between `w-64` and `w-20`, hiding labels and showing tooltips on hover. *(Implemented; pending a manual browser check.)*
- [x] Docker container starts reliably (`docker-compose up -d`) and migrations execute cleanly.
- [x] Signup, Login, and Token Refresh endpoints pass automated tests with correct status codes and JSON envelopes.

#### 5. Phase 1 Status

**Done (2026-10-24).** Backend: 12 passing vitest/supertest tests. Frontend: 9 passing specs; `ng build` clean. Deviations from the plan above:
- Tailwind v4 (CSS-first) instead of a v3 `tailwind.config.js`.
- Added `logout`, `me`, zod validation and refresh-token reuse detection beyond the original endpoint list.
- **Token storage (decision 2026-10-24):** refresh token in an httpOnly, `SameSite=Strict` cookie scoped to `/api/v1/auth` (Secure in production); access token in memory; `refresh`/`logout` reject a foreign `Origin` (CSRF). The API and the app must be same-site in production.
- Moved forward from Phase 6: rate limiting on login/signup/change-password (default 10 failed attempts per 15 min per IP), `helmet` headers, and a periodic purge of long-expired refresh-token rows.
- Postgres is published on host port 5433 (5432 is often taken by a local install); migrations replace the mounted `schema.sql`.
- Profile menu: **Account Settings** and **Archived Tasks** are disabled "Soon" items (Archived Tasks arrives with Phase 2).
- Other nav routes are placeholder pages; the header mini-timer is an empty slot until Phase 2.
- Not yet done: manual browser verification of the two UI acceptance items. Known limits: two tabs refreshing in the same instant can sign one tab out; rate limiting behind a reverse proxy needs `trust proxy` configured at deploy time; request logging is not implemented.

---

### Phase 2: Kanban Board & Pomodoro Focus Timer

> **Theme**: Core Operational Workflow & Deep Time-Boxing  
> **Features**:  
> 1. Feature 2.1: Kanban Board & Task Lifecycle Management  
> 2. Feature 2.2: Pomodoro Focus Timer Engine & Global Header Integration  
> **User Stories Covered**: `US-KAN-01` to `US-KAN-09`, `US-POM-01` to `US-POM-05`

#### 1. Objectives & Scope
- Initialize the local Dexie.js database (`AetherLocalDB`) with full offline task management and reactive signal binding.
- Build the 3-column Kanban board (`TODO`, `IN_PROGRESS`, `DONE`) featuring native drag-and-drop, task slider drawer, subtask checklists, and 30-day automated archiving.
- Build the Pomodoro Focus Timer engine with configurable intervals, Web Audio API three-note chime (528/1056/1584 Hz), circular tactile dial, task-bound session tracking, and the persistent global topbar mini-timer.

#### 2. Frontend Work Packages (`frontend/`)
- [x] **Dexie Database Initialization (`aether-db.service.ts`)**:
  - Name the database per user (`AetherLocalDB_<userId>`) so accounts sharing a browser never see each other's data.
  - Create `AetherLocalDB` extending Dexie with table `tasks`: `id, title, statusCode, priorityCode, position, createdDate, completedDate, dueDate, dueTime, archived`. `position` orders cards within a column; dragging reorders within and across columns.
  - Add table `pomodoroLogs`: `id, taskId, durationMinutes, mode, completedAt` (Phase 4 analytics reads it).
  - Use client-generated UUIDs for every primary key, and carry `updatedAt` plus a soft-delete `deletedAt` tombstone on every record that Phase 6 will sync, so edits and deletes can propagate.
  - New accounts start empty. An onboarding "Load sample data" action seeds demo tasks (high/medium/low priority, in-progress, sample pre-archived) on request.
- [x] **Task Service (`task.service.ts`)**:
  - Expose `tasks = toSignal(liveQuery(() => this.db.tasks.toArray()), { initialValue: [] })`.
  - Computed signals: `todoTasks`, `inProgressTasks`, `doneTasks`, `archivedTasks`.
  - Optimistic CRUD methods: `createTask()`, `updateTask()`, `deleteTask()`, `moveTaskStatus()`, `toggleSubtask()`.
  - Automated 30-day archive scan on application load.
- [x] **Kanban Components (`src/app/views/kanban/`)**:
  - `KanbanBoardComponent`: 3-column Bento layout with live count badges and empty-state drop zones.
  - `KanbanColumnComponent`: Droppable container handling `dragover` and `drop` events.
  - `TaskCardComponent`: Soft UI elevated card with priority badges, estimated vs. completed Pomodoros badge, subtask progress tracker (`3/5`), and grab cursor.
  - `TaskSliderDrawerComponent`: Right slide-over glassmorphic drawer (`translate-x-0`) supporting both Details Mode and Edit Mode.
  - `SubtaskChecklistComponent`: Interactive checklist with inline creation, toggling, and deletion.
  - `DeleteConfirmModalComponent`: Tactile confirmation modal preventing accidental deletions.
  - `ArchivedTasksModalComponent`: Review, restore (returns to `DONE`), and permanent purge modal.
- [x] **Pomodoro Engine & Timer Service (`timer.service.ts`)**:
  - Signals: `focusDuration`, `shortBreakDuration`, `longBreakDuration` (mins, user-configurable with min/max and persisted), `minutes`, `seconds`, `isRunning`, `mode` (`'Focus' | 'ShortBreak' | 'LongBreak'`; Long Break after every 4th completed Focus), `selectedTaskId`, `formattedTime`.
  - Timestamp-based countdown (store the absolute end time and recompute remaining time on each tick, so background-tab throttling cannot cause drift) with automatic mode switching and no auto-start of the next interval. Mute preference is persisted.
  - Task progress increment: automatically adds `+1` to `completedPomodoros` of bound task upon Focus completion and updates Dexie.
  - Append a `pomodoroLogs` record for every completed Focus session.
  - Audio generator via Web Audio API: three sine tones at 528, 1056 and 1584 Hz with exponential gain falloff (the prototype chime); create or resume the `AudioContext` after a user gesture and fail silently if blocked.
- [x] **Pomodoro UI Components (`src/app/views/pomodoro/` & Header)**:
  - `PomodoroViewComponent`: Central circular Soft UI timer dial with animated progress stroke ring, mode switches, and task binder dropdown.
  - `HeaderMiniTimerComponent`: Compact topbar pill showing `MM:SS`, mode badge, play/pause toggle, and truncated bound task title with fast task picker dropdown.

#### 3. Backend Work Packages (`backend/`)
- [x] **Database Migration for Tasks & Pomodoros** (numbered migration `002_tasks_pomodoros.sql`):
  ```sql
  CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status_code VARCHAR(50) NOT NULL DEFAULT 'TODO' CHECK (status_code IN ('TODO','IN_PROGRESS','DONE')),
    priority_code VARCHAR(50) NOT NULL DEFAULT 'MEDIUM' CHECK (priority_code IN ('HIGH','MEDIUM','LOW')),
    due_date DATE,           -- floating local date (no time zone)
    due_time TIME,           -- optional; NULL means all-day
    estimated_pomodoros INT DEFAULT 2 CHECK (estimated_pomodoros BETWEEN 1 AND 20),
    position INT NOT NULL DEFAULT 0,
    completed_pomodoros INT DEFAULT 0,
    archived BOOLEAN DEFAULT FALSE,
    completed_date TIMESTAMP WITH TIME ZONE,
    deleted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS subtasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    completed BOOLEAN DEFAULT FALSE,
    order_index INT DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
  );

  CREATE TABLE IF NOT EXISTS pomodoro_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
    duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
    mode VARCHAR(20) NOT NULL CHECK (mode IN ('Focus','ShortBreak','LongBreak')),
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
  );
  ```
- [x] **Task Controller & REST API (`/api/v1/tasks`)**:
  - Every query filters by `user_id` from `req.user`; subtasks are authorized through their parent task. Inputs validated with zod.
  - `GET /api/v1/tasks`: Fetch active and archived tasks for user.
  - `POST /api/v1/tasks`: Create task with subtasks.
  - `PUT /api/v1/tasks/:id`: Update task properties and status.
  - `DELETE /api/v1/tasks/:id`: Delete task and subtasks.
  - `POST /api/v1/pomodoros`: Log completed focus interval.

#### 4. Acceptance & Verification Criteria
- [ ] Tasks drag and drop cleanly across To Do, In Progress, and Done columns with immediate local persistence. *(Persistence and ordering are unit-tested; the drag gesture itself needs a manual browser check.)*
- [x] Moving to Done records `completedDate`; moving away clears it. Tasks completed >30 days ago automatically archive.
- [x] Archiving (manual "Archive completed" button plus automatic after 30 days) is restorable: the Archived Tasks modal restores tasks to the board or permanently deletes them.
- [x] Every status change is possible without dragging (keyboard and touch alternative).
- [ ] Focus timer counts down accurately *(unit-tested with a simulated clock; the audible chime needs a manual check)*, plays the chime at 00:00, switches to Short Break (Long Break after every 4th Focus), and increments the bound task's Pomodoro count and `pomodoroLogs`.
- [ ] Topbar mini-timer stays synchronized in real time when navigating across different routes. *(Implemented on a root-level service; pending a manual browser check.)*

#### 5. Phase 2 Status

**Built (2026-10-24); pending manual browser verification** (see `docs/testing/phase-2-manual-checklist.md`). Backend: 36 passing tests (task and pomodoro APIs, ownership isolation, validation, soft delete). Frontend: 68 passing specs; build clean with strict templates.

Deviations and additions:
- Drag-and-drop uses **Angular CDK** with a card menu ("Move to...", "Move up/down", "Delete") as the keyboard and touch alternative; moves are announced through a live region.
- The Kanban board, columns, subtask checklist and delete confirmation are one board component plus a task drawer and a generic `ConfirmDialog`; the drawer handles view, edit and create modes.
- Added: global search (`Ctrl/Cmd+K`), `Space` / `?` shortcuts and a Keyboard Shortcuts dialog, a daily Pomodoro goal with a progress ring, toast notifications with Undo, sample-data onboarding, a Done column capped at the newest 50 with "Show all".
- Timer: three modes, Long Break after every 4th Focus, absolute-end-time countdown, state persisted per user and shared between tabs (an interval that ended while closed is credited once), optional desktop notification, mute persisted.
- Backend: `GET /api/v1/pomodoros` (range) was added to `POST`; `GET /api/v1/tasks` accepts `from`/`to`, which Phase 3 reuses for the calendar.
- The client does not call the new endpoints yet: Dexie is the source of truth until Phase 6 sync.
- The Dashboard remains a placeholder until Phase 4.

---

### Phase 3: Markdown Notepad & Calendar Scheduling

> **Theme**: Knowledge Capture & Chronological Deadline Planning  
> **Features**:  
> 1. Feature 3.1: Markdown Notepad & Knowledge Capture  
> 2. Feature 3.2: Calendar & Agenda Scheduling  
> **User Stories Covered**: `US-NOT-01` to `US-NOT-04`, `US-CAL-01` to `US-CAL-05`

#### 1. Objectives & Scope
- Build the distraction-free Markdown Notepad with multi-note sidebar, debounced autosave to Dexie, and seamless Edit vs. Preview mode toggling.
- Implement the comprehensive Calendar view supporting Month, Week, and Day perspectives, automatically plotting tasks with `dueDate` onto the grid with priority chips.
- Build the custom tactile Soft UI `DateTimePickerComponent` reusable across the entire suite.
- Time model: due dates and times are **floating local values** (no time zone); a task with a date and no time is all-day. Week starts on Monday.

#### 2. Frontend Work Packages (`frontend/`)
- [x] **Dexie Database Extension**:
  - Add `notes` table to `AetherLocalDB`: `id, title, content, createdDate, updatedDate`.
  - Add initial seed notes (e.g., "Welcome to Aether", "Sprint Planning Notes").
- [x] **Note Service (`note.service.ts`)**:
  - Reactive signal `notes = toSignal(liveQuery(() => this.db.notes.orderBy('updatedDate').reverse().toArray()))`.
  - Debounced autosave mechanism (300ms debounce) to ensure smooth 60fps typing without IO blocking; flush pending writes on blur, route change, `visibilitychange` and `beforeunload`.
  - Note CRUD: `createNote()`, `updateNote()`, `deleteNote()`.
- [x] **Notepad Components (`src/app/views/notepad/`)**:
  - `NotepadViewComponent`: Master-detail Bento split view (`w-64` sidebar + fluid editor canvas).
  - `NoteSidebarComponent`: Note list with title truncation, relative timestamps, "+ New Note" action, and active state highlights.
  - `NoteEditorComponent`: Borderless Geist heading for title, full-height writing canvas, and delete action with confirmation modal.
  - `MarkdownPreviewComponent`: Sanitized HTML renderer (headers, bold, code blocks, lists, task checkboxes, tables). Strict policy: `marked` + `DOMPurify` allowlist; no raw HTML; no remote images; links get `rel="noopener noreferrer"` and `javascript:` URLs are blocked; task checkboxes are read-only in preview.
  - `ToolbarToggle`: Instant switcher between "Switch to Preview" and "Switch to Edit".
- [x] **Calendar Components & Helpers (`src/app/views/calendar/`)**:
  - `CalendarViewComponent`: Calendar canvas with Month, Week, and Day segment toggles.
  - `CalendarHeaderComponent`: Current month/year display, Previous/Next navigation, and boundary enforcement.
  - `MonthGridComponent`: 35-42 cell layout mapping tasks by `dueDate` with priority-colored chips and `+N more` overflow badges.
  - `WeekViewComponent`: 7-day chronological agenda strip.
  - `DayViewComponent`: Detailed single-day chronological timeline.
  - Integration with `TaskSliderDrawerComponent`: Clicking any task chip opens the drawer in details mode with immediate sync.
- [x] **Custom UI Component: `DateTimePickerComponent`**:
  - Reusable form control supporting date and time selection.
  - Tactile Soft UI dropdown popover, quick shortcuts ("Today", "Tomorrow", "Next Week"), and document click-outside dismissal.

#### 3. Backend Work Packages (`backend/`)
- [x] **Database Migration for Notes & Calendar**:
  ```sql
  CREATE TABLE IF NOT EXISTS notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL DEFAULT 'Untitled Note',
    content TEXT DEFAULT '',
    deleted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  ```
- [x] **Note Controller & REST API (`/api/v1/notes`)**:
  - `GET /api/v1/notes`: List user notes.
  - `POST /api/v1/notes`: Create fresh note.
  - `PUT /api/v1/notes/:id`: Save note contents and update timestamp.
  - Raise the JSON body limit for note and sync routes only (the global default is 100 KB) and enforce a documented maximum note size.
  - `DELETE /api/v1/notes/:id`: Remove note.
- [~] **Calendar Controller (`/api/v1/calendar`)** — *dropped (2026-10-24): the calendar reads tasks through `GET /api/v1/tasks?from=&to=` (range capped at 366 days); there is no separate events concept in v1*:
  - `GET /api/v1/calendar/events`: Query tasks and scheduled events within date range (`startDate` to `endDate`).

#### 4. Acceptance & Verification Criteria
- [ ] Typing in note title or body autosaves seamlessly *(debounce, flush on leave, ordering and retry are unit- and component-tested; "no stutter" needs a manual check)* to Dexie without UI stutters.
- [ ] Preview mode renders GitHub-flavored markdown cleanly *(sanitizer has hostile-input tests; the editor element is kept mounted so caret and scroll survive, to be confirmed by hand)* and preserves cursor buffer state when toggling.
- [ ] Calendar Month, Week, and Day views accurately position tasks *(component-tested; visual layout needs a manual check)* with deadlines and preserve active date when switching views.
- [ ] Clicking a task event on the calendar reveals the task slider drawer *(drawer opening and live updates are tested; edits through the drawer need a manual check)* and any edits update the calendar cell reactively.
- [ ] Custom DateTimePicker operates smoothly with both keyboard and mouse interaction *(keyboard and mouse paths are tested; feel needs a manual check)*.

#### 5. Phase 3 Status

**Built (2026-10-24); pending manual browser verification** (see `docs/testing/phase-3-manual-checklist.md`). Backend: 47 passing tests (notes API with ownership isolation, validation, size limits, soft delete; task date-range cap). Frontend: 151 passing specs; build clean with strict templates.

Deviations and additions:
- **Notepad:** master-detail layout with a live word count, save status, relative timestamps, Edit/Preview toggle (the textarea stays mounted while previewing), delete with confirmation and Undo, and an "Extract tasks" action that is **idempotent** (each note remembers extracted lines). Notes are included in the global search. Markdown uses `marked` plus `DOMPurify` with the strict policy: raw HTML shown as text, no remote images (inline `data:` images only), only http(s)/mailto/# links, read-only checkboxes.
- **Autosave:** a reusable `Autosaver` (300 ms debounce, serialized writes, retry on failure) flushes on blur, note switch, route change, tab hide and page unload. A write started during unload is best effort.
- **Calendar:** Month (ARIA grid, roving focus, arrow/Home/End/PageUp/PageDown, `+N more`), Week (Monday to Sunday) and Day (all-day vs scheduled, "Add task" for the date) views; Today button; navigation limited to ten years either side; the chosen view is remembered. Priority is shown as a letter and spoken in the label, overdue and done states in text.
- **Date picker:** custom popover with a keyboard-navigable month grid and Today / Tomorrow / Next Monday / Clear shortcuts, replacing the native date input in the task drawer; touch devices keep the browser's own date input. The due *time* stays a native time input (disabled until a date is set).
- **Backend:** migration `003` adds `notes` (with `extracted_keys`). The notes routes sit behind authentication and accept up to 1 MB bodies (200,000 characters is about 800 KB in UTF-8); everything else keeps the 100 KB limit. Fixed: body-parser failures used to return 500; they now return 413 (too large) or 400 (malformed JSON).
- **Local data:** the per-user Dexie schema is now version 2 (adds `notes`); upgrading a Phase 2 database keeps its tasks and logs (tested).
- The client does not call the notes endpoints yet; Dexie is the source of truth until Phase 6 sync.

---

### Phase 4: Productivity Analytics & Metrics Dashboard

> **Theme**: Self-Reflection, Output Analysis & Habit Cultivation  
> **Features**:  
> 1. Feature 4.1: Productivity Analytics & Visual Metrics Dashboard  
> **User Stories Covered**: `US-ANA-01`, `US-ANA-02`, `US-ANA-03`, `US-ANA-04`

#### 1. Objectives & Scope
- Build the comprehensive Productivity Analytics dashboard aggregating data across tasks, Pomodoro sessions, and notes into an elegant Bento Grid.
- Provide high-level KPI cards, a weekly activity histogram with tooltips, and task priority distribution progress bars.
- Ensure 100% client-side dynamic calculation from local Dexie IndexedDB with zero external telemetry or network latency.

#### 2. Frontend Work Packages (`frontend/`)
- [x] **Analytics Aggregation Service (`analytics.service.ts`)**:
  - Dynamic computation signals derived from Dexie `tasks`, `pomodoroLogs`, and `notes`:
    - `totalPomodoros`: Sum of completed focus cycles across all tasks.
    - `totalFocusHours`: sum of Focus-session `durationMinutes` from `pomodoroLogs`, divided by 60, to 1 decimal place (do not assume a fixed 25 minutes).
    - `completionRate`: `(Done tasks / non-archived tasks) * 100`, shown as "Completion rate" (replaces the prototype's "Sprint Velocity").
    - `notesCount`: Count of records in `notes` table.
    - `weeklyHistogram`: Focus volume per weekday (Mon-Sun, local time) for the current week, from `pomodoroLogs`.
    - `priorityBreakdown`: Percentage share of non-archived tasks classified as High, Medium, and Low (empty state when there are none).
- [x] **Analytics Bento Components (`src/app/views/analytics/`)**:
  - `AnalyticsViewComponent`: Asymmetric Bento Grid layout (`col-span-2`, `col-span-1`).
  - `KpiCardComponent`: Level 1 Bento card featuring Geist bold metrics, semantic accent highlights (Celeste `#B2EBF2`, Lunar Yellow `#DAA520`, Aether Green `#C8E6C9`), and subtle trend indicators.
  - `WeeklyActivityChartComponent`:
    - Recessed Soft UI chart track (`shadow-soft-inset`).
    - 7 vertical weekday bars with smooth CSS height transitions (`transition-all duration-300`).
    - Rounded pillar styling (`rounded-t-lg bg-celeste dark:bg-abyssal`).
    - Tactile hover tooltips displaying exact completed Pomodoros and focus hours.
  - `PriorityDistributionComponent`:
    - Horizontal Soft UI progress tracks for High (Coral Red), Medium (Lunar Yellow), and Low (Flowing Mint) priorities.
    - Live percentage and count labels.
  - `StreakCounterComponent`: consecutive local days with at least one completed Focus session.

#### 3. Backend Work Packages (`backend/`)
- [~] **Analytics Controller (`/api/v1/analytics`)** — *dropped by default (2026-10-24): analytics are derived from synced records rather than stored; revisit only if a server-side read model is needed*:
  - `GET /api/v1/analytics/summary`: Aggregate metrics endpoint used for cloud backup and multi-device parity.
  - Optimized SQL aggregation queries summarizing weekly focus duration and completion ratios.

#### 4. Acceptance & Verification Criteria
- [x] KPI cards immediately reflect newly completed tasks or Pomodoros *(component-tested against the live database)* when navigating to the Analytics tab.
- [ ] Weekly activity chart accurately maps Monday through Sunday focus sessions with interactive tooltips. *(week math and tooltips are tested; the visual layout needs a manual check)*
- [x] Priority distribution bars accurately reflect the percentage ratios of active tasks. *(shares always sum to 100; tested)*
- [x] All metrics calculate offline without triggering external telemetry or network errors. *(a test asserts the dashboard makes zero HTTP requests)*

#### 5. Phase 4 Status

**Built (2026-10-29); pending manual browser verification** (see `docs/testing/phase-4-manual-checklist.md`). No backend work: the planned `/analytics/summary` endpoint stays dropped. Frontend: 183 passing specs (the metric calculations alone have 22 cases); build clean with strict templates.

What was built:
- **Location:** the analytics live on the **Dashboard** route (`/dashboard`; `/analytics` redirects there), in `views/dashboard/`, instead of a separate `views/analytics/` folder. `AnalyticsViewComponent` is `DashboardComponent`.
- **Metrics** (pure functions in `utils/analytics-calc.ts`, exposed as signals by `AnalyticsService`): Completed Pomodoros and Total focus time from `pomodoroLogs` Focus sessions only (hours are the sum of logged minutes, to one decimal); Completion rate = Done / non-archived tasks, shown as an em dash when there are no tasks; Notes count; the Monday to Sunday week by local day; priority shares that always add up to exactly 100 (largest-remainder rounding); the focus streak (consecutive local days, still alive but "at risk" until a session is done today); and a trend (last 7 days vs the 7 before) on the two focus cards.
- **Accessibility:** the chart's day columns are keyboard-focusable with full text labels, tooltips open on hover and on focus and close on Escape, a "View as table" switch gives the same data as a real table, and priority bars are exposed as progress bars. Every empty state has a message and a link, never `NaN` or a bare zero.

Deviations and findings:
- **Colors changed for contrast.** The plan's light-mode bars (Celeste) have only 1.22:1 contrast against their track, and the brand gold used for Medium priority has 2.09:1; graphics need 3:1. Bars now use Abyssal in both themes (4.5:1 light, 3.5:1 dark) and Medium priority uses a deeper gold (#A67C00, 3.6:1) in light mode. All text colors used on this page were measured at 5.6:1 or better.
- **Page headings:** the header no longer shows page titles, so every route now renders its own `<h1>` through a shared `PageHeader` component (Kanban, Focus Timer, Notepad, Schedule and Dashboard).
- **Completion-rate quirk (by decision):** because the rate counts non-archived tasks only, archiving finished tasks lowers it, and archiving all of them shows "—".
- Not built: past-week navigation and custom ranges (the chart shows the current week only), per-day rollups (not needed at this data size), and a server read model.

---

### Phase 5: AI Copilot & Conversational Intelligence

> **Theme**: Mindful Ambient Assistance, Natural Language & Task Decomposition  
> **Features**:  
> 1. Feature 5.1: Aether Copilot Floating Drawer & Chat Infrastructure  
> 2. Feature 5.2: Natural Language Parsing, Task Deconstruction & Mindful Coaching  
> **User Stories Covered**: `US-AI-01` to `US-AI-06`

#### 1. Objectives & Scope
- Implement the tactile, ambient Aether Copilot: floating trigger button with breathing glow state (`ring-celeste/40`), frosted glass slide-out drawer, and persistent local conversation history in Dexie.
- Implement natural language task parsing ("Prepare report tomorrow at 3pm, 2 pomodoros, high priority") with interactive card preview and one-click Kanban insertion.
- Implement smart subtask decomposition ("AI Deconstruct"), mindful focus coaching recommendations, and Notepad action item extraction.
- Build Express AI gateway (`/api/v1/ai`) with secure LLM provider integration, paired with a **single shared heuristic module** (real date/time/weekday parsing, task ranking) used offline on the client and as the server fallback.

#### 2. Frontend Work Packages (`frontend/`)
- [x] **Dexie AI Database Table**:
  - Add `aiMessages` table to `AetherLocalDB`: `id, role ('user' | 'assistant'), text, taskPreviewData, timestamp`.
- [x] **AI Service (`ai.service.ts`)**:
  - Stream/response coordinator handling `online` vs. `offline` states (`navigator.onLine`).
  - Online pathway: calls `POST /api/v1/ai/chat` and `POST /api/v1/ai/parse`.
  - Offline fallback parser: robust heuristic regex extracting title, dates (e.g. "tomorrow", "3pm", day names), pomodoros ("N pomodoros"), and priority ("high", "urgent", "low").
  - Copilot prompt actions: `parseTaskFromPrompt()`, `deconstructTask()`, `recommendNextTask()`, `extractNoteActionItems()`.
- [x] **Copilot Components (`src/app/components/copilot-drawer/`)**:
  - `CopilotTriggerComponent`: Fixed bottom-right circular button (`w-14 h-14`), raised shadow, breathing ring animation (`animate-pulse-slow`), sparkle icon.
  - `CopilotDrawerComponent`: Frosted glass sheet (`w-96`, `backdrop-blur-md bg-canvas/90`), header with online/offline badge, chat message list, quick-chip action bar.
  - `ChatMessageComponent`: Inset user bubbles vs. raised pastel Copilot cards.
  - `TaskPreviewCardComponent`: Interactive parsed task proposal card with "Add to Kanban", "Edit Before Adding", and "Dismiss" buttons.
  - `QuickChipsComponent`: Scrollable prompt pills ("Schedule tomorrow", "Focus next", "Deconstruct task").
- [x] **Cross-Module Integrations**:
  - Add "AI Deconstruct" button to `TaskSliderDrawerComponent` with interactive checklist preview and "Accept Subtasks" handler.
  - Add "AI Actions" menu to `NoteEditorComponent` ("Summarize Note", "Extract Action Items").

#### 3. Backend Work Packages (`backend/`)
- [x] **AI Gateway Configuration (`backend/src/config/ai.config.ts`)**:
  - Provider: **Gemini API** behind a provider-agnostic interface so it can be swapped. API key via environment variable, server-side only. Per-user quotas and timeouts. Every model response is validated with zod before use and never rendered as HTML.
  - **Cloud AI is opt-in** (off by default) with a clear disclosure of what is sent to a third party; with it off, only the local heuristics run.
- [x] **AI Controller & Routes (`/api/v1/ai`)**:
  - `POST /api/v1/ai/chat`: Conversational streaming or structured responses.
  - `POST /api/v1/ai/parse`: Extract structured task fields from natural language string.
  - `POST /api/v1/ai/deconstruct`: Generate 3 to 7 actionable subtasks from a title and description.
  - `POST /api/v1/ai/summarize-note`: Summarize markdown note content and extract bulleted action items.
  - Graceful fallback: If external LLM API is unavailable, backend returns structured heuristic responses.
  - All `/api/v1/ai/*` routes require `requireAuth` and per-user rate limiting.

#### 4. Acceptance & Verification Criteria
- [ ] Clicking the floating orb opens the frosted drawer *(opening, focus handling and Escape are tested; the frosted look and "without disrupting work" need a manual check)* without disrupting active work.
- [x] Typing natural language prompts generates a preview card *(component-tested end to end, including Edit before adding and Dismiss)* that creates a real Kanban task upon clicking "Add to Kanban".
- [x] "AI Deconstruct" on a task card generates granular subtasks *(tested from both the task drawer and the Copilot, with preview, deselect, rename and add/replace)* that append cleanly to the task's checklist.
- [x] Mindful focus recommendation suggests an urgent task *(ranking rule and the timer hand-off are tested)* and provides a button to jump straight into the Pomodoro timer with the task bound.
- [x] Disconnecting internet toggles the Copilot to Offline Heuristic Mode *(tested: offline switches to the local helper with an informational line, not an error alert)*, successfully parsing dates and priorities locally without error alerts.

#### 5. Phase 5 Status

**Built (2026-10-29); pending manual browser verification** (see `docs/testing/phase-5-manual-checklist.md`). Backend: 92 passing tests (45 for the AI gateway and the Gemini provider). Frontend: 385 passing specs. Verified **live against the real Gemini API** through the running server: natural-language task parsing, subtask generation and a prompt-injection attempt. The note-summary call was covered by tests only, not live.

What was built:
- **Gateway (`/api/v1/ai`):** `GET /status`, `PUT /consent`, `POST /parse-task`, `/deconstruct`, `/summarize-note`, `/chat`. Every route needs a login. A call is refused unless this user has opted in (stored server-side in `users.ai_consent_at`, migration `004`); user text only ever appears inside delimited data blocks (a forged delimiter is stripped); every answer must pass a zod schema (bounded lengths, enums, 3 to 7 subtasks, no extra fields) or the request fails with a stable code. Errors carry a machine-readable `code` (`AI_CONSENT_REQUIRED`, `AI_QUOTA_USER`, `AI_QUOTA_GLOBAL`, `AI_UNAVAILABLE`, `AI_BAD_RESPONSE`, `AI_MISCONFIGURED`, `AI_DISABLED`).
- **Cost protection (free tier, as decided):** 50 requests per user per UTC day and 200 per day across all users (both in the database), 5 per minute across all users, a 15 s timeout, bounded input and output sizes, a 60 s pause after Google reports its own limit and 10 s after an outage (requests during a pause cost no allowance and never reach Google), and a kill switch (`GEMINI_ENABLED=false`). Rejected, invalid and refused requests are not counted.
- **Local helper (the only fallback implementation):** a real natural-language task parser (weekdays, "next Friday", "in 3 days", calendar dates, times, priority words, Pomodoro counts; unclear wording such as "next month" leaves the task undated and says so), the focus ranking rule (overdue, earliest due date, priority, fewest Pomodoros left), keyword breakdowns, and a note summarizer. It answers whenever cloud AI is off, offline, out of allowance, slow or failing.
- **Copilot UI:** floating button and `Ctrl/Cmd+J`; frosted drawer with a Cloud AI / Local helper badge and the reason, persisted chat history (newest 100, per user, clearable), quick prompts, task preview cards (Add to Kanban, Edit before adding, Dismiss), a focus recommendation with a button that starts the timer on that task, and a settings panel with the opt-in switch, the data-sharing disclosure and the daily allowance. Task drawer: **AI Deconstruct**. Notepad: **Summarize**, with Insert summary and Create tasks.

Deviations and findings:
- **Model:** the default is `gemini-flash-lite-latest`. In live testing `gemini-flash-latest` took 38 s or more per call (it spends hundreds of "thinking" tokens) and the older 2.5 models are closed to new keys, while the Flash-Lite models answer in about 1.5 s with correct results. The model is configurable through `GEMINI_MODEL`.
- **Fallback location (changed from the decision log):** the server does not carry a second copy of the heuristics. It returns a typed error and the browser falls back to its single local module, so the two cannot diverge by construction.
- **Real-model quirk found only live:** the model answered the time as `"15:00:00"`; the gateway now accepts and trims it. A provider-level cooldown was added after a live `429`.
- **Free-tier privacy:** the settings panel states that Google may use free-tier content to improve its products. The defaults for the shared limits are conservative guesses; check the real limits in Google AI Studio.
- Not built: streaming (replies appear when complete, as decided), languages other than English, a model-quality evaluation set, and quota numbers tuned to your key's real limits.

---

### Phase 6: Cloud Synchronization Engine, Hardening & Production Release

> **Theme**: Multi-Device Parity, Conflict Resolution, Accessibility & Production Readiness  
> **Features**:  
> 1. Feature 6.1: Bi-Directional Delta Sync Service & Offline Queue  
> 2. Feature 6.2: System Hardening, WCAG AA/AAA Audit & Production Verification  
> **User Stories Covered**: Core Arch, Cross-PRD Sync & Performance Standards

#### 1. Objectives & Scope
- Implement the background bi-directional delta synchronization service syncing local Dexie mutations with the Express/PostgreSQL API.
- Support offline dirty mutation queuing, automatic reconnection sync, and timestamp-based conflict resolution (last-write-wins).
- Conduct comprehensive cross-browser validation, accessibility (WCAG AA/AAA) contrast verification, 60fps performance profiling, and production builds (`npm run build`).

#### 2. Frontend Work Packages (`frontend/`)
- [ ] **Sync Queue & Service (`sync.service.ts`)**:
  - Add `syncQueue` table to `AetherLocalDB`: `id, entityType ('task' | 'note' | 'pomodoro'), entityId, operation ('CREATE' | 'UPDATE' | 'DELETE'), payload, timestamp`.
  - Dexie hooks / change tracking: automatically record un-synced mutations to `syncQueue`.
  - Background sync loop: triggers when online (`window.addEventListener('online')`) and at periodic intervals.
  - Reconciliation: pushes pending local mutations to backend, pulls remote changes updated since `lastSyncTimestamp`, and resolves conflicts.
  - Deletes are soft (`deletedAt` tombstones) so `pull` can deliver them to other devices. Conflict resolution treats the server-assigned `updated_at` as authoritative (client clocks are not trusted).
  - Header sync status indicator: subtle animated cloud dot (Synced, Syncing, Offline Cached).
- [ ] **Accessibility & Performance Audit**:
  - Verify WCAG AA/AAA contrast on all text against Vapor Grey (`#E0F2F1`) and Midnight Nebula (`#191970`).
  - Verify keyboard navigation, ARIA labels on all modal triggers, drawers, and form controls.
  - Ensure zero layout shifts (CLS < 0.1) and instant 60fps animations on Bento card hover and drag-and-drop.

#### 3. Backend Work Packages (`backend/`)
- [ ] **Sync Controller & Batch Endpoints (`/api/v1/sync`)**:
  - `POST /api/v1/sync/push`: Ingest batch delta array of mutations within a single database transaction.
  - `GET /api/v1/sync/pull?since={timestamp}`: Query records created, updated or soft-deleted across all entities after given timestamp.
- [ ] **Production Optimization**:
  - Database indexing on `(user_id, updated_at)` across `tasks`, `notes`, `pomodoro_logs`.
  - Rate limiting: auth routes done in Phase 1; extend to AI and sync endpoints (`express-rate-limit`).
  - Health check endpoint `GET /api/health` verifying database pool connectivity.

#### 4. Acceptance & Verification Criteria
- [ ] Changes made while completely offline remain queued in IndexedDB and synchronize cleanly to PostgreSQL when connection is restored.
- [ ] Production bundles for both frontend (`ng build`) and backend (`tsc`) compile with zero errors and zero type warnings.
- [ ] Docker Compose environment orchestrates clean startup and teardown.

---

## 3a. Decisions Log (2026-10-24)

Outcome of the feature gap analyses (`docs/features/*/*-gap-analysis.md`). Items marked *default* were not put to a vote and follow the recommended option.

| Area | Decision | Applies in |
| :--- | :--- | :--- |
| Token storage | Refresh token in httpOnly `SameSite=Strict` cookie; access token in memory; profile cached in `localStorage` | Phase 1 (done) |
| Auth hardening | Rate limiting, `helmet`, atomic rotation with duplicate grace window, expired-token purge, Origin check on refresh/logout | Phase 1 (done) |
| Theme toggle | Single icon button with `aria-label` is canonical; sidebar collapse state persists (*default*) | Phase 1 (done) |
| Archive | Restorable; manual button plus automatic after 30 days; Archived Tasks modal restores or purges | Phase 2 |
| Card order | Persistent per-column `position`; keyboard/touch alternative to drag-and-drop required | Phase 2 |
| Seed data | New accounts start empty; optional "Load sample data" action | Phase 2 |
| Timer modes | Focus, Short Break, Long Break (after every 4th Focus); durations user-configurable | Phase 2 |
| Chime | Prototype three-note chord 528/1056/1584 Hz | Phase 2 |
| Countdown | Absolute-end-timestamp based, not tick counting | Phase 2 |
| Local data | Per-user Dexie database; client-generated UUIDs; `updatedAt`/`deletedAt` on synced records; `pomodoroLogs` store | Phase 2+ |
| Time model | Floating local date plus optional time (no time zone); Monday week start | Phase 2/3 |
| Markdown | Strict sanitized GFM: no raw HTML, no remote images, read-only checkboxes | Phase 3 |
| Notes limits | Larger JSON limit on note/sync routes; documented max note size | Phase 3 |
| Analytics | Logs-based; local day; Mon-Sun; "Completion rate"; streak = consecutive days with a completed Focus; no `/analytics/summary` endpoint | Phase 4 |
| AI provider | Gemini behind a provider-agnostic interface | Phase 5 |
| AI privacy | Cloud AI opt-in with disclosure; one shared heuristic module; auth plus rate limit on all AI routes | Phase 5 |
| AI model and fallback | `gemini-flash-lite-latest` by default (fast; configurable); the local helper lives only in the browser and the server returns typed errors | Phase 5 (done) |
| AI cost protection | Free tier: 50/user/day, 200 shared/day, 5/min shared, cooldown after provider limits, kill switch | Phase 5 (done) |
| Sync conflicts | Server-assigned `updated_at` is authoritative | Phase 6 |
| Keyboard shortcuts | Shortcuts service and global search added to Phase 2 scope; Ctrl+J with Copilot in Phase 5 (*default*) | Phase 2/5 |

---

## 4. Cross-Feature Traceability Matrix

| Feature Module | Requirement Spec Document | User Stories | Target Phase |
| :--- | :--- | :--- | :--- |
| **Theme & App Shell** | [brand.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/brand.md) · [design-system.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/design/design-system.md) | `US-AUTH-01` to `US-AUTH-03` (`US-AUTH-04` in Phase 2) | **Phase 1** |
| **Auth & Express Core** | [auth-and-account-requirements.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/auth-and-account/auth-and-account-requirements.md) | `US-AUTH-05` to `US-AUTH-09` | **Phase 1** |
| **Kanban Board** | [kanban-requirements.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/kanban/kanban-requirements.md) | `US-KAN-01` to `US-KAN-09` | **Phase 2** |
| **Pomodoro Focus Timer** | [pomodoro-requirements.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/pomodoro/pomodoro-requirements.md) | `US-POM-01` to `US-POM-05` | **Phase 2** |
| **Markdown Notepad** | [notepad-requirements.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/notepad/notepad-requirements.md) | `US-NOT-01` to `US-NOT-04` | **Phase 3** |
| **Calendar Scheduling** | [calendar-requirements.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/calendar/calendar-requirements.md) | `US-CAL-01` to `US-CAL-05` | **Phase 3** |
| **Productivity Analytics** | [analytics-requirements.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/analytics/analytics-requirements.md) | `US-ANA-01` to `US-ANA-04` | **Phase 4** |
| **Aether AI Copilot** | [ai-conversational-requirements.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/ai-conversational/ai-conversational-requirements.md) | `US-AI-01` to `US-AI-06` | **Phase 5** |
| **Cloud Synchronization** | [AGENTS.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/AGENTS.md) | Multi-Device Offline Sync | **Phase 6** |

---

## 5. Execution Rules & Operating Guardrails

1. **Strict Plan Compliance**: Only work on tasks defined within the active phase. Do not begin downstream phase features until all acceptance criteria of the current phase pass.
2. **No Spinner Delay**: Keep all client interactions instantaneous via Dexie.js `liveQuery`. Background sync must never block UI responsiveness.
3. **Design System Adherence**: Avoid ad-hoc colors or plain CSS values. Always consume defined Tailwind tokens and CSS variables (`bg-canvas`, `bg-surface`, `text-primary`, `shadow-soft-sm`, etc.).
4. **Verification Gate**: At the end of each phase, execute the verification tests and ensure both frontend and backend build cleanly without warnings before progressing.
