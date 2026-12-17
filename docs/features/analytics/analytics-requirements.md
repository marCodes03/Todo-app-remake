# Feature Requirements: Productivity Analytics & Metrics

> **Status note:** Describes the Analytics view (`#view-analytics`) as implemented in the prototype. The KPI numbers are computed live from `state.tasks` / `state.pomodoro`; the weekly histogram and the dashboard's mini chart are illustrative demo data, not derived from real usage history (there is no persisted history to derive them from yet).

## 1. Feature Overview
The **Productivity Analytics** view surfaces summary KPIs and a weekly activity chart so the user can see, at a glance, how much focus time and task completion they've logged in the current session.

---

## 2. User Stories & Acceptance Criteria

### User Story 1: High-Level Productivity KPI Cards
**ID:** `US-ANA-01`
**As a** productivity-oriented user
**I want to** see summary statistic cards for my key metrics at a glance
**So that** I have immediate feedback on my accomplishments and focus time.

#### Acceptance Criteria
1. The view displays four metric cards:
   - **Completed Pomodoros** — `state.pomodoro.totalCompletedAllTime` (a single running counter; see Pomodoro requirements for why this replaced an earlier double-counting calculation).
   - **Total Focus Time** — `totalCompletedAllTime * 25 / 60` hours.
   - **Sprint Velocity** — `(tasks with status DONE / total tasks) * 100`, rounded.
   - **Notes & Specs** — currently a static demo number (`14`); it is **not** wired to `state.notes.length` yet.
2. These numbers recompute whenever `renderAnalytics()` runs — i.e. on view switch, task create/edit/delete/move, and Pomodoro completion — not on a timer or polling loop.
3. Numbers use Geist Mono bold typography with the brand's accent colors (Celeste, Aether Green, Lunar Gold).

---

### User Story 2: Weekly Activity Bar Chart
**ID:** `US-ANA-02`
**As a** performance-driven professional
**I want to** view a weekly activity histogram
**So that** I can see which days I focused most.

#### Acceptance Criteria (current prototype behavior)
1. Both the dashboard's compact 7-bar chart and this view's full-width Monday–Sunday histogram render from **hard-coded demo values** in the markup (and a matching `state.weeklyData` array used for the dashboard's hover tooltips) — they do not reflect the viewer's actual task/Pomodoro history.
2. Hovering a dashboard bar shows a custom tooltip (day, hours, Pomodoro count, and a "Week Peak" flag) sourced from `state.weeklyData`.
3. The Analytics view's histogram bars use native `title` tooltips instead of the custom tooltip component — this is a known inconsistency between the two charts, left as-is for this prototype pass since wiring both to one tooltip component is a larger follow-up than the bug-fix/accessibility/visual-polish scope of this round.

#### Deferred to a future build
- Deriving the weekly chart from real, persisted Pomodoro history once a storage layer exists.

---

### User Story 3: Task Priority Weighting Distribution
**ID:** `US-ANA-03`
**As a** strategic planner
**I want to** see a breakdown of tasks by priority level
**So that** I can check I'm not neglecting high-impact work.

#### Acceptance Criteria
1. The view computes live counts of `HIGH` / `MEDIUM` / `LOW` priority tasks from `state.tasks` and displays each as a labeled, color-coded progress bar (coral red / lunar gold / mint).
2. **Known gap:** the progress-bar *widths* are still the original static percentages from the markup (35% / 45% / 20%) — only the count labels (`"4 tasks"`, etc.) update live. Wiring the bar widths to the live counts is a small follow-up, not done in this pass.

---

### User Story 4: Local, Client-Only Computation
**ID:** `US-ANA-04`
**As an** offline user
**I want** analytics to compute without any network calls
**So that** the dashboard works instantly and privately.

#### Acceptance Criteria
1. All metric calculations run synchronously against the in-memory `state` object — no network requests, no external telemetry.
2. Because there is no persistence layer yet, "local-first" here means "computed from this tab's in-memory state," not "computed from a local database" — see the Kanban requirements doc for the persistence gap.

---

## 3. UI/UX Guidelines
Soft UI per `brand.md`: diffuse layered card shadows, 4-column responsive bento grid collapsing to a single column on mobile — not neumorphic dual-shadow extrusion.

## 4. Definitions and stories for the Angular build (added 2026-10-24)

The analytics view is part of the **Dashboard** route (`/analytics` redirects to `/dashboard`), delivered in Phase 4.

### Metric definitions
- **Completed Pomodoros:** count of `pomodoroLogs` with mode Focus. **Total focus time:** the sum of their `durationMinutes` divided by 60 (not a fixed 25 minutes).
- **Completion rate** (replaces "Sprint Velocity"): Done tasks divided by non-archived tasks, rounded; shows an empty state when there are no tasks. Soft-deleted tasks never count.
- **Notes:** count of non-deleted notes.
- **Weekly activity:** Focus minutes and Pomodoros per local day, Monday to Sunday, for the current week.
- **Priority distribution:** share of non-archived tasks by High / Medium / Low; bar widths come from the live counts.
- **Day boundaries:** local midnight. A "week" starts on Monday.
- All values derive from local Dexie data through `liveQuery` (no network requests); a test asserts that opening the view issues none.

### User Story 5: Focus streak
**ID:** `US-ANA-05` · **As a** user building a habit **I want** a streak counter **so that** I stay consistent.
1. The streak is the number of consecutive local days, ending today or yesterday, with at least one completed Focus session.
2. If today has none yet, yesterday's streak is still shown with a hint that it is at risk.

### User Story 6: Empty states and accessibility
**ID:** `US-ANA-06` · **As a** new user **I want** clear empty states **so that** the page is not confusing without data.
1. With no data, each card shows a helpful zero state rather than blank or NaN values.
2. Each chart has an accessible name, per-bar labels and a text/table alternative; tooltips are reachable by keyboard; meaning is never conveyed by color alone.
3. Trend indicators on KPI cards compare with the previous 7 days and show absolute difference (default).
