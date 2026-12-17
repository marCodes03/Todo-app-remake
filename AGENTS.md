# Agent Instructions: Aether Productivity Suite

You are the lead software engineer and architect responsible for building and maintaining the **Aether Productivity Suite**—a tactile, high-performance, offline-first productivity application integrating Kanban task management, Pomodoro focus tracking, Notepad, Calendar, and Analytics.

---

## 1. Core Technology Stack & Tooling

The application is structured as a full-stack solution with distinct **frontend** and **backend** codebases:

### Frontend
- **Framework**: Angular (latest version) with **Standalone Components** by default (no NgModules).
- **Reactivity & State**: Angular Signals (`signal()`, `computed()`, `effect()`) and RxJS interop.
- **Local Persistence & Offline Cache**: **Dexie.js** (`IndexedDB`) with local database name `AetherLocalDB`.
- **Styling**: **Tailwind CSS** configured with custom tokens, CSS variables, and utility classes matching [brand.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/brand.md).
- **Typography**: Geist (primary display & body) with Inter / system sans-serif fallback.
- **Package Manager & CLI**: `npm` and Angular CLI (`ng generate component`, etc.).

### Backend
- **Runtime & Framework**: Node.js with **Express.js** and TypeScript.
- **Database**: **PostgreSQL** for central relational persistence, multi-device synchronization, and user account management.
- **Authentication**: JWT (JSON Web Tokens) with secure password hashing (`bcrypt`), bearer token authorization, and refresh token rotation.
- **Containerization**: Docker Compose (`docker-compose.yml`) for local PostgreSQL database orchestration.
- **API Standard**: RESTful JSON API organized under `/api/v1` routes with centralized error handling.

---

## 2. Repository & Folder Architecture

The repository strictly separates frontend and backend into dedicated top-level directories:

```
Todo-app-remake/
├── frontend/                          # Angular client application
│   ├── src/
│   │   ├── app/
│   │   │   ├── models/                # TypeScript interfaces, types, DTOs
│   │   │   │   ├── task.model.ts
│   │   │   │   ├── pomodoro.model.ts
│   │   │   │   ├── note.model.ts
│   │   │   │   └── user.model.ts
│   │   │   ├── services/              # Data access, Dexie, API clients, sync
│   │   │   │   ├── db/
│   │   │   │   │   └── aether-db.service.ts   # Dexie instance & schema initialization
│   │   │   │   ├── api/               # HTTP client services for Express backend endpoints
│   │   │   │   ├── sync.service.ts    # Bi-directional sync between Dexie & PostgreSQL API
│   │   │   │   ├── task.service.ts    # Task CRUD, signal synchronization
│   │   │   │   ├── pomodoro.service.ts# Focus session timer & history
│   │   │   │   ├── ai.service.ts      # Copilot streaming & natural language task parser
│   │   │   │   └── theme.service.ts   # Dynamic theme & dark/light mode switching
│   │   │   ├── components/            # Reusable UI widgets & Bento components
│   │   │   │   ├── ui/                # Buttons, sliders, badges, modals, drawers, tooltips
│   │   │   │   ├── task-card/         # Bento card component
│   │   │   │   ├── timer-dial/        # Pomodoro circular visual dial
│   │   │   │   └── copilot-drawer/    # Floating AI assistant drawer & chat stream
│   │   │   ├── views/                 # High-level route views / pages
│   │   │   │   ├── kanban/            # Kanban board view
│   │   │   │   ├── pomodoro/          # Dedicated focus timer view
│   │   │   │   ├── notepad/           # Notes & markdown editor view
│   │   │   │   ├── calendar/          # Calendar & schedule view
│   │   │   │   └── analytics/         # KPI metrics & activity chart view
│   │   │   ├── app.component.ts
│   │   │   ├── app.config.ts
│   │   │   └── app.routes.ts
│   │   ├── assets/
│   │   └── styles.css                 # Global CSS variables, Soft UI elevation shadows, Tailwind directives
│   ├── package.json
│   ├── .postcssrc.json            # Tailwind v4 (CSS-first); tokens live in src/styles.css via @theme
│   └── tsconfig.json
│
├── backend/                           # Express.js + PostgreSQL backend service
│   ├── src/
│   │   ├── config/                    # Environment variables, database configuration
│   │   ├── db/                        # PostgreSQL connection pool / client and numbered SQL migrations
│   │   │   ├── pool.ts                # Database pool initialization
│   │   │   ├── migrate.ts             # Migration runner (npm run db:migrate)
│   │   │   └── migrations/            # Numbered SQL files (001_init.sql, ...)
│   │   ├── models/                    # Data models, DTOs, request validation schemas
│   │   ├── controllers/               # Express route handlers
│   │   │   ├── auth.controller.ts
│   │   │   ├── task.controller.ts
│   │   │   ├── pomodoro.controller.ts
│   │   │   ├── calendar.controller.ts
│   │   │   ├── note.controller.ts
│   │   │   └── ai.controller.ts
│   │   ├── routes/                    # Express routing tables (/api/v1/...)
│   │   │   └── index.ts
│   │   ├── middlewares/               # auth.middleware.ts, error.middleware.ts, cors
│   │   ├── services/                  # Business logic, sync verification, user auth
│   │   └── index.ts                   # Express server entry point & listener
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
│
├── docker-compose.yml                 # Local PostgreSQL container service
├── docs/                              # Feature requirements & Design System
│   ├── design/
│   │   └── design-system.md           # Tokens, Bento layout & Soft UI specs
│   └── features/                      # PRD specifications
├── brand.md                           # Brand identity, Bento Grid & Soft UI system, colors
└── AGENTS.md                          # Agent instructions (this file)
```

---

## 3. State Management, Offline-First & Backend Sync

Aether operates on an **offline-first, zero spinner lag** architecture with cloud synchronization:

### 3.1 Client-Side Local Persistence (Dexie.js)
1. **Local Database**: IndexedDB initialized via Dexie under `AetherLocalDB`.
2. **Signals via `liveQuery`**: State synchronization between IndexedDB and the UI utilizes Dexie's `liveQuery` converted to Angular Signals:
   ```typescript
   import { toSignal } from '@angular/core/rxjs-interop';
   import { liveQuery } from 'dexie';

   // In service:
   tasks = toSignal(liveQuery(() => this.db.tasks.toArray()), { initialValue: [] });
   ```
3. **Instant Optimistic CRUD**: All create, update, and delete actions write immediately to Dexie. Because of `liveQuery`, UI signals update reactively without spinner delay or blocking on network latency.

### 3.2 Backend Synchronization (Express.js & PostgreSQL)
1. **REST API Under `/api/v1`**:
   - `/api/v1/auth`: Sign up, Login, Token Refresh, Password modification.
   - `/api/v1/tasks`: Task CRUD and batch delta synchronization.
   - `/api/v1/pomodoros`: Pomodoro focus log entries and metrics.
   - `/api/v1/calendar`: Calendar event sync.
   - `/api/v1/notes`: Notepad entries and markdown document sync.
   - `/api/v1/ai`: Copilot natural language processing, subtask generation, and chat stream.
2. **Synchronization Strategy**:
   - The frontend `sync.service.ts` tracks mutations (using timestamp / dirty flags) and pushes deltas to the Express backend in the background when online.
   - If offline, mutations remain queued in Dexie and sync cleanly upon reconnection.
3. **Security**: All non-public backend routes require valid JWT tokens verified by `auth.middleware.ts`.

---

## 4. Design System & Styling Rules

All UI implementations must strictly embody the design philosophy defined in [brand.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/brand.md) and the comprehensive component blueprints in [docs/design/design-system.md](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/design/design-system.md).

### Visual Aesthetics:
- **Bento Box Grid Architecture**: Content and views are organized into modular, autonomous rectangular cards of varying proportions (`col-span-1`, `col-span-2`, `col-span-3`, `row-span-1`, `row-span-2`) with generous padding, clean visual rhythm, and rounded corners (`rounded-2xl` / `rounded-3xl`).
- **Soft UI Evolution (Functional Elevation)**: Replaces outdated, puffy neumorphic clay with multi-layered diffuse drop shadows that communicate functional elevation (Level 0 canvas, Level 1 bento cards, Level 2 hover/action, Level 3 floating modals). Every card features a crisp hairline border (`border border-card`) guaranteeing WCAG AA/AAA contrast.
- **Calm & Pastel Gradients**: Soothing ambient backdrops and gentle pastel blends (Vapor Grey `#E0F2F1`, Celeste Blue `#B2EBF2`, Flowing Mint `#B2DFDB` in Light Mode; Midnight Nebula `#191970` into deep Abyssal Stream `#008080` and Lunar Gold `#DAA520` in Dark Mode) creating an unhurried, mindful focus atmosphere.
- **Micro-Animations & Fluid Feedback**: Bento cards subtly elevate on hover (`hover:-translate-y-0.5 hover:shadow-soft-md transition-all duration-200`), buttons offer physical tactile spring compression (`active:scale-[0.98]`), and progress rings transition with liquid ease.
- **Frosted Glassmorphism**: Translucent overlays (`backdrop-blur-md`, subtle border sheen) for floating drawers, modals, tooltips, and sticky headers.
- **AI & Conversational Integration**: Tactile conversational copilot touchpoints (dedicated bento assistant cells, floating drawers, natural language task parsing) embedded smoothly into the workspace with gentle breathing glow states (`ring-celeste/40` or `ring-abyssal/50`).
- **Dynamic Theming Support**:
  - The application supports theme switching and dynamic themes (Light Mode with `#E0F2F1` base, Dark Mode with `#191970` base).
  - Even as theme palettes evolve or are customized by the user, **all styling rules, elevation levels, and contrast requirements must remain grounded in `brand.md` and `docs/design/design-system.md`**.
  - Always use semantic CSS variables and Tailwind tokens (`bg-canvas`, `bg-surface`, `bg-surfaceInset`, `text-primary`, `shadow-soft-sm`, `shadow-soft-md`, `border-cardBorder`) rather than hardcoded ad-hoc values.

---

## 5. Development Workflow & Agent Operating Rules

When receiving a user request or building features:

### Rule 1: Strict PRD & Requirements Alignment
- Before implementing or editing code for any feature, review the relevant requirements document in [docs/features/](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features):
  - [Kanban](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/kanban/kanban-requirements.md)
  - [Pomodoro](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/pomodoro/pomodoro-requirements.md)
  - [Analytics](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/analytics/analytics-requirements.md)
  - [Notepad](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/notepad/notepad-requirements.md)
  - [Calendar](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/calendar/calendar-requirements.md)
  - [Auth & Account](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/auth-and-account/auth-and-account-requirements.md)
  - [AI & Conversational](file:///c:/Users/ETI/source/repos/Todo-app-remake/docs/features/ai-conversational/ai-conversational-requirements.md)
- Verify that every User Story ID and Acceptance Criteria item is satisfied before declaring a task complete.

### Rule 2: Standalone & Modular Angular Standards
- Generate components, directives, and pipes as standalone (`standalone: true`).
- Use modern Angular control flow syntax (`@if`, `@for`, `@switch`) instead of structural directives (`*ngIf`, `*ngFor`).
- Prefer inject-based dependency injection (`inject(TaskService)`) over constructor parameter injection.

### Rule 3: Robust Express.js & PostgreSQL Standards
- Organize backend code into clear layers: Routes -> Middlewares -> Controllers -> Services -> Database.
- Always use parameterized queries (or a typed query builder) to prevent SQL injection vulnerabilities.
- Handle errors centrally through `error.middleware.ts` returning standard `{ success: false, message, status }` JSON envelopes.

### Rule 4: Self-Annealing Error Resolution
- When diagnosing errors or build failures:
  1. Inspect the stack trace to determine whether the issue originates in the **frontend** (component, signal binding, or Dexie service) or **backend** (Express route, controller, middleware, or PostgreSQL query).
  2. Fix the issue at its root cause without creating workarounds or breaking offline functionality.
  3. Verify builds (`npm run build`) in both `frontend/` and `backend/` run cleanly without TypeScript or lint warnings.

---

## 6. Common Commands

### Database (Docker)
```bash
# Start local PostgreSQL container
docker-compose up -d

# Stop PostgreSQL container
docker-compose down
```

### Backend (`backend/`)
```bash
# Install backend dependencies
cd backend && npm install

# Run backend development server (with hot reload)
npm run dev

# Build backend for production
npm run build

# Run database migrations / seed
npm run db:migrate
```

### Frontend (`frontend/`)
```bash
# Install frontend dependencies
cd frontend && npm install

# Start frontend development server
npm start

# Build frontend production bundle
npm run build

# Run frontend tests
npm test
```
