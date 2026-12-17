# Feature Requirements: Notepad & Knowledge Capture

> **Status note:** Describes `#view-notepad` as implemented. Notes live in `state.notes` (in-memory, two seeded demo notes) — there is no IndexedDB table, no markdown rendering/preview mode, and no delete-with-confirmation flow for notes (unlike tasks, which do have one). These gaps are called out below rather than described as working.

## 1. Feature Overview
The **Notepad** is a lightweight scratchpad: a sidebar list of notes plus a title + body editor, with one "AI Extract Tasks" action that scans the current note for unchecked markdown checkboxes and turns them into Kanban tasks.

---

## 2. User Stories & Acceptance Criteria

### User Story 1: Multi-Note Sidebar
**ID:** `US-NOT-01`
**As a** researcher or project developer
**I want to** maintain multiple notes listed in a sidebar
**So that** I can organize distinct topics.

#### Acceptance Criteria
1. The sidebar lists all notes in `state.notes`, each showing its title (or "Untitled" if blank) and a short excerpt of its body.
2. A "New" button at the top of the sidebar creates a note and immediately selects/loads it into the editor.
3. The selected note has the active Soft UI highlight (Celeste background); others are plain surface cards.
4. **Not yet implemented:** a human-readable "last updated" timestamp per note (the data model has no `updatedAt` field wired to real time — the two seed notes show static strings like "10 mins ago" that never change), and an explicit empty-state message when `state.notes` is empty (the sidebar would currently just render nothing).

---

### User Story 2: Real-Time Editing & Autosave (in-memory only)
**ID:** `US-NOT-02`
**As a** fast-paced note taker
**I want** every keystroke to save automatically
**So that** I don't lose work to an accidental navigation.

#### Acceptance Criteria
1. Typing in the title or body input immediately updates the corresponding note object in `state.notes` — there is no explicit Save button and no debounce delay (each keystroke commits straight to the in-memory object, which is cheap enough at this scale that debouncing isn't needed).
2. A live word count updates in the editor header as the body changes.
3. **Not yet implemented:** persistence to IndexedDB. "Autosave" here means "saved to the in-memory session state," not "saved to disk" — closing the tab or reloading the page loses all edits and new notes, reverting to the two seeded demo notes.

---

### User Story 3: AI-Assisted Action Item Extraction
**ID:** `US-NOT-03`
**As a** writer or meeting participant
**I want to** convert unchecked checkbox lines in a note into Kanban tasks
**So that** action items don't get lost in free-form notes.

#### Acceptance Criteria
1. "AI Extract Tasks" scans the active note's body line-by-line for the markdown pattern `- [ ] <text>` and creates one `MEDIUM`-priority, 2-Pomodoro Kanban task per match, due today, with a description noting which note it came from.
2. A toast reports how many tasks were extracted, or tells the user no unchecked items were found.
3. This is pattern-matching, not an LLM call — see the AI & Conversational requirements doc for what "AI" means throughout this prototype.

---

## 3. Explicitly Deferred (not part of this prototype)
- A Preview/Edit mode toggle with rendered markdown (headers, bold, code blocks, lists, links). The editor is currently a single plain `<textarea>` — markdown is written but never rendered.
- Note deletion with a confirmation modal (tasks have this via `DeleteConfirmModalComponent`-equivalent; notes do not have an equivalent delete action at all yet).
- "Summarize Note" and "Format as Structured Markdown" AI actions.
- IndexedDB/Dexie persistence for the `notes` table.

---

## 4. Current Data Shape
```js
// state.notes[] — plain JS objects, no persistence
{ id: 'note-1', title: 'string', body: 'string (markdown, never rendered)', updatedAt: 'static display string' }
```

---

## 5. UI/UX Guidelines
Soft UI per `brand.md`: frosted sidebar pane, Soft UI card surfaces, Inter for body text and Geist for the title input — not neumorphic extrusion.

## 6. Stories and amendments for the Angular build (added 2026-10-24)

### Amendments
- **US-NOT-01:** notes are listed newest-updated first with real relative timestamps ("5 min ago") and an empty state with a "Create your first note" action.
- **US-NOT-02:** saving is debounced (300 ms) to Dexie. Pending edits are **flushed** on blur, route change, `visibilitychange` and `beforeunload`. The editor shows a "Saved" / "Saving..." status. Title is at most 255 characters; body at most 200,000 characters (default).
- **US-NOT-03:** extraction is **idempotent**: each note remembers which `- [ ]` lines it already turned into tasks (by normalized text), so running it again only creates tasks for new lines and reports how many were skipped.

### User Story 4: Markdown preview and note deletion
**ID:** `US-NOT-04` · **As a** writer **I want to** preview rendered Markdown and delete notes safely.
1. A toggle switches between Edit and Preview and preserves the scroll position and caret in the editor.
2. Preview renders GitHub-flavored Markdown (headings, emphasis, lists, task lists, tables, code blocks, links) through a sanitizer with a strict allowlist. **Raw HTML is not rendered, remote images are not loaded**, `javascript:` links are blocked, and external links open with `rel="noopener noreferrer"`. Task-list checkboxes in the preview are read-only.
3. Deleting a note requires a confirmation dialog naming the note, and offers an Undo toast afterwards (soft delete).
4. The preview toggle exposes its pressed state; the note list is keyboard navigable and marks the current note.
