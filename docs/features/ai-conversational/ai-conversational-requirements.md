# Feature Requirements: AI & Conversational Integration ("Aether Copilot")

> **Status note:** In this prototype, "AI" means client-side keyword/regex matching — there is **no LLM call, no `/api/v1/ai` gateway, and no network request of any kind** behind the Copilot drawer, the "AI Deconstruct" button, or "AI Extract Tasks." Everything responds instantly because it's pattern matching against a small set of hard-coded templates, not because of an "offline heuristic fallback" sitting in front of a real model. This document was substantially rewritten from the original (which described a two-tier online-LLM/offline-heuristic architecture) to describe what the Copilot actually does today.

## 1. Feature Overview
The Aether Copilot is a floating chat drawer plus two task-adjacent "AI" buttons (Deconstruct, Extract Tasks). All three are powered by simple string matching in `app.js` — `lower.includes('add task')`, keyword checks against the task title, a regex for `- [ ]` lines, etc. It's a convincing simulation of an assistant, not a connection to one.

---

## 2. User Stories & Acceptance Criteria

### User Story 1: Floating Copilot Trigger & Drawer
**ID:** `US-AI-01`
**As a** focused professional
**I want to** open and close an unobtrusive floating assistant drawer
**So that** I can consult the Copilot without losing context.

#### Acceptance Criteria
1. A floating circular trigger (`#ai-copilot-toggle`) sits fixed bottom-right with an ambient pulsing ring (Soft UI raised shadow, not neumorphic) and a sparkle icon; a second entry point exists in the header ("Copilot").
2. Clicking either trigger, or `⌘J`/`Ctrl+J`, slides open a frosted glass drawer from the right (`role="dialog" aria-modal="true"`); opening moves focus into the message input, and closing (close button, `Escape`, or toggling the FAB again) returns focus to whatever was focused before.
3. The drawer header shows a static "Online · Mindful Assistant" status with a pulsing Mint dot — this status does not reflect any real connectivity check, because there is nothing to connect to.
4. **Not yet implemented:** persisting chat history to IndexedDB (or anywhere) — the conversation resets every time the page reloads, and there is no "clear history" action (there's nothing to clear beyond the current in-memory session).

---

### User Story 2: "Natural Language" Task Creation
**ID:** `US-AI-02`
**As a** busy knowledge worker
**I want to** type something like *"add task Write API tests tomorrow 3 pomodoros high priority"*
**So that** a structured task gets built from it.

#### Acceptance Criteria
1. If the message contains "add task," "schedule," "create task," or "remind me," `parseNaturalLanguageTask()` extracts:
   - **Priority**: regex match against `high priority|urgent|critical` → `HIGH`, `low priority|minor` → `LOW`, else `MEDIUM`.
   - **Pomodoros**: regex match for a leading number before "pomodoro(s)"/"poms," else defaults to `2`.
   - **Due date**: always "tomorrow," literally `new Date() + 1 day` — words like "today" or a specific weekday are stripped out of the title but never actually parsed into a different date.
   - **Title**: whatever text remains after stripping the trigger phrase and the matched priority/pomodoro/date fragments.
2. The parsed result renders as a preview card in the chat stream with an "Add to Kanban" button; clicking it appends the task to `state.tasks` and re-renders the board.
3. **Not implemented** (present in the preview card concept but not built): an "Edit Before Adding" button, or a "Dismiss" button — the only action on the preview card today is "Add to Kanban."
4. No tag/category extraction (e.g. `#finance`) exists.

---

### User Story 3: "AI Deconstruct" Subtask Generation
**ID:** `US-AI-03`
**As a** project planner facing a daunting task
**I want to** click "AI Deconstruct" on a task
**So that** it gets broken into a few subtasks.

#### Acceptance Criteria
1. The Task Detail Drawer's "AI Deconstruct" button calls `generateSubtasksForTask(title)`, which does a keyword `includes()` check against the task title (`schema`/`database`/`postgres`, `auth`/`jwt`, `ui`/`component`/`bento`, or a generic fallback) and returns one of **four fixed template lists** — there is no real analysis of the task's description or any generative model involved.
2. A short `setTimeout` (600 ms) simulates "thinking" before the subtasks are appended, with a toast confirming how many were added.
3. **Not implemented:** an interactive preview where the user can deselect or inline-edit generated subtasks before accepting, or an "Append vs. Replace Existing" choice — generated subtasks are always appended directly.

---

### User Story 4: "What should I focus on?" Recommendation
**ID:** `US-AI-04`
**As a** user seeking deep focus
**I want** a suggestion for what to work on next
**So that** I skip decision fatigue.

#### Acceptance Criteria
1. If the message contains "focus," "next," or "what should i," the Copilot always recommends the same hard-coded task ("PostgreSQL Database Schema & Migrations") with a canned two-sentence response — it does not actually evaluate `state.tasks` for deadlines, priority, or remaining Pomodoro budget as the original spec described.
2. The response includes a "Start 25m Timer on This" button that binds that task to the Pomodoro timer, switches to the Pomodoro view, and starts the timer.
3. The dashboard's "Mindful Coach" bento cell shows a similarly static recommendation string, not a computed one.

---

### User Story 5: "Deconstruct" Chat Intent
**ID:** `US-AI-05`
**As a** user typing "deconstruct" or "subtask" into the chat
**I want** a breakdown response
**So that** I can see the Copilot's reasoning as chat, not just via the task-card button.

#### Acceptance Criteria
1. If the message contains "deconstruct" or "subtask," the Copilot replies with a fixed three-item list — this is a canned display-only response; unlike US-AI-03's button, it does **not** write anything into any task's actual `subtasks` array.

---

### User Story 6: Note Action-Item Extraction
**ID:** `US-AI-06`
**As a** writer
**I want to** convert note checkboxes into tasks
**So that** action items aren't lost in free text.

See the Notepad requirements doc (`US-NOT-03`) — this is the same regex-based `- [ ]` scan, triggered from the Notepad view rather than the Copilot drawer.

---

### User Story 7: Fallback Response
**ID:** `US-AI-07`
**As a** user asking anything else
**I want** some response rather than silence
**So that** the Copilot never feels broken.

#### Acceptance Criteria
1. Any message that doesn't match the patterns above gets a generic fallback mentioning today's completed-Pomodoro count — still just a template string with one live number substituted in, not a general-purpose reply.

---

## 3. Explicitly Deferred (not part of this prototype)
Everything in the original spec that implied a real backend or model:
- `POST /api/v1/ai/chat` / `POST /api/v1/ai/parse` Express endpoints.
- Any LLM provider integration (Claude API, Gemini, OpenAI) or server-held credentials.
- Streaming responses (SSE) or structured JSON card generation from a model.
- A genuine "offline heuristic fallback" — there's no online mode to fall back *from*; the heuristics are the only mode.
- Chat history persistence (Dexie `aiMessages` table or any other store).

---

## 4. UI/UX Guidelines
Soft UI per `brand.md` — diffuse layered shadows (`shadow-soft-*`), not the `shadow-neumorphic-raised`/`shadow-neumorphic-inset` classes named in the original spec, which don't exist anywhere in `styles.css`. Pastel gradient message bubbles, pulsing breathing ring on the FAB, and quick-chip suggestion pills are implemented as described.

## 5. Decisions and stories for the Angular build (added 2026-10-24)

### Decisions
- **Provider:** Gemini, called only from the Express gateway behind a provider-agnostic interface; the key stays on the server.
- **Opt-in:** cloud AI is **off by default**. Turning it on shows a disclosure of what is sent (the prompt plus the task or note text involved) and that it goes to a third party. With it off, the local heuristics handle everything.
- **One heuristic module:** a single shared module implements date/time parsing and task ranking, used offline in the browser and as the server's fallback, so the two never diverge.
- **Security:** every `/api/v1/ai/*` route requires authentication and per-user rate limits and size limits. All model output is validated against a zod schema before use (bounded lengths, enum priority, 3 to 7 subtasks) and is never rendered as HTML. Task and note text is treated as untrusted input to prompts.

### Amendments
- **US-AI-01:** the online/offline badge reflects real state (`navigator.onLine` and gateway reachability) and the opt-in setting. Chat history persists locally per user with a "Clear history" action.
- **US-AI-02:** parsing must handle today, tomorrow, weekday names ("Friday" means the next Friday, including today's weekday meaning next week), "next week", explicit dates, and times ("3pm", "15:00"). If a date cannot be understood the task is left **undated** and the preview says so; it must never silently default to tomorrow. The preview card offers Add to Kanban, Edit Before Adding, and Dismiss.
- **US-AI-03:** AI Deconstruct generates 3 to 7 subtasks from the title *and* description, shows an editable preview (deselect or rename), and lets the user choose Append or Replace. The chat "deconstruct" intent (**US-AI-05**) is merged into this flow: it opens the same preview for a selected task rather than printing a canned list.
- **US-AI-04:** the recommendation ranks real open tasks: overdue first, then earliest due date, then priority, then fewest remaining Pomodoros. With no tasks it says so. The same rule runs offline.
- **US-AI-07:** unrecognized input gets a fallback that lists what the Copilot can do.

### User Story 8: Opt-in cloud AI and privacy
**ID:** `US-AI-08` · **As a** privacy-conscious user **I want** control over what leaves my device **so that** I can use AI on my terms.
1. A settings toggle enables cloud AI; it is off for new users and can be turned off at any time.
2. When off, no AI request is sent to the server, and the Copilot says it is running locally.
3. Requests that exceed the quota, time out or fail fall back to the local heuristics with a short, non-alarming notice.

## 6. As built (2026-10-29)

Implemented as specified in section 5, with these differences:
- **Fallback:** the shared heuristic module lives only in the browser. When the server cannot or will not use the model it returns a typed error code (`AI_DISABLED`, `AI_CONSENT_REQUIRED`, `AI_QUOTA_USER`, `AI_QUOTA_GLOBAL`, `AI_UNAVAILABLE`, `AI_BAD_RESPONSE`, `AI_MISCONFIGURED`) and the browser answers locally. There is no second copy to keep in sync.
- **Consent** is recorded on the server (`users.ai_consent_at`) and enforced there, not just in the UI.
- **Model:** `gemini-flash-lite-latest`, chosen after measuring latency; configurable.
- **Chat intents:** messages starting with "add/create task", "remind me" or "schedule" create a preview card; "what should I focus on" ranks real tasks locally (no model call); "deconstruct/break down" lists open tasks and opens the same suggestions dialog as the task drawer; everything else goes to chat (cloud when available, local otherwise). Only parse-task, deconstruct, summarize-note and free chat use cloud allowance.
- **Date wording:** "Friday" is the next Friday after today (today's weekday means a week from today); "next Friday" is that weekday in the following Monday-to-Sunday week; a time with no date means today, or tomorrow if the time has passed; "next month", "someday", "soon" and similar leave the task undated with a note.
