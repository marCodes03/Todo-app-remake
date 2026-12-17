# Gap Analysis: Pomodoro Focus Timer

> **As of 2026-10-24.** Baselines: **(P)** prototype as described in `pomodoro-requirements.md`, **(A)** plan in `implementation.md` Phase 2, **(B)** real Angular + Express build.
> **Status legend:** Done, Partial, Missing, Conflict.

## 1. Summary

The timer exists **only in the prototype**. In the real build `/pomodoro` is a placeholder and the header's mini-timer slot (`data-slot="mini-timer"`) is empty. The most important gaps are design flaws that would carry over if the prototype logic were ported as written: a `setInterval` countdown that drifts, a plan that drops the Long Break mode, two different chime specs, and no local store for session history that analytics depends on.

## 2. Requirement-by-requirement

| ID | Requirement | Prototype (P) | Plan (A) | Real build (B) | Gap / action |
|---|---|---|---|---|---|
| US-POM-01 | Focus / Short Break / Long Break modes | Done (fixed 25/5/15, `aria-pressed` pills) | `TimerService` with `focusDuration`, `breakDuration`, mode `'Focus' \| 'Break'` | Missing | **Conflict:** plan has two modes and configurable durations; prototype has three modes and fixed durations. Decide on Long Break and whether it triggers every N-th Focus. Configurable durations need min/max rules. |
| US-POM-02 | Bind timer to a task; completed Focus increments the task | Done (in memory) | Phase 2: `+1 completedPomodoros` in Dexie, `POST /pomodoros` log | Missing | Needs `pomodoroLogs` store (added to the plan) so history exists. Questionable rule: task flips TODO to IN_PROGRESS when the estimate is *met*. Define what happens to a bound task that is deleted, archived or moved to Done mid-session. |
| US-POM-03 | Start, pause, reset, skip, auto-switch (no auto-start); Space toggles | Done | Phase 2 "1-second decrement precision" | Missing | **Drift risk.** Browsers throttle timers in background tabs (often to 1/min), so a 1-second decrement counter stops being accurate. Compute remaining time from an absolute end timestamp and re-render on a tick. Skipping a Focus interval: does it count? (Prototype implies no.) |
| US-POM-04 | End-of-interval chime, mute toggle, silent failure, animated dial | Done (528/1056/1584 Hz, three notes) | Phase 2: single sine **D5 587.33 Hz**, 1.5 s falloff | Missing | **Conflict on the sound.** Pick one. Mute preference is session-only in the prototype and unspecified in the plan: persist it. `AudioContext` must be created or resumed after a user gesture. No visual or notification fallback when muted (title flash, Notification API with permission). Dial animation should respect `prefers-reduced-motion`. |
| US-POM-05 | Timer visible and running across views | Partial (sidebar dot + tab title; no header pill) | Header mini-timer pill with play/pause, mode badge, task title, task picker | Missing (slot exists, empty) | Timer state must live in a root-provided service so it survives route changes. Persisting a running timer across a **page reload** is unspecified; decide (store end timestamp in `localStorage`). Sidebar dot and tab-title countdown are not in the plan and should be kept or dropped deliberately. |

## 3. Gaps in the requirements themselves

1. **Mode model conflict** (three modes vs two) and **chime conflict** (528 Hz chord vs 587.33 Hz D5): both documents are authoritative for different builds.
2. **Counters have no single definition.** Prototype uses `completedToday`, `totalCompletedAllTime`, `sessionCount`, `goalPomodoros`. The plan replaces them with per-task counts plus a log table. State which numbers derive from `pomodoroLogs` and delete the separate counters (the prototype already had a double-counting bug from this).
3. **"Today" and "week" boundaries** are not defined (local midnight? user time zone? week start Monday?), which analytics depends on.
4. **What counts as a completed Pomodoro** is unspecified for partial sessions (paused for hours, skipped, tab closed).
5. **Daily goal** exists in the prototype state (`goalPomodoros`) with no requirement or UI story.
6. **Long Break cadence** (every 4th Focus) is not specified anywhere.
7. **Interruption tracking** (distractions, notes per session) is not in scope; confirm.

## 4. Technical and non-functional gaps

- **Backend:** `pomodoro_logs` table exists only as plan SQL (needs `deleted_at`/`updated_at`, folded into `implementation.md`). Only `POST /pomodoros` is planned: no list/read endpoint, and no validation that `duration_minutes` is positive or that `mode` is one of the allowed values (`VARCHAR(20)` without `CHECK`). The `task_id` must be verified to belong to the caller.
- **Time source:** client clocks can be wrong; log `completed_at` on the client but let the server also record receipt time for sync ordering.
- **Accessibility:** announce mode changes and completion via a polite live region (not every tick); timer dial needs a text alternative; pill buttons need clear pressed state.
- **Resilience:** what happens if audio is blocked, the tab is asleep, or two tabs are open (two timers running)? Define single-timer-per-account behavior at least per browser (BroadcastChannel or `storage` event).
- **Testing:** none exist in (B). Needed: fake-timer tests for countdown/skip/auto-switch, tests for the end-timestamp approach (simulated background throttling), service tests for the pomodoro increment and log write.

## 5. Recommended actions

| Priority | Action | Phase |
|---|---|---|
| High | Decide the mode model and chime; update `implementation.md` and this doc | Before 2 |
| High | Specify timestamp-based countdown (no tick counting) | 2 |
| High | Add `pomodoroLogs` to Dexie; define completion rules and "today/week" boundaries | 2 |
| Medium | Persist mute and (optionally) a running timer across reload; define multi-tab behavior | 2 |
| Medium | `CHECK` constraints and ownership checks on `pomodoro_logs` | 2 |
| Low | Daily goal story, Long Break cadence, notification fallback | 2 or later |

## 6. Open questions
1. Keep Long Break (and its cadence), or only Focus/Break?
2. Which chime is the brand sound?
3. Should a running timer survive a page reload and be shared across tabs?
4. Do skipped or partial Focus sessions count as completed?

## 7. Resolution (2026-10-24)

**Status key:** *Resolved (code)* is implemented and tested. *Resolved (docs)* is decided and written into the requirements and `implementation.md`. *Decided* is settled and will be built in the named phase. *Open* still needs work or a decision. *Deferred* and *Accepted* are conscious non-goals.

| Gap | Status | Outcome |
|---|---|---|
| Mode model conflict (two vs three modes) | Resolved (docs) | Focus, Short Break, Long Break (after every 4th Focus), configurable durations |
| Chime conflict | Resolved (docs) | Prototype chord at 528/1056/1584 Hz |
| Tick-counting drift in background tabs | Resolved (code) | Absolute end timestamp; throttled-tab catch-up is tested |
| Counters had no single source | Resolved (docs) | `pomodoroLogs` is the source; completion rules in US-POM-02 |
| "Today" / "week" boundaries; partial/skipped sessions | Resolved (docs) | Local midnight, Monday week; only intervals reaching 00:00 count |
| Reload and multi-tab behavior; mute persistence | Resolved (docs) | US-POM-06 |
| Audio blocked / muted fallback; reduced motion | Resolved (docs) | Title flash and optional notification; dial respects `prefers-reduced-motion` |
| Backend `CHECK`s and ownership on `pomodoro_logs` | Resolved (code) | Constraints in migration `002`; a log may only reference the caller's own task; tested |
| Daily goal | Resolved (code) | Configurable goal with a progress ring |
| Interruption tracking | Open | Not in v1 scope |
| Timer service, view, mini-timer, settings, goal, persistence | Resolved (code) | Built with 14 simulated-clock tests (drift, long-break cadence, reload, two-tab guard); audible chime and notifications need a manual check |
