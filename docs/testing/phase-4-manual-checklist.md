# Phase 4 manual test checklist (Dashboard and analytics)

Automated tests cover the maths (week boundaries, local midnight, rounding, streaks, trends), the live updates, the keyboard/tooltip behaviour and the fact that the page makes no network requests. They cannot judge how the page looks, so these checks are for a person in a browser.

**Setup:** start the database, the API and the app as in the earlier checklists, then sign in at http://localhost:4401/. No backend change was needed for this phase. Seeing real numbers needs some data: use **Load sample data** on the Kanban board, and complete one or two Focus sessions (set Focus to 1 minute on the Focus Timer page to do it quickly).

Tick each box and note anything odd at the bottom. Starred items (*) are worth repeating in a narrow window.

## 0. Pages and headings
- [ ] Dashboard is the first item in the sidebar and `/analytics` (typed in the address bar) lands on it.
- [ ] Every page (Dashboard, Kanban Tasks, Schedule, Notepad, Focus Timer) shows one large page title at the top of its content, and the header shows only the app name.

## 1. Empty state (a brand-new account)
- [ ] The four cards read **0**, **0 h**, **—** ("Add tasks to see your progress") and **0**.
- [ ] No trend line appears under the focus cards.
- [ ] The weekly chart shows seven empty days and "No focus sessions this week yet" with a **Start a focus session** link.
- [ ] "Tasks by priority" says "No tasks yet" with a link to the board.
- [ ] The streak shows **0 days** and "Complete a focus session to start a streak."
- [ ] Nothing says `NaN`, `undefined` or `Infinity`.

## 2. Numbers follow your work
- [ ] Complete a Focus session: **Completed Pomodoros** goes up by one and **Total focus time** goes up by the session length (a 1-minute session shows `0 h`, and the "minutes logged" line shows 1).
- [ ] Skipping or resetting a session adds nothing; finishing a break adds nothing.
- [ ] Mark a task Done on the board: **Completion rate** updates (for example 1 of 4 tasks done = 25%).
- [ ] Archive the Done tasks: the rate drops (this is by design: only non-archived tasks count; if everything is archived it shows "—").
- [ ] Add a note: **Notes** goes up by one; delete it: it goes down.
- [ ] The trend line under the focus cards shows a change versus the previous 7 days once you have activity ("+2 vs previous 7 days").
- [ ] Navigating from the Focus Timer straight to the Dashboard already shows the new numbers.

## 3. Weekly chart
- [ ] Seven columns, Monday first and Sunday last, each with the weekday and date; today has a short underline and bold label.
- [ ] A day with sessions shows its count above a bar; the busiest day is marked **Peak**; taller bars mean more sessions.
- [ ] Hovering a column, and tabbing to it with the keyboard, shows a tooltip with the exact Pomodoros and focus hours; Esc closes it.
- [ ] **View as table** replaces the chart with a table of the same numbers (7 rows, today marked); **View as chart** switches back.
- [ ] The bars are clearly visible against their grey-green track in the light theme (they should be dark teal, not pale blue).
- [ ] * In a narrow window the seven columns still fit without overlapping labels.

## 4. Tasks by priority
- [ ] High / Medium / Low show a task count and a percentage, and the three percentages add up to 100.
- [ ] The bar lengths match the percentages; the Medium bar is a deep gold in the light theme and clearly visible.
- [ ] Changing a task's priority on the board changes the split straight away.

## 5. Focus streak
- [ ] With a session done today the card says "Today's session is done" and shows the streak length; the **Start a focus session** button disappears.
- [ ] To see the "at risk" message, you need a session yesterday and none today. You can fake it by changing the computer clock, or just check the wording appears when the app is opened the next day.

## 6. Privacy and offline
- [ ] With the browser's network tab open, loading and using the Dashboard makes no requests of its own (apart from the page's normal assets).
- [ ] Turn the network off (or stop the API) and reload: the Dashboard still shows your numbers.

## 7. Look and feel
- [ ] Light and dark themes both look right: card shadows, accent tiles (blue, gold, green), chart, priority bars.
- [ ] Text is easy to read on every card in both themes (nothing faint or washed out).
- [ ] Zoom to 200%: nothing overlaps or is cut off.
- [ ] Keyboard only: Tab reaches the chart columns and the table toggle in a sensible order, and a focus ring is visible on each.

## Notes
Record problems here (what you did, what you expected, what happened):
