# Phase 2 manual test checklist (Kanban, Pomodoro, shortcuts)

Automated tests cover the logic (ordering, archive rules, timer math, API ownership). They cannot see the screen or perform a real drag, so these checks are for a person in a browser.

**Setup:** `docker-compose up -d`, then in `backend/` run `npm run db:migrate` and `npm run dev`, and in `frontend/` run `npm start`. Open http://localhost:4401/signup and create an account. Use a desktop browser first; repeat the starred items (*) in a narrow window or on a phone.

Tick each box, and note anything odd at the bottom.

## 1. Empty state and sample data
- [ ] Kanban shows "Your board is empty" with **Create your first task** and **Load sample data**.
- [ ] **Load sample data** fills To Do (3), In Progress (1), Done (1) and shows **Archived (1)**.
- [ ] Sign out, sign up as a second account: its board is empty (no data from the first account).

## 2. Creating and editing tasks
- [ ] **New task** opens a right-hand drawer; the title field is focused.
- [ ] Saving with an empty title shows "A title is required." and does not close the drawer.
- [ ] Create a task with description, priority High, 3 Pomodoros, a due date and time, and two subtasks: it appears at the top of To Do.
- [ ] Open it (click the title): details show the priority, due date, Pomodoros 0/3 and subtasks.
- [ ] **Edit details** changes the fields and saves; **Cancel** discards edits.
- [ ] A task due yesterday shows an **Overdue** label (text, not only a color).
- [ ] Press **Esc** in the drawer: it closes and focus returns to the card you opened.
- [ ] Tab stays inside the drawer; Shift+Tab wraps backwards.

## 3. Moving tasks
- [ ] Drag a card from To Do to In Progress with the mouse; it lands where you dropped it and stays after a page reload.
- [ ] Drag within a column to reorder; the order survives a reload.
- [ ] Drag into Done: the title is struck through. Drag it back out: the strike-through goes.
- [ ] Without dragging: open a card's **⋮** menu and use **Move to ...**, **Move up** and **Move down**. Up is disabled for the first card, Down for the last.
- [ ] Arrow keys, Home and End move between menu items; Esc closes the menu and returns focus to **⋮**.
- [ ] * On a touch device, press and hold a card briefly to drag; swiping vertically still scrolls the page.
- [ ] With a screen reader (optional), a move announces "Moved <task> to <column>".

## 4. Search and filters
- [ ] Press **Ctrl/Cmd+K**: the search box in the header is focused (desktop widths).
- [ ] Typing "proposal" shows only matching cards and a "Showing N of M tasks" line with **Clear filters**.
- [ ] **Esc** in the search box clears the text; a second **Esc** leaves the box.
- [ ] The priority filter (All / High / Medium / Low) narrows the board and combines with search.
- [ ] While a filter is on, reordering and **Move up/down** still put cards in sensible places when you clear the filter.

## 5. Subtasks and Pomodoro budget
- [ ] Add a subtask in the drawer (Enter or the + button); toggle it with the mouse and with Space on the checkbox; the progress bar and the `done/total` badge on the card update.
- [ ] Remove a subtask with its × button.
- [ ] **+1** adds a completed Pomodoro.

## 6. Delete, undo, archive
- [ ] Delete from the card menu or the drawer asks for confirmation naming the task; **Cancel** keeps it.
- [ ] After confirming, a toast with **Undo** appears; Undo brings the task back in place.
- [ ] The archive icon in the Done header archives all Done tasks (toast says how many).
- [ ] Account menu → **Archived Tasks** lists them; **Restore** returns one to the top of Done; the trash button asks "Delete forever" before removing.
- [ ] A Done task completed more than 30 days ago is archived on the next load (hard to check by hand; the sample data includes one archived task).
- [ ] With more than 50 Done tasks, the column shows the newest 50 and a **Show all** link.

## 7. Focus timer
- [ ] **Focus Timer** page: dial shows 25:00 in Focus mode; Start counts down; Pause stops; Reset restores 25:00.
- [ ] The browser tab title shows `(MM:SS)` while running and drops it when paused.
- [ ] The header pill shows the same time on every page, and its play/pause button works from other pages (try Kanban).
- [ ] Switch away to another tab for a minute and come back: the time is correct (no drift).
- [ ] Settings: set Focus to 1 minute, start, and let it finish. You hear the three-note chime, the mode becomes Short Break, the timer does **not** auto-start, and today's count goes to 1.
- [ ] Complete four Focus sessions: the fourth is followed by a **Long Break**.
- [ ] Skip never adds to the count.
- [ ] Bind a To Do task ("Working on"), start: the task moves to In Progress; when the interval ends its Pomodoro count goes up by one.
- [ ] **Focus on this task** in a task drawer opens the timer page with that task bound and running.
- [ ] Turning "Play a sound" off silences the chime (the tab title flashes instead); the setting survives a reload.
- [ ] **Enable desktop notifications** asks the browser for permission; with it granted, finishing while the tab is hidden shows a notification.
- [ ] Reload while running: the timer resumes with the right time. Open the app in a second tab: both show the same timer, and only one credits the Pomodoro.
- [ ] Daily goal ring updates as you complete sessions; changing the goal updates the text.

## 8. Shortcuts and shell
- [ ] **Space** toggles the timer when nothing is focused, but types a space inside text fields and activates buttons normally.
- [ ] **?** (outside a text field) and account menu → **Keyboard Shortcuts** open the shortcut list; Esc closes it.
- [ ] Light and dark themes both look right on the board, cards, drawer, dial and toasts (check text contrast on badges and the overdue label).
- [ ] * Narrow window: columns stack, the header search hides, the sidebar opens from the menu button.
- [ ] Zoom to 200%: nothing overlaps or is cut off.

## Notes
Record problems here (what you did, what you expected, what happened):
