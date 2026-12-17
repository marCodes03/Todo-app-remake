# Gap Analysis: Productivity Analytics & Metrics

> **As of 2026-10-24.** Baselines: **(P)** prototype as described in `analytics-requirements.md`, **(A)** plan in `implementation.md` Phase 4, **(B)** real Angular + Express build.
> **Status legend:** Done, Partial, Missing, Conflict.

## 1. Summary

Analytics exists **only in the prototype**, and half of it is fake: the weekly histogram is hard-coded, the Notes KPI is a constant `14`, and priority bar widths are static. In the real build `/analytics` is a placeholder. The most important gap is upstream: analytics needs per-session Pomodoro history, which neither the prototype nor the original Phase 2 plan stored. That has been added to the plan (`pomodoroLogs`), but definitions of the metrics themselves are still loose.

## 2. Requirement-by-requirement

| ID | Requirement | Prototype (P) | Plan (A) | Real build (B) | Gap / action |
|---|---|---|---|---|---|
| US-ANA-01 | Four KPI cards: Pomodoros, Focus time, Sprint Velocity, Notes | Partial: first three computed live; **Notes is a constant 14**; focus time assumes 25 min each | `totalPomodoros`, `totalFocusHours`, `completionRate`, `notesCount`; trend indicators | Missing | Wire Notes to the real count. Compute focus hours from logged durations, not `x 25 / 60`. **Naming conflict:** "Sprint Velocity" (doc) vs "completion rate" (plan); velocity normally means work per sprint, not percent done. Trend indicators (plan) have no definition: compared with which period? |
| US-ANA-02 | Weekly activity bar chart with tooltips | **Demo data only**; two charts use different tooltips (custom vs native `title`) | `weeklyHistogram` Mon to Sun for the current week | Missing | Needs `pomodoroLogs` grouped by local day. Define the week (Monday start, local zone). Only the current week is specified: no navigation to past weeks. One shared tooltip component. Chart needs a non-visual alternative (table or labelled values). |
| US-ANA-03 | Priority distribution bars | **Partial:** counts live, **bar widths static (35/45/20)**, a known bug | `priorityBreakdown` % share of tasks | Missing | Compute widths from counts. Plan says "ratios of **active** tasks" while the prototype counts all tasks: define "active" (not Done? not archived?). Handle zero tasks (avoid divide by zero, show an empty state). |
| US-ANA-04 | Local, client-only computation | Partial (in-memory only) | Dexie `liveQuery` aggregation | Missing | Depends on Dexie stores from Phase 2 and 3. |
| (plan) | `StreakCounterComponent` | n/a | Calculated daily focus streak | Missing | **No user story.** Needs a definition: a day counts when at least one Focus session completes? Goal met? Which time zone? Grace for a missed day? |
| (plan) | `GET /api/v1/analytics/summary` | n/a | Backend aggregate "for cloud backup and multi-device parity" | Missing | Derived data should be recomputed from synced records, not stored. This endpoint duplicates what Phase 6 sync already provides; consider dropping it or making it a pure read model. |

## 3. Gaps in the requirements themselves

1. **Metric definitions are missing:** what counts as "completed task" (Done only? includes archived? includes soft-deleted?), "total tasks", "active task", "streak", "focus hour".
2. **Time boundaries:** local midnight vs UTC; week start; behavior on DST changes.
3. **Data sources are inconsistent:** the doc reads `state.pomodoro.totalCompletedAllTime`, the plan reads `tasks`, `pomodoro_logs` and `notes`. Single source of truth should be `pomodoroLogs` (the prototype's double-counting bug came from mixing two sources).
4. **No story for empty states** (new user with no data) or for ranges beyond the current week.
5. **Trend indicator semantics** are undefined (previous period, percent vs absolute).
6. **Backend purpose is unclear** (see the `summary` endpoint above).
7. **"Zero telemetry" claim** is stated as acceptance criteria but is not testable as written; add a check that the analytics view issues no network requests.
8. **Accent colors:** the doc names Celeste, Aether Green and Lunar Gold. Verify chart color contrast in both themes (planned Phase 6 audit; chart colors need non-color cues, for example labels).

## 4. Technical and non-functional gaps

- **Performance:** aggregating all logs on every change can get slow after months of data. Query only the needed week and keep counters or per-day rollups if needed.
- **Accessibility:** charts need an accessible name, per-bar labels and a data table alternative; tooltips must be keyboard reachable (the prototype's hover tooltip is not).
- **Backend:** no analytics code exists. If any server-side aggregation stays, it must filter by `user_id` and cap the date range.
- **Testing:** none exist in (B). Needed: pure-function tests for each metric with fixtures (empty, single day, week boundary, DST, archived tasks), component tests for zero-division and empty states.

## 5. Recommended actions

| Priority | Action | Phase |
|---|---|---|
| High | Write precise definitions for every metric, including time boundaries | Before 4 |
| High | Make `pomodoroLogs` the only source for focus metrics (already in the plan; confirm in Phase 2) | 2 |
| Medium | Add stories for streak, trends and empty states | 4 |
| Medium | Decide whether `/analytics/summary` is needed | 4 |
| Medium | Add chart accessibility (labels, table alternative, keyboard tooltips) | 4 |
| Low | Past-week navigation, custom ranges, export | Later |

## 6. Open questions
1. Is "Sprint Velocity" the intended name, or should it be "Completion rate"?
2. Do archived and soft-deleted tasks count in totals?
3. How is a streak defined?
4. Do we want a server-side analytics endpoint at all?

## 7. Resolution (2026-10-24)

**Status key:** *Resolved (code)* is implemented and tested. *Resolved (docs)* is decided and written into the requirements and `implementation.md`. *Decided* is settled and will be built in the named phase. *Open* still needs work or a decision. *Deferred* and *Accepted* are conscious non-goals.

| Gap | Status | Outcome |
|---|---|---|
| Metric definitions and time boundaries | Resolved (docs) | Section 4 of the requirements doc |
| "Sprint Velocity" naming | Resolved (docs) | Renamed "Completion rate" (Done / non-archived tasks) |
| Single data source for focus metrics | Resolved (docs) | `pomodoroLogs` only; hours from logged durations |
| No streak, trend or empty-state stories | Resolved (docs) | US-ANA-05 and US-ANA-06 |
| `/analytics/summary` endpoint | Resolved (docs) | Dropped by default; analytics derived from synced records |
| Chart accessibility | Resolved (code) | Focusable day columns with full labels, tooltips on hover and focus (Esc closes), "View as table", progress-bar semantics for priority; chart and bar colors raised to 3:1 contrast |
| Placement | Resolved (code) | The route redirect is in place: analytics is part of the Dashboard (`/analytics` redirects to `/dashboard`) |
| Performance for large histories | Open | Each change recomputes over all logs in memory, which is fine for thousands of sessions; revisit if a user reaches tens of thousands |
| KPI cards, weekly chart, priority split, streak, trend, empty states | Resolved (code) | Built; 22 metric-calculation cases (week boundaries, local midnight, rounding to 100, streak gaps, trend windows) and 10 dashboard component tests; visuals need a manual check |
| No network use | Resolved (code) | A test asserts zero HTTP requests while the data changes |
| Past-week navigation, custom ranges | Open | Not built; the chart shows the current week |
| Archiving finished tasks lowers the completion rate | Accepted | Follows the decision to divide by non-archived tasks; revisit if it surprises users |
