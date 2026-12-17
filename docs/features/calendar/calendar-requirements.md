# Feature Requirements: Calendar & Schedule View

> **Status note:** Describes `#view-calendar` as implemented — a single, fixed "October 2026" month grid with three hard-coded demo events. Month/Week/Day view switching, real month navigation, live task-to-date mapping, and the custom DateTime picker component described in the original plan do not exist yet. This document was previously titled "Calendar & Agenda Scheduling" with Month/Week/Day acceptance criteria; it's rewritten here to describe the actual single-view prototype honestly.

## 1. Feature Overview
A read-mostly calendar grid showing a fixed demo month with a few sample events, intended to signal where real deadline/schedule visualization will eventually live.

---

## 2. User Stories & Acceptance Criteria

### User Story 1: Month Grid Display
**ID:** `US-CAL-01`
**As a** user checking the calendar
**I want to** see a month laid out as a 7-column grid
**So that** I get a familiar calendar shape.

#### Acceptance Criteria (current prototype behavior)
1. The view renders a fixed grid of days 1–31 under Mon–Sun headers, labeled "October 2026" — this does not reflect the real current month/year and does not change.
2. Day 24 is marked "Today" with a Mint highlight (also hard-coded, not derived from the real current date).
3. Three cells (24, 25, 26) show static demo event chips ("3 Poms Complete," "DB Migration Due," "Angular Signals"); no other day shows events, regardless of what's in `state.tasks`.
4. Clicking any day cell shows a toast ("Selected October `<day>`, 2026") — this is a placeholder interaction only; it doesn't open anything or filter anything.

---

### User Story 2: Month Navigation
**ID:** `US-CAL-02`
**As a** forward planner
**I want to** move between months
**So that** I can check future and past schedules.

#### Acceptance Criteria (current prototype behavior)
1. Previous/Next buttons exist in the header, with `aria-label`s, but — rather than silently doing nothing — clicking either now shows a toast explaining that month navigation isn't implemented yet. This replaces the earlier prototype pass where these were dead buttons with no feedback at all.

#### Deferred to a future build
- Actually paging between months, with the header's month/year label updating and a disabled/dimmed state for `Previous` once a configured historical boundary is reached.

---

### User Story 3: Task Due Dates on the Calendar
**ID:** `US-CAL-03`
**As an** organized user
**I want** tasks with due dates to show up on the calendar
**So that** I can see deadlines at a glance.

#### Deferred to a future build
This does not exist in the prototype at all — the three demo event chips are static markup, not derived from `state.tasks[].dueDate`. Wiring the grid to real task due dates (color-coded by priority, with an overflow badge past 3 tasks/day, and strike-through for completed tasks) is future work, not a bug fix within the current scope.

---

### User Story 4: Custom DateTime Picker
**ID:** `US-CAL-04`

#### Deferred to a future build
Task due dates are currently entered via a plain native `<input type="date">` in the Task Modal (see Kanban requirements, US-KAN-02). The bespoke Soft UI dropdown date/time picker with "Today / Tomorrow / Next Week" shortcuts described in the original plan has not been built.

---

### User Story 5: Click-Through from Calendar to Task Detail
**ID:** `US-CAL-05`

#### Deferred to a future build
Since the calendar doesn't render real tasks yet (US-CAL-03), there is nothing to click through to the Task Detail Drawer from. This becomes meaningful once US-CAL-03 is implemented.

---

## 3. UI/UX Guidelines
Soft UI per `brand.md` for whichever calendar grid eventually ships: vapor/midnight hairline borders, an inset glow for the current-day marker, soft elevation on hover — not neumorphic extrusion or glassmorphic transparency beyond what the rest of the app already uses.

## 4. Decisions and stories for the Angular build (added 2026-10-24)

### Decisions
- **Time model:** due dates and times are **floating local values** (no time zone). A task with a date and no time is all-day. Weeks start on Monday. "Today" comes from the clock.
- **Data:** the calendar reads tasks by date range (`dueDate` is indexed in Dexie). The separate `GET /api/v1/calendar/events` endpoint is dropped (default): range queries use `GET /api/v1/tasks?from=&to=`, with a maximum span of 366 days. There is no separate "events" concept in v1.
- **Navigation:** month navigation is bounded to 10 years before and after today (default) and offers a "Today" button.
- **Date/time picker:** a custom Soft UI popover with full keyboard support, quick shortcuts (Today, Tomorrow, Next Monday), and a native-input fallback on touch devices. "Next Week" means the coming Monday.

### Amendments
- **US-CAL-01:** the month grid shows leading and trailing days of adjacent months, `aria-current="date"` on today, and follows the ARIA grid pattern (arrow keys, Home/End, PageUp/PageDown for months). Priority is conveyed by label or icon as well as color.
- **US-CAL-03:** completed tasks are shown struck through; archived tasks are hidden; overdue open tasks have a non-color indicator.

### User Story 6: Week view
**ID:** `US-CAL-06` · **As a** planner **I want** a 7-day agenda **so that** I can see the week's load.
1. Shows Monday to Sunday with all-day items on top and timed items in order. Previous/Next moves by week and keeps the selected date when switching views.

### User Story 7: Day view
**ID:** `US-CAL-07` · **As a** planner **I want** a single-day timeline **so that** I can plan the day.
1. Shows all-day items, then timed items chronologically. Clicking an item opens the task drawer. Empty days show a "Nothing scheduled" state with a quick-add action.
