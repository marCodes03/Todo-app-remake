# Phase 3 manual test checklist (Notepad, Calendar, date picker)

Automated tests cover the logic: the Markdown sanitizer against hostile input, autosave timing and ordering, task extraction, date math, the keyboard model, and the API. They cannot see the screen or feel typing, so these checks are for a person in a browser.

**Setup:** `docker-compose up -d`; in `backend/` run `npm run db:migrate` (applies `003`) and `npm run dev`; in `frontend/` run `npm start`. Sign in at http://localhost:4401/. If you tried Phase 2 earlier, keep that account: the local database upgrades in place and your tasks should still be there (check this first).

Tick each box and note anything odd at the bottom. Starred items (*) are worth repeating in a narrow window or on a phone.

## 0. Upgrade
- [ ] An account that already had Phase 2 data still shows its tasks on the Kanban board and its timer settings.

## 1. Notepad: basics
- [ ] **Notepad** shows "No notes yet" with **Create your first note** and **Add a welcome note**.
- [ ] **Add a welcome note** creates and opens "Welcome to your notes".
- [ ] **New note** creates a note and puts the cursor in the title field.
- [ ] Type a title and a body. The status reads "Unsaved changes", then "Saved" about a third of a second after you stop typing. Typing feels smooth (no stutter, no caret jumps).
- [ ] Reload the page: the note and its text are still there.
- [ ] The list shows newest-edited first, with a short excerpt and a relative time ("just now", "5 min ago").
- [ ] The word count updates as you type.
- [ ] Type a few words and immediately click another note, then come back: nothing was lost.
- [ ] Type, then immediately go to Kanban and back: the last words are saved.
- [ ] Type and quickly close the tab, then reopen: the last words survive (this one is best effort; note what you see).

## 2. Markdown preview
- [ ] Write a heading, bold, italic, a bulleted and numbered list, a quote, inline code, a code block, a link and a table, then press **Preview**: each renders sensibly in light and dark themes.
- [ ] `- [x] done` and `- [ ] open` render as read-only boxes (clicking them does nothing).
- [ ] Press **Edit** again: your text, scroll position and caret are where you left them.
- [ ] External links open in a new tab; `[x](javascript:alert(1))` does nothing when clicked.
- [ ] Pasting `<script>alert(1)</script>` or `<img src=x onerror=alert(1)>` shows the text and runs nothing.
- [ ] `![pic](https://example.com/a.png)` does **not** load an image (it shows "[image: pic]").
- [ ] A very long note (paste 100k+ characters) still saves; near 200,000 characters a counter appears and you cannot type past the limit.

## 3. Extract tasks, delete, search
- [ ] In a note, write `- [ ] call Sam` and `- [ ] send report` and press **Extract tasks**: a toast says 2 tasks were created, and they are on the Kanban board in To Do, due today, Medium priority, with "From note: ..." in the description.
- [ ] Press **Extract tasks** again: nothing new is created and the toast says they were already turned into tasks.
- [ ] Add a third `- [ ]` line and extract again: only that one is created.
- [ ] The trash icon asks for confirmation; after confirming, a toast offers **Undo** and the note comes back.
- [ ] The header search box (Ctrl/Cmd+K) filters the note list by title and body; clearing it restores the list.

## 4. Calendar: month view
- [ ] **Schedule** opens on the current month with today highlighted by more than color (a filled circle).
- [ ] Tasks with due dates appear on their days; a day with more than three shows **+N more**.
- [ ] Priority is readable without color (a letter H/M/L on each item); done tasks are struck through; overdue open tasks show a clock icon.
- [ ] Previous / Next / Today change the month; the title announces the new month to a screen reader (optional).
- [ ] Tab into the grid, then use arrow keys, Home/End, PageUp/PageDown: the focus ring moves one day, week or month and the selected day follows. Enter opens that day.
- [ ] Clicking a task opens its drawer; closing it returns focus to where you were.
- [ ] Navigation stops at ten years before and after today (Next/Previous become disabled).
- [ ] * In a narrow window the grid stays usable (cells shrink, nothing overflows the page horizontally).

## 5. Calendar: week and day views
- [ ] **Week** shows Monday to Sunday with today marked; each day lists its tasks (all-day first, then timed in order).
- [ ] Previous/Next move by a week; switching to **Month** or **Day** keeps the same date selected.
- [ ] **Day** separates "All day" from "Scheduled", sorted by time; an empty day says "Nothing scheduled".
- [ ] **Add task** on a day opens the drawer with that date already filled in; saving puts the task on that day.
- [ ] The view you chose (Month/Week/Day) is remembered after a reload.
- [ ] Typing in the header search filters the calendar; **Clear** next to the "Filtering by" note resets it.
- [ ] Archived and deleted tasks never show up.
- [ ] * In a narrow window, week days stack in one column.

## 6. Date picker (task drawer)
- [ ] In a task's edit form, **Due date** is a button; it opens a month grid with today outlined and the selected date filled.
- [ ] Mouse: click a day to select it; the popover closes and the button shows the date.
- [ ] Keyboard: Tab to the button, Enter to open, arrow keys move the focused day, Home/End/PageUp/PageDown work, Enter picks, Esc closes **only the picker** (the drawer stays open) and focus returns to the button.
- [ ] Shortcuts: **Today**, **Tomorrow**, **Next Monday** (the coming Monday), and **Clear** (only visible when a date is set).
- [ ] The **Due time** field is disabled until a date is chosen, and cleared when the date is cleared.
- [ ] Clicking outside the picker closes it without changing the date.
- [ ] * On a phone or tablet the due date uses the device's native date picker instead.

## 7. Cross-checks
- [ ] Create a task with a due date from the Kanban drawer and see it on the calendar immediately; change its date from the calendar drawer and see the Kanban card update.
- [ ] Light and dark themes look right for the notepad (editor, list, preview) and calendar (grid, chips, today marker, popover).
- [ ] Zoom to 200%: nothing overlaps or gets cut off in either view.

## Notes
Record problems here (what you did, what you expected, what happened):
