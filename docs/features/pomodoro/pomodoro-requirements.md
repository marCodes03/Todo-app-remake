# Feature Requirements: Pomodoro Focus Timer

> **Status note:** Describes `docs/design/prototype/app.js`'s timer engine as it exists today — a single shared `state.pomodoro` object driving two synchronized UI surfaces (the Bento dashboard mini-dial and the dedicated Pomodoro view), with `setInterval`-based countdown and Web Audio chimes. There is no Angular `TimerService`, no configurable focus/break duration inputs, and no cross-route persistence beyond the single in-memory state object (which *is* already shared across views, since there's only one view-layer, not separate routes).

## 1. Feature Overview
The **Pomodoro Focus Timer** is Aether's time-boxing engine. It can be bound to a Kanban task so completed focus intervals increment that task's Pomodoro count, and it plays a Web Audio chime at the end of each interval.

---

## 2. User Stories & Acceptance Criteria

### User Story 1: Focus / Short Break / Long Break Modes
**ID:** `US-POM-01`
**As a** knowledge worker
**I want to** switch between Focus, Short Break, and Long Break intervals
**So that** I can structure work and rest periods.

#### Acceptance Criteria (current prototype behavior)
1. Three fixed modes are available via pill buttons: Focus (25:00), Short Break (5:00), Long Break (15:00). Durations are hard-coded in `state.pomodoro.durations` — there are **no user-facing inputs to customize them**.
2. Switching modes while the timer is running pauses it first, then loads the new mode's full duration.
3. Mode pills reflect the active mode visually (`active` class) and via `aria-pressed` for assistive tech.

#### Deferred to a future build
- User-editable Focus/Break duration fields (minutes, with min/max ranges) as originally planned.

---

### User Story 2: Task-Bound Timer Execution & Progress Synchronization
**ID:** `US-POM-02`
**As a** goal-oriented practitioner
**I want to** bind the timer to a Kanban task
**So that** completed focus intervals automatically increment that task's Pomodoro count.

#### Acceptance Criteria
1. A `<select>` on the Pomodoro view lists all non-`DONE` tasks (`title (completed/estimated poms)`) plus a `-- None (Standalone Focus) --` option.
2. Selecting a task updates `state.pomodoro.boundTaskId` and the "Bound to: …" label on the dashboard mini-timer card.
3. When a **Focus** interval reaches `00:00` and a task is bound:
   - That task's `completedPomodoros` increments by 1.
   - If it now meets its estimate and was still `TODO`, its status flips to `IN_PROGRESS`.
   - The Kanban board, dashboard, and analytics views re-render to reflect the new count.
4. **Not yet implemented:** saving this to any persistent store — it only updates the in-memory task object.

---

### User Story 3: Timer State Management (Start, Pause, Reset, Skip, Auto-Switching)
**ID:** `US-POM-03`
**As a** busy professional
**I want to** start, pause, reset, and skip the countdown with clear visual feedback
**So that** I have full control over interruptions.

#### Acceptance Criteria
1. **Start**: begins a 1-second `setInterval` tick, flips the toggle button to "Pause", lights the sidebar's focus-timer indicator dot.
2. **Pause**: clears the interval without resetting the remaining time.
3. **Reset**: stops the timer and restores the full duration for the current mode.
4. **Skip**: jumps from Focus → Short Break or Break → Focus immediately, without waiting for the countdown.
5. **Auto-switching**: when a Focus interval completes, the timer automatically switches to Short Break (and plays a chime); when a Break completes, it switches back to Focus. The timer does **not** auto-start the next interval — the user must press Start again.
6. The Space bar toggles Start/Pause globally (when focus isn't in a text input, textarea, or select), and this works from any view, not just the Pomodoro page.

---

### User Story 4: Audio & Visual Feedback on Interval Completion
**ID:** `US-POM-04`
**As an** absorbed user
**I want to** hear a tone and see a visual cue when time expires
**So that** I notice even if I'm not looking at the numbers.

#### Acceptance Criteria
1. On completion, a Web Audio `AudioContext` plays a three-note Solfeggio-style chime (528/1056/1584 Hz sine tones with exponential gain falloff) — a calmer, richer sound than a single tone, built to match the brand's "mindful" positioning.
2. A sound toggle in the header lets the user mute/unmute all audio feedback (chimes, clicks, check sounds); the preference is held in `state.soundEnabled` for the session (not persisted across reloads).
3. If `AudioContext` creation or playback fails (e.g. autoplay restrictions before any user gesture), the failure is caught silently — it never throws or breaks the timer.
4. The circular SVG dial (both the compact dashboard version and the large hero version on the Pomodoro view) animates its progress arc via `stroke-dashoffset`, and both stay in sync with the same underlying countdown.

---

### User Story 5: Shared Timer State Across Views
**ID:** `US-POM-05`
**As a** multitasking user
**I want** the timer to keep running and stay visible while I use other parts of the app
**So that** I don't lose track of my session.

#### Acceptance Criteria (current prototype behavior)
1. Because this is a single-page app with no real routing, `state.pomodoro` is one shared object — there's no separate "mini-timer" state to keep in sync with a "main" timer; the Bento dashboard's compact dial and the Pomodoro view's hero dial both render from the same state on every tick.
2. The sidebar shows a small pulsing dot next to "Focus Timer" while a session is running, visible regardless of which view is active.
3. The browser tab title updates to show the live countdown (`(MM:SS) Aether Focus`) while running, so the timer is visible even when the tab isn't focused.

#### Deferred to a future build
- A compact, always-visible mini-timer pill *in the global header itself* (distinct from the sidebar dot), with its own Start/Pause and a task-switcher dropdown, as originally planned — the prototype relies on the sidebar indicator and tab-title countdown instead.

---

## 3. Current Implementation Shape
```js
// state.pomodoro — a single shared object, not an injectable service
{
  mode: 'focus' | 'shortBreak' | 'longBreak',
  durations: { focus: 1500, shortBreak: 300, longBreak: 900 }, // seconds, fixed
  remainingSeconds: number,
  isRunning: boolean,
  intervalId: number | null,
  boundTaskId: string | null,
  completedToday: number,
  totalCompletedAllTime: number, // single source of truth for all-time stats;
                                  // dashboard and analytics both read this directly
                                  // rather than re-deriving it from task totals
  sessionCount: number,
  goalPomodoros: number
}
```
A prior version of this code computed "total focus hours" by summing every task's `completedPomodoros` *plus* `completedToday` — which double-counted any pomodoro that was both bound to a task and part of today's count. This has been fixed: `totalCompletedAllTime` is now the one number both the dashboard and analytics views read.

---

## 4. UI/UX Guidelines
Soft UI (not neumorphism) per `brand.md`: the circular dial uses a soft recessed track with an extruded progress arc, Geist Mono digits, and Abyssal/Mint accent coloring — diffuse layered shadows, not the dual-shadow "clay" look.

## 5. Stories and amendments for the Angular build (added 2026-10-24)

### Amendments
- **US-POM-01:** three modes: Focus, Short Break, Long Break. A Long Break follows every 4th completed Focus; otherwise a Short Break. Durations are user-configurable (defaults 25 / 5 / 15 minutes; allowed ranges Focus 1 to 120, Short 1 to 30, Long 1 to 60, default ranges).
- **US-POM-02:** a Focus interval counts as completed only when it reaches 00:00; skipped, reset or abandoned intervals do not count. Completion increments the bound task and appends a `pomodoroLogs` record (`taskId`, `durationMinutes`, `mode`, `completedAt`). A bound task that is later deleted, archived or moved to Done is unbound, and the session continues as standalone. The task moves TODO to IN_PROGRESS when a bound Focus interval *starts* (default; confirm).
- **US-POM-03:** the countdown stores an **absolute end time** and recomputes remaining time on each tick, so background-tab throttling cannot cause drift.
- **US-POM-04:** the end-of-interval sound is the three-note chord at 528 / 1056 / 1584 Hz with exponential decay. The mute preference is persisted. The `AudioContext` is created or resumed after a user gesture. If audio is blocked, the tab title flashes and, when permitted, a browser notification is shown. The dial animation respects `prefers-reduced-motion`.
- **US-POM-05:** the timer lives in a root-level service so it keeps running across routes. A compact pill in the header shows MM:SS, mode, a play/pause button and the bound task, with a picker. The prototype's sidebar dot and tab-title countdown are kept.

### User Story 6: Settings and persistence
**ID:** `US-POM-06` · **As a** user **I want** my timer preferences and a running session to survive a reload **so that** a refresh does not cost me my focus block.
1. Duration settings and the mute preference are persisted per user.
2. A running timer survives a page reload (the end time is stored locally) and resumes with the correct remaining time; if it already ended while closed, it is shown as finished without crediting a Pomodoro twice.
3. Only one timer runs per browser: a second tab shows the same timer (shared through storage events) instead of starting its own.
4. "Today" and "this week" boundaries follow the user's local midnight and a Monday week start.
