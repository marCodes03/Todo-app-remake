# Gap Analysis: Notepad & Knowledge Capture

> **As of 2026-10-24.** Baselines: **(P)** prototype as described in `notepad-requirements.md`, **(A)** plan in `implementation.md` Phase 3, **(B)** real Angular + Express build.
> **Status legend:** Done, Partial, Missing, Conflict.

## 1. Summary

The notepad exists **only in the prototype**, and even there it is a plain textarea: no Markdown rendering, no delete, no persistence. In the real build `/notepad` is a placeholder and there is no `notes` table or endpoint. The plan asks for substantially more than the prototype (preview mode, delete with confirmation, debounced Dexie autosave, AI actions), so most "gaps" here are new work rather than ports. Two items need early decisions because they affect security and data safety: **Markdown sanitization** and the backend's **100 KB request limit**.

## 2. Requirement-by-requirement

| ID | Requirement | Prototype (P) | Plan (A) | Real build (B) | Gap / action |
|---|---|---|---|---|---|
| US-NOT-01 | Multi-note sidebar, New button, active highlight | Partial: list, excerpt, "Untitled", New, active highlight. No real timestamps, no empty state | `NoteSidebar` with truncation, relative timestamps, "+ New Note" | Missing | Needs a real `updatedAt` and relative-time formatting, an empty state, ordering by `updatedDate` descending (plan), and list performance for many notes. |
| US-NOT-02 | Per-keystroke autosave, word count | Done in memory (no debounce) | Dexie, **300 ms debounce** | Missing | **Conflict:** prototype says debouncing is unnecessary; the plan requires it once writes hit IndexedDB. A debounce creates a data-loss window: flush pending saves on blur, route change, `visibilitychange` and `beforeunload`. Define a "saved / saving" indicator. |
| US-NOT-03 | Extract `- [ ]` lines into Kanban tasks | Done (regex; MEDIUM, 2 poms, due today) | AI Actions menu: "Summarize Note", "Extract Action Items" | Missing | Re-running extraction **creates duplicates** (nothing marks a line as extracted). Decide: tag the line, store a link to the created task, or confirm before creating. Depends on Kanban (Phase 2). Backend `summarize-note` depends on Phase 5. |
| (plan) US-NOT-04 | Not defined in this doc | n/a | Plan says `US-NOT-01` to `04`: Markdown preview, delete with confirmation | Missing | See section 3. |

## 3. Gaps in the requirements themselves

1. **`US-NOT-04` is missing.** `implementation.md` references `US-NOT-01` to `US-NOT-04`; this doc stops at 03. The unwritten story is presumably Markdown preview and note deletion. Write it.
2. **Markdown dialect unspecified.** Plan says "GitHub-flavored markdown (headers, bold, code blocks, lists, task checkboxes, tables)". Needs: link handling, images (allowed? remote loading is a privacy leak), raw HTML (disallowed?), syntax highlighting, and whether clicking a task checkbox in preview edits the source.
3. **"Preserves cursor buffer state when toggling"** (plan acceptance) is vague: define whether it means scroll position, caret position, or selection.
4. **Delete behavior** is undefined: confirmation modal text, undo, and soft delete for sync.
5. **Limits are missing:** max note size, max number of notes, title length (SQL title is `VARCHAR(255)`).
6. **Search across notes** is implied by `US-AUTH-04` but not specified here.
7. **Note-to-task linkage** (from US-NOT-03) has no data model.
8. **Conflict handling:** two devices editing one note will lose edits under last-write-wins; confirm that is acceptable for long-form text or consider keeping a conflict copy.

## 4. Technical and non-functional gaps

- **Security: XSS.** Rendering Markdown to HTML is the first place user-authored content becomes markup. Use a vetted parser plus a sanitizer (for example `marked` + `DOMPurify`) with a strict allowlist; never bind raw output with `bypassSecurityTrustHtml`. Block `javascript:` links and make external links `rel="noopener noreferrer"`. Tokens live in `localStorage`, so an XSS here would expose them (see the auth gap analysis).
- **Backend limit:** `app.ts` sets `express.json({ limit: '100kb' })`. A long note, or a Phase 6 sync batch containing several notes, can exceed it and fail with 413. Raise the limit for notes/sync routes only, and set a documented maximum note size.
- **Backend:** no `notes` migration yet (plan SQL needs `deleted_at`, already folded into `implementation.md`), no endpoints, no ownership checks, no validation; `PUT /notes/:id` full-body overwrite is lossy under concurrency.
- **Dexie:** `notes` store is per user; index `updatedDate` for ordering.
- **Accessibility:** editor needs a label for the title and body; the preview toggle should expose pressed state; sidebar list should be a listbox or list with current-item semantics; preview output must keep heading order and use semantic task-list markup.
- **Performance:** large notes in a plain `<textarea>` are fine, but Markdown re-render should be debounced separately from saving.
- **Testing:** none exist in (B). Needed: debounce/flush tests, sanitizer tests with hostile payloads, extraction regex tests (nested lists, `- [x]`, indentation, `*` bullets).

## 5. Recommended actions

| Priority | Action | Phase |
|---|---|---|
| High | Choose Markdown parser and sanitizer; write the supported syntax and link/image policy | Before 3 |
| High | Define flush-on-leave rules for debounced autosave | 3 |
| High | Plan the body-size limit and raise the JSON limit for note/sync routes | 3 |
| Medium | Write `US-NOT-04` (preview, delete) and note-size limits | 3 |
| Medium | Make task extraction idempotent (link or mark extracted lines) | 3 (after Kanban) |
| Low | Note search, conflict copies, export | Later |

## 6. Open questions
1. Are remote images and raw HTML allowed in preview?
2. Should clicking a checkbox in preview update the note text?
3. What is the maximum note size?
4. How should extracted tasks be linked to their source note?

## 7. Resolution (2026-10-24)

**Status key:** *Resolved (code)* is implemented and tested. *Resolved (docs)* is decided and written into the requirements and `implementation.md`. *Decided* is settled and will be built in the named phase. *Open* still needs work or a decision. *Deferred* and *Accepted* are conscious non-goals.

| Gap | Status | Outcome |
|---|---|---|
| Missing `US-NOT-04` | Resolved (docs) | Written (Markdown preview and deletion) |
| Markdown dialect, sanitization, image/link policy | Resolved (code) | `marked` + `DOMPurify` allowlist; 8 sanitizer tests covering dozens of payloads incl. script/onerror/iframe/svg, `javascript:` in several encodings, remote and SVG images, class/id smuggling; the only raw-HTML binding is one audited component |
| 100 KB JSON limit would block notes and sync | Resolved (code) | Notes routes behind auth accept 1 MB; 200,000-character cap enforced by zod and a DB `CHECK`; 413/400 now returned instead of 500; tested. Sync batches (Phase 6) will need their own limit |
| Debounce data-loss window | Resolved (code) | `Autosaver`: coalescing, serialized writes, retry, flush on blur / note switch / route change / tab hide / unload; unload flush is best effort |
| Duplicate tasks on repeated extraction | Resolved (code) | Idempotent by normalized text per note; reports created vs already-extracted; tested |
| Delete behavior, size limits, timestamps, empty state | Resolved (docs) | In US-NOT-01, 02 and 04 |
| Conflict handling for long-form text under last-write-wins | Open | Decide in Phase 6 whether to keep a conflict copy |
| Notepad UI, backend API, tests | Resolved (code) | Built; layout, caret/scroll preservation and the unload flush need a manual check |
| Note search | Resolved (code) | The global search filters the note list by title and body |
