# Feature Requirements: Kanban Board & Task Management

> **Status note:** This document describes the feature as implemented in the prototype (`docs/design/prototype/`) today (a single-page vanilla HTML/CSS/JS demo, in-memory state, seeded sample data). Items that exist only in the original architecture plan (Dexie/IndexedDB persistence, archived-task review/restore, automated 30-day archiving) are called out explicitly as **not yet implemented** rather than described as current behavior. See `AGENTS.md` and `implementation.md` for the longer-term plan.

## 1. Feature Overview
The **Kanban Board & Task Management** feature is the central operational hub of the Aether Productivity Suite. In the current prototype it provides a tactile, Soft UI board (`prototype/index.html` / `app.js`) to organize tasks through their lifecycle — creation, drag-and-drop status changes, subtask checklists, and Pomodoro-budget tracking — all held in an in-memory JavaScript object (`state.tasks`) that resets on page reload.

---

## 2. User Stories & Acceptance Criteria

### User Story 1: Visualizing Workflow Columns (To Do, In Progress, Done)
**ID:** `US-KAN-01`
**As a** focused professional
**I want to** view my tasks organized across standard workflow columns ("To Do", "In Progress", "Done")
**So that** I have instant clarity over what needs attention, what is currently underway, and what has been finished.

#### Acceptance Criteria
1. The board displays three columns: **To Do** (`TODO`), **In Progress** (`IN_PROGRESS`), **Done** (`DONE`).
2. Each column header shows the column name and a live count of tasks currently in that column, computed from `state.tasks` on every render.
3. If a column has zero tasks (after filters/search are applied), a dashed-border placeholder is rendered ("Drag cards here or click + to add", or "No matching tasks" while a search is active).
4. A task card in the "Done" column renders its title with a strike-through while keeping it legible.

---

### User Story 2: Task Creation with Priority, Estimated Focus, and Deadlines
**ID:** `US-KAN-02`
**As a** productivity enthusiast
**I want to** create a new task with a title, description, priority rating, estimated Pomodoro focus cycles, and deadline
**So that** I can budget my daily energy and ensure deadlines are met.

#### Acceptance Criteria
1. Clicking "Add Task" (header), "New Task" (Kanban toolbar), or a column's quick-add `+` opens the Task Modal with blank fields (quick-add pre-fills the target column's status).
2. The title field is `required`; the browser's native form validation blocks submission of an empty title.
3. The user can specify Description (multiline), Priority (`HIGH`/`MEDIUM`/`LOW`, default `MEDIUM`), Initial Status, Estimated Pomodoros (number input, min `1`, max `20`, default `2`), and Target End Date (native `<input type="date">`).
4. Saving appends the new task to `state.tasks` in memory and re-renders the Kanban board, Bento dashboard, and Analytics view. A confirmation toast ("Task created") is shown.
5. **Not yet implemented:** persistence to IndexedDB/Dexie — a page refresh loses all created/edited tasks and restores the original seed data.

---

### User Story 3: Drag-and-Drop Task Status Transition
**ID:** `US-KAN-03`
**As an** interactive user
**I want to** drag task cards between columns (To Do, In Progress, Done)
**So that** I can update my progress effortlessly without opening forms.

#### Acceptance Criteria
1. Task cards are `draggable="true"` and show a grab cursor on hover (`grabbing` while dragging).
2. `dragstart` attaches the task's ID to the `DataTransfer` payload; the dragged card gets a reduced-opacity `dragging` style.
3. Dragging over a column highlights it (`dragover`/`dragleave`); dropping (`drop`) updates that task's `status` to the target column and re-renders the board, dashboard, and analytics, with a confirmation toast.
4. Each column's drop-zone listeners are bound exactly once at startup, not re-bound on every render — this was a real bug in an earlier build (duplicate listeners stacking up and firing a single drop multiple times) and is now fixed.
5. **Not yet implemented:** automatically stamping a `completedDate` on drop into `DONE`, or clearing it when moved back out — the prototype has no archiving logic yet (see US-KAN-07 below).

---

### User Story 4: Task Detail Slide-Over Drawer
**ID:** `US-KAN-04`
**As a** user reviewing task specifics
**I want to** click any task card to reveal a slide-over drawer from the right screen edge
**So that** I can examine detailed descriptions, Pomodoro progress, subtasks, and deadlines without navigating away.

#### Acceptance Criteria
1. Clicking a task card (outside its action buttons) opens the Task Detail Drawer, sliding in from the right with a backdrop blur.
2. The drawer is marked up as `role="dialog" aria-modal="true"`; opening it moves focus to the close button and closing it returns focus to whatever was focused before, so keyboard and screen-reader users aren't dropped into empty space.
3. Clicking the close button or pressing `Escape` dismisses the drawer.
4. The drawer shows: priority badge, status `<select>` (editable in place), title, description, Pomodoro budget (`completed / estimated`, with a manual `+1` button and a "Focus" button that binds the timer and starts it), due date, and a subtasks checklist with progress bar.
5. Footer actions: "Edit Details" (opens the Task Modal pre-filled) and "Delete" (opens the delete-confirmation modal).

---

### User Story 5: Subtask Checklist Management
**ID:** `US-KAN-05`
**As a** project planner
**I want to** decompose complex tasks into granular subtask checklist items
**So that** I can track incremental progress within a single task card.

#### Acceptance Criteria
1. From the Task Detail Drawer, the user can add a new subtask via the "+ Add a new subtask" input (Enter or the Add button) and remove any subtask via its `x` button.
2. Each subtask's checkbox is a custom control (`role="checkbox"`, keyboard-operable with Enter/Space, `aria-checked` reflecting state) — not a native `<input>` — because it needed Soft UI styling the native control can't take.
3. The task card shows a subtask progress badge (e.g. `3/5`) when subtasks exist; the drawer shows the same count plus a progress bar.
4. Toggling a subtask's completion immediately recalculates the progress bar/badge and re-renders the Kanban board.
5. An "AI Deconstruct" button generates 3–4 subtasks from a small set of keyword-matched templates (schema/database, auth/JWT, UI/component, or a generic fallback) based on the task title — see the AI & Conversational requirements doc for what this does and doesn't do.

---

### User Story 6: Task Deletion with Confirmation Modal
**ID:** `US-KAN-06`
**As a** user decluttering my board
**I want to** be prompted with a confirmation modal before deleting any task
**So that** I do not accidentally lose tasks and subtasks due to a misclick.

#### Acceptance Criteria
1. Clicking "Delete" (on a card or in the detail drawer) does not delete immediately — it opens a centered confirmation modal naming the task.
2. "Cancel" dismisses the modal and leaves the task untouched; focus returns to whatever triggered the prompt.
3. Confirming removes the task from `state.tasks`, closes the detail drawer if it was open, re-renders all views, and shows a "Task deleted successfully" toast.

---

### User Story 7: Archiving Completed Tasks
**ID:** `US-KAN-07`
**As a** user decluttering the Done column
**I want to** clear out finished tasks
**So that** my "Done" column stays manageable.

#### Acceptance Criteria (current prototype behavior)
1. The "Archive Completed Tasks" button in the Done column header removes all `DONE` tasks from the board in one click, with a confirmation toast stating how many were archived (or a toast saying there's nothing to archive).
2. "Archiving" here means permanent removal from the in-memory list — there is **no archive store to restore from**, since there is no persistence layer yet.

#### Deferred to a future build (not in the prototype)
- Automatic time-based archiving (e.g. "30 days after completion") — requires a real `completedDate` and a persistence layer to survive reloads.
- A dedicated "Archived Tasks" review modal with restore/permanent-delete actions.

---

### User Story 8: Local-First Offline Persistence
**ID:** `US-KAN-08`
**As a** privacy-conscious or mobile user
**I want** all tasks, subtasks, and board state stored locally
**So that** the application works offline with zero data loss across sessions.

#### Current prototype behavior
1. All task/subtask state lives in a single in-memory JavaScript object for the lifetime of the browser tab. It is **not** persisted anywhere.
2. Reloading the page, or opening the app in a new tab, resets everything back to the five seeded demo tasks defined in `app.js`.
3. Only the theme preference (light/dark) is persisted, via `localStorage`.

#### Deferred to a future build
- Dexie/IndexedDB-backed storage (`AetherLocalDB`) so tasks genuinely survive reloads and work offline, as originally planned in `AGENTS.md`.
- Any server-side sync (Express/PostgreSQL) is further out still and is not assumed by this document.

---

## 3. Data Model (current prototype shape)
```js
// state.tasks[] — plain JS objects, no persistence
{
  id: 'task-1',               // string, generated as `task-${Date.now()}` for new tasks
  title: 'string',
  description: 'string',
  priority: 'HIGH' | 'MEDIUM' | 'LOW',
  status: 'TODO' | 'IN_PROGRESS' | 'DONE',
  estPomodoros: number,
  completedPomodoros: number,
  dueDate: 'YYYY-MM-DD',
  subtasks: [{ id: 'string', title: 'string', completed: boolean }]
}
```
The `LocalTask` / Dexie schema in the original plan (with `createdDate`, `completedDate`, `archived`, etc.) is a target for a future persistence layer, not a description of what exists today.

---

## 4. UI/UX Guidelines
Follow `brand.md` and `docs/design/design-system.md`: **Soft UI**, not neumorphism — multi-layered diffuse drop shadows (`shadow-soft-sm/md/lg/inset`), not the puffy dual-shadow "clay" look. Bento-grid cards, `rounded-2xl`/`rounded-3xl` corners, hairline borders, and the Vapor Grey / Celeste / Mint (light) or Midnight Nebula / Abyssal / Lunar Gold (dark) palette throughout.

## 5. Stories and amendments for the Angular build (added 2026-10-24)

### Amendments
- **US-KAN-02:** default estimated Pomodoros is **2** (range 1 to 20; the SQL default matches). Title at most 255 characters; description at most 5,000 characters (default). An optional due *time* is allowed; a date without a time is all-day. Status and priority are constrained to the known values on the server.
- **US-KAN-03:** cards have a persistent `position` within each column; dragging reorders within and across columns. Every status change must also be possible **without dragging** (a "Move to..." control on the card and in the drawer, usable by keyboard and touch), with moves announced through a polite live region. Dropping into Done stamps `completedDate`; moving out clears it.
- **US-KAN-07:** archiving is **restorable**. A manual "Archive completed" button archives Done tasks; tasks Done for more than 30 days are archived automatically when the app loads. The Archived Tasks modal (opened from the account menu) restores a task to Done or deletes it permanently.
- **US-KAN-08:** storage is Dexie, one database per user (`AetherLocalDB_<userId>`). New accounts start **empty**; an onboarding "Load sample data" action adds the demo tasks. Task IDs are client-generated UUIDs; records carry `updatedAt` and a `deletedAt` tombstone for sync.

### User Story 9: Search, filter and overdue state
**ID:** `US-KAN-09` · **As a** user with many tasks **I want to** narrow the board **so that** I can find work quickly.
1. The global search box filters cards by title and description as the user types; `Escape` clears it. Columns show a "No matching tasks" empty state.
2. A priority filter (All, High, Medium, Low) combines with search.
3. A task whose due date is before today and that is not Done shows an overdue indicator that is not conveyed by color alone.

### User Story 10: Delete safety
**ID:** `US-KAN-10` · **As a** user **I want to** undo an accidental delete **so that** a misclick is recoverable.
1. After confirming a delete, a toast offers "Undo" for several seconds (the task is soft-deleted via `deletedAt` and only purged later).
