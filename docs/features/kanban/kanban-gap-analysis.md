# Gap Analysis: Kanban Board & Task Management

> **As of 2026-10-24.** Baselines: **(P)** prototype as described in `kanban-requirements.md`, **(A)** plan in `implementation.md` Phase 2, **(B)** real Angular + Express build.
> **Status legend:** Done, Partial, Missing, Conflict.

## 1. Summary

The Kanban board exists **only in the prototype**. In the real build, the route `/kanban` is a placeholder page and there are no task tables, endpoints, Dexie stores, or components. All eight stories are therefore *Missing* in (B). The larger risks are decisions and contradictions in the requirements: archiving semantics, task ordering, accessibility of drag-and-drop, and data model differences between prototype, plan and SQL.

## 2. Requirement-by-requirement

| ID | Requirement | Prototype (P) | Plan (A) | Real build (B) | Gap / action |
|---|---|---|---|---|---|
| US-KAN-01 | Three columns, live counts, empty states, strike-through Done | Done | Phase 2 `KanbanBoard/Column` | Missing | Build with `computed()` counts. Empty-state copy differs when a search is active; carry that over. |
| US-KAN-02 | Create task: title, description, priority, status, est. pomodoros (1 to 20), due date | Done (native validation, no max lengths) | Phase 2 `createTask`; SQL has `due_time`, `estimated_pomodoros DEFAULT 1` | Missing | Conflict: prototype default is **2** pomodoros, SQL default is **1**. SQL has `due_time` but the form only has a date. No length limits (title is `VARCHAR(255)` in SQL). Status/priority are free `VARCHAR` with no `CHECK` constraint. Need client and server validation. |
| US-KAN-03 | Drag-and-drop between columns | Done (native HTML5 DnD) | Phase 2 | Missing | Native DnD has **no keyboard alternative** and does not work on touch screens (WCAG 2.2 SC 2.5.7 requires a non-drag alternative). Add a status control or "Move to..." menu. Prototype AC5 (stamp `completedDate` on drop into Done, clear on leave) is not in the prototype but is required by the plan. |
| US-KAN-04 | Detail slide-over drawer | Done (`role=dialog`, focus restore, Esc) | Phase 2 `TaskSliderDrawer` (details + edit modes) | Missing | Plan adds an edit mode inside the drawer; prototype uses a separate modal. Pick one. Reuse the modal focus-trap pattern from `change-password-modal`. Remember the `backdrop-filter` containing-block gotcha (render outside the header). |
| US-KAN-05 | Subtask checklist (add, remove, toggle, progress) | Done (custom `role=checkbox`) | Phase 2 `SubtaskChecklist` | Missing | No rename/edit and no reorder, although SQL has `order_index`. "AI Deconstruct" depends on Phase 5. |
| US-KAN-06 | Delete with confirmation | Done | Phase 2 `DeleteConfirmModal` | Missing | No undo. With sync (Phase 6), delete must be a soft delete (`deleted_at`) so other devices learn of it. |
| US-KAN-07 | Archive completed tasks | **Partial**: button permanently *removes* all Done tasks | Phase 2: `archived` flag, 30-day auto-archive, Archived modal with restore and purge | Missing | **Conflict.** The prototype's "archive" is a hard delete; the plan's archive is restorable. Decide: manual archive button, auto-archive only, or both. Auto-archive "on application load" will not run for a user who never reopens the app; define behavior. Profile menu's "Archived Tasks" item is already a disabled placeholder waiting for this. |
| US-KAN-08 | Local-first offline persistence | Missing (in-memory) | Phase 2 Dexie `AetherLocalDB` | Missing (Dexie installed, no schema) | Database must be per user (`AetherLocalDB_<userId>`). "Demo seed data on first initialization" (plan) conflicts with real accounts: a new real user would see fake tasks. Decide: seed only in a demo mode, or offer "load sample data". |

## 3. Gaps in the requirements themselves

1. **Missing `US-KAN-09`.** `implementation.md` covers `US-KAN-01` to `US-KAN-09`; this doc defines only 01 to 08. Either a story was dropped (candidates: search/filter, priority filter, sorting) or the plan range is wrong.
2. **Three data models.** Prototype: `status`, `priority`, `estPomodoros`, `completedPomodoros`, `dueDate`. Plan Dexie: `statusCode`, `priorityCode`, `createdDate`, `completedDate`, `archived`. SQL: `status_code`, `priority_code`, `estimated_pomodoros`, `due_date` + `due_time`. Define one canonical model and a mapping.
3. **No ordering inside a column.** There is no `position`/`order` field anywhere, so dragging a card to a specific spot cannot persist and column order will be arbitrary (probably creation time). Needed for a usable board.
4. **Search and filters** are used in the prototype (empty-state text, `US-AUTH-04`) but have no requirement here.
5. **Auto-flip rule is odd.** `US-POM-02` moves a task from TODO to IN_PROGRESS when it *meets its estimate*, which reads backwards (starting work would be the natural trigger). Confirm intent.
6. **Overdue behavior** is unspecified (visual state, sorting, notifications).
7. **IDs:** prototype uses `task-${Date.now()}` (collision-prone); Phase 6 sync needs client-generated UUIDs.
8. **Limits unspecified:** max tasks, max subtasks per task, max description length.

## 4. Technical and non-functional gaps

- **Backend:** no `tasks`/`subtasks` migration yet (plan SQL needs `deleted_at`/`updated_at`, already folded into `implementation.md`), no CRUD endpoints, no ownership checks (every query must filter by `user_id` from `req.user`; subtasks must be checked through their parent task), no pagination, no input validation schemas.
- **Concurrency:** the plan's `PUT /tasks/:id` has no versioning, so two devices overwrite each other until Phase 6 conflict handling exists.
- **Accessibility:** drag alternative (above); board columns need landmarks and live-region announcements for moves; progress bars need text equivalents.
- **Performance:** the plan has no strategy for large boards (virtualization or a Done-column cap).
- **Testing:** none exist for this feature in (B). Need service tests (Dexie with `fake-indexeddb`), component tests for DnD and the drawer, API tests for ownership and validation.

## 5. Recommended actions

| Priority | Action | Phase |
|---|---|---|
| High | Resolve the archive semantics and ordering model; write the canonical data model | Before 2 |
| High | Add a keyboard/touch alternative to drag-and-drop | 2 |
| High | Add `002` migration with `CHECK` constraints and `deleted_at`/`updated_at`; enforce `user_id` ownership in every query | 2 |
| Medium | Define `US-KAN-09` or correct the range; add search/filter and overdue stories | 2 |
| Medium | Decide demo seed data behavior for real accounts | 2 |
| Low | Undo for delete, pagination or Done-column cap | Later |

## 6. Open questions
1. Should "Archive" be reversible, and is it manual, automatic after 30 days, or both?
2. Should cards have a persistent order within a column?
3. Should new real accounts start empty or with sample tasks?
4. Is a `due_time` needed on tasks, or dates only?

## 7. Resolution (2026-10-24)

**Status key:** *Resolved (code)* is implemented and tested. *Resolved (docs)* is decided and written into the requirements and `implementation.md`. *Decided* is settled and will be built in the named phase. *Open* still needs work or a decision. *Deferred* and *Accepted* are conscious non-goals.

| Gap | Status | Outcome |
|---|---|---|
| Archive semantics conflict (hard delete vs restorable) | Resolved (docs) | Restorable; manual plus automatic after 30 days; US-KAN-07 amended |
| No ordering inside a column | Resolved (code) | Persistent `position`, renumbered on every move; filtered-view index mapping is unit-tested |
| Drag-and-drop has no keyboard or touch alternative | Resolved (code) | Card menu: Move to / Move up / Move down, with live-region announcements; CDK drag with a touch start delay |
| Default pomodoros 2 vs 1; no `CHECK` constraints; missing `due_time` in form | Resolved (docs) | Default 2 (1 to 20); `CHECK` constraints and optional due time in plan SQL and US-KAN-02 |
| Demo seed data in real accounts | Resolved (docs) | Start empty with optional "Load sample data" |
| Missing `US-KAN-09`; no search/filter/overdue story | Resolved (docs) | US-KAN-09 (search, filter, overdue) and US-KAN-10 (undo delete) written |
| Task IDs `task-${Date.now()}`; no tombstones | Resolved (docs) | Client UUIDs, `updatedAt`/`deletedAt`; SQL has `deleted_at` |
| Ownership checks and validation on task endpoints | Resolved (code) | `user_id` filter on every query, subtasks authorized via parent, zod validation, `CHECK` constraints; 23 API tests incl. cross-user isolation |
| Board, drawer, archive, undo, search/filter, sample data, Done cap | Resolved (code) | Built and unit/component tested; drag gesture and visuals need a manual browser check |
| Limits on tasks/subtasks per user; pagination or Done-column cap | Open | Decide during Phase 2 if performance requires it |
| Auto-flip rule TODO to IN_PROGRESS | Resolved (docs) | Moved to the start of a bound Focus interval (default; confirm in Pomodoro doc) |
