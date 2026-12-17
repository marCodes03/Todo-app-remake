# Gap Analysis: Calendar & Schedule View

> **As of 2026-10-24.** Baselines: **(P)** prototype as described in `calendar-requirements.md`, **(A)** plan in `implementation.md` Phase 3, **(B)** real Angular + Express build.
> **Status legend:** Done, Partial, Missing, Conflict.

## 1. Summary

The calendar is the least built feature. The prototype is a **static mock** (fixed "October 2026", hard-coded today, three fake event chips), and its requirement doc honestly marks four of five stories as deferred. The real build has a placeholder route only. Almost the entire feature, including the date/time picker, is net-new work, and several basics (time zones, all-day vs timed items, week start) are unspecified.

## 2. Requirement-by-requirement

| ID | Requirement | Prototype (P) | Plan (A) | Real build (B) | Gap / action |
|---|---|---|---|---|---|
| US-CAL-01 | Month grid | Partial: fixed Oct 2026, day 24 hard-coded "Today", static chips | `MonthGrid` 35 to 42 cells, `+N more` overflow | Missing | Build from real dates. Prototype's 1 to 31 grid ignores leading/trailing days of adjacent months. Week starts Monday in the prototype; confirm for all locales. |
| US-CAL-02 | Month navigation | Missing (toast only) | Header with prev/next and "boundary enforcement" | Missing | "Configured historical boundary" is never defined (how far back? forward?). Keyboard shortcuts, "Today" button, and a month/year jump are unspecified. |
| US-CAL-03 | Tasks with due dates appear on the calendar | Missing | Priority chips, overflow badge | Missing | Needs `dueDate` on the Dexie task (the plan's Dexie field list omits it, SQL has `due_date`/`due_time`). Completed tasks (strike-through) and archived tasks: shown or hidden? Overdue styling unspecified. |
| US-CAL-04 | Custom date/time picker with shortcuts | Missing (native `<input type=date>`) | Reusable `DateTimePickerComponent` | Missing | Accessible custom pickers are hard (dialog/combobox semantics, keyboard grid, screen-reader announcements). Mobile browsers' native pickers are often better. Decide whether to build or wrap native, and what "Next Week" means (Monday? +7 days?). |
| US-CAL-05 | Click a task to open the detail drawer | Missing | Reuses `TaskSliderDrawer` | Missing | Depends on Kanban. Edits made in the drawer must update the calendar reactively (live query handles it). |
| (plan) | Month / Week / Day views | Missing | `Week` and `Day` components | Missing | **No user stories exist for Week and Day views** in this doc, though `implementation.md` has them in the deliverables and acceptance criteria. |

## 3. Gaps in the requirements themselves

1. **Week and Day views have no stories or acceptance criteria**, but the plan schedules them.
2. **Time zones and dates.** SQL stores `due_date DATE` and `due_time TIME` with no zone. A user who travels or two devices in different zones will see tasks shift or mismatch. Decide: floating local time (store as written) or a zone-aware instant plus the user's zone.
3. **All-day vs timed items.** Tasks may have a date but no time; the Day view needs a rule for where they sit.
4. **"Tasks and scheduled events"** (plan, `GET /calendar/events`) implies a separate event concept, but there is no `events` table or story. Either add events (meetings, blocks) or drop the wording. As written, the endpoint duplicates `GET /tasks` filtered by date.
5. **Time range / pagination** for `startDate` to `endDate` queries is undefined (max span).
6. **Drag-to-reschedule** and creating a task by clicking an empty day are common expectations and are not mentioned.
7. **Recurring tasks, reminders and notifications** are out of scope but not stated as such.
8. **Locale:** week start, date format, 12/24-hour time.
9. **"Today" must come from the clock**, not a constant; the doc's "today = 24" is only a prototype artifact and should be removed from any acceptance criteria that get reused.

## 4. Technical and non-functional gaps

- **Accessibility:** month grids should follow the ARIA grid pattern (arrow-key navigation, `aria-selected`, `aria-current="date"`), with a text alternative for chip colors (priority must not be color-only).
- **Performance:** many tasks per day need the `+N more` rule plus a day popover; Week/Day views need layout for overlapping items.
- **Backend:** `GET /calendar/events` has no validation (date format, range cap), no ownership filtering is specified, and it depends on `tasks` existing (Phase 2).
- **Dexie:** index `dueDate` for range queries.
- **Testing:** none exist in (B). Needed: pure date-math unit tests (month boundaries, leap years, DST changes, week start), component tests for overflow, a11y keyboard tests for the picker.
- **Soft UI:** the doc specifies an inset glow for the current day marker and hover elevation; keep within existing `shadow-soft-*` tokens.

## 5. Recommended actions

| Priority | Action | Phase |
|---|---|---|
| High | Decide the time model (floating vs zone-aware) and all-day rule before the Phase 2 task schema is final | Before 2 |
| High | Write stories and acceptance criteria for Week and Day views | Before 3 |
| Medium | Decide picker approach (custom vs native wrapper) | Before 3 |
| Medium | Resolve "events" vs "tasks"; drop or specify `GET /calendar/events` | 3 |
| Medium | Define navigation bounds and locale behavior (week start, formats) | 3 |
| Low | Drag-to-reschedule, quick-add on empty day | Later |

## 6. Open questions
1. Are due times floating local times or fixed instants?
2. Do we need real calendar events beyond tasks?
3. How far can the user navigate in the past and future?
4. Build a custom picker, or enhance the native one?

## 7. Resolution (2026-10-24)

**Status key:** *Resolved (code)* is implemented and tested. *Resolved (docs)* is decided and written into the requirements and `implementation.md`. *Decided* is settled and will be built in the named phase. *Open* still needs work or a decision. *Deferred* and *Accepted* are conscious non-goals.

| Gap | Status | Outcome |
|---|---|---|
| No stories for Week and Day views | Resolved (docs) | US-CAL-06 and US-CAL-07 written |
| Time zone model; all-day vs timed | Resolved (docs) | Floating local date plus optional time; Monday week |
| "Events" vs tasks; redundant endpoint | Resolved (docs) | No events in v1; endpoint dropped in favor of `GET /tasks?from=&to=` |
| Navigation bounds; locale | Resolved (docs) | 10 years either side; "Today" button; Monday start (other locales deferred) |
| Picker approach | Resolved (docs) | Custom accessible popover with native fallback on touch devices |
| Accessibility (ARIA grid, non-color priority cues) | Resolved (docs) | In US-CAL-01 amendment |
| Quick-add on an empty day | Resolved (code) | Day view "Add task" opens the drawer with the date set |
| Drag-to-reschedule | Open | Nice-to-have; not in v1 scope yet |
| Recurring tasks, reminders | Deferred | Out of scope |
| Month/Week/Day views, date picker, date math, navigation bounds, API range cap | Resolved (code) | Built and tested (ARIA grid keyboard model, Monday weeks, leap years, month-end clamping, ten-year bounds, 366-day range cap); visuals need a manual check |
