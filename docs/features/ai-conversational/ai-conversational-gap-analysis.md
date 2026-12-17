# Gap Analysis: AI & Conversational Integration ("Aether Copilot")

> **As of 2026-10-24.** Baselines: **(P)** prototype as described in `ai-conversational-requirements.md` (keyword/regex simulation, no model), **(A)** plan in `implementation.md` Phase 5, **(B)** real Angular + Express build.
> **Status legend:** Done, Partial, Missing, Conflict.

## 1. Summary

There is **no AI in the real build** and none in the prototype: everything is string matching against hard-coded templates. The plan (Phase 5) describes an LLM gateway with an offline heuristic fallback. The prototype's heuristics are much weaker than the plan assumes (for example, due dates are always "tomorrow"), so the "offline fallback" is a feature that still has to be built, not ported. This feature also has the most **security and privacy decisions** of any in the project: provider choice, key handling, prompt injection, data sent to third parties, and cost control.

## 2. Requirement-by-requirement

| ID | Requirement | Prototype (P) | Plan (A) | Real build (B) | Gap / action |
|---|---|---|---|---|---|
| US-AI-01 | Floating trigger and drawer; online/offline badge; persisted history | Partial: trigger and drawer work; status badge is static "Online"; no history | Frosted drawer, real `navigator.onLine` badge, `aiMessages` in Dexie | Missing | Badge must reflect real state (note: browser online is not the same as API reachable). Needs persisted history, a "clear history" action, and a decision on whether chat history syncs across devices. |
| US-AI-02 | Natural-language task creation with preview card | Partial: priority and pomodoro count parsed; **due date is always tomorrow**; no time, no weekday; only "Add to Kanban" | Dates ("tomorrow", "3pm", day names), "N pomodoros", priority; preview with Add / Edit / Dismiss | Missing | Real date/time parsing (relative dates, weekdays, times, locale, time zone). Add "Edit Before Adding" and "Dismiss". Handle ambiguity ("Friday" when today is Friday). The plan's own example ("tomorrow at 3pm") fails in the prototype. |
| US-AI-03 | AI Deconstruct into subtasks | Partial: four fixed template lists; always appended | 3 to 7 subtasks from the backend with interactive preview and "Accept Subtasks" | Missing | Preview, deselect and edit before accept; append vs replace; use the task description, not just the title. |
| US-AI-04 | Focus recommendation | **Fake:** always the same hard-coded task | Suggest an urgent task with a button that starts the timer bound to it | Missing | Must rank real tasks (due date, priority, remaining pomodoros). Needs a documented, testable ranking rule that works offline. Handle "no tasks". |
| US-AI-05 | "Deconstruct" in chat | Fake: canned display-only list, writes nothing | Not in plan | Missing | Either delete this story or route it to the same flow as US-AI-03 (the button and the chat should do the same thing). |
| US-AI-06 | Note action-item extraction | Done (regex) | "AI Actions" menu in note editor, `summarize-note` endpoint | Missing | Same as `US-NOT-03` (duplicates on re-run). Summarization needs the LLM. |
| US-AI-07 | Fallback response | Done (template) | Not in plan | Missing | Define behavior for unrecognized input when the model is unavailable. |

## 3. Gaps in the requirements themselves

1. **Provider is undecided.** Plan says "Claude API / Gemini API / OpenAI API". Choose one (or an abstraction) and record model, limits and cost.
2. **Fallback parity.** The plan wants the server to return "structured heuristic responses" if the LLM is unavailable *and* the client to have a regex fallback offline: two heuristic implementations. Specify one shared behavior (and ideally one shared module) to avoid divergence.
3. **No privacy requirement.** Notes and tasks would be sent to a third party. Needs an explicit disclosure, an opt-in switch, and a statement of what is sent and retained.
4. **No limits or quotas:** per-user rate, message size, tokens per day, timeouts, and what the UI shows when exceeded.
5. **No definition of "mindful coaching"** beyond a recommendation string; no acceptance criteria for quality.
6. **Story numbering:** plan covers `US-AI-01` to `06`; this doc adds `07` (fallback). Align.
7. **Streaming:** plan mentions "streaming or structured responses"; pick one for v1.
8. **Languages:** only English patterns exist; state the supported locales.
9. **Quick chips** ("Schedule tomorrow", "Focus next", "Deconstruct task") have no acceptance criteria.

## 4. Technical and non-functional gaps

**Security and privacy (design-time; no code exists yet):**
- **Prompt injection.** Task titles and note bodies are untrusted text that will be placed into prompts. A malicious note can try to steer output. Treat all model output as untrusted: validate against a zod schema (title length, enum priority, bounded subtask count) before anything is created, and never render model output as HTML.
- **Keys and routes.** Provider keys only on the server (`ai.config.ts` from env), never in the frontend bundle. All `/api/v1/ai/*` routes must require `requireAuth`, and need per-user rate limiting and cost caps. Rate limiting does not exist anywhere yet (planned for Phase 6; AI should not ship before it).
- **Data minimization:** send only the fields needed; log requests without content; set provider retention options where available.
- **Abuse and failure:** request timeouts, retries with backoff, circuit-breaker to the heuristic path, and no leaking of provider errors to the client (the existing error middleware already hides 500 details).
- **Request size:** the 100 KB JSON limit applies; define max note length sent for summarization.

**Quality and UX:**
- No evaluation set for parsing and decomposition quality; add a fixture list of prompts with expected outputs, run against the heuristic path in CI and against the model manually.
- Accessibility: chat log needs `role="log"` with polite announcements, focus management on open and close (already a prototype pattern), keyboard-reachable chips, and non-color-only user vs assistant distinction.
- `aiMessages` store: size cap and retention; contains user text, so it must be cleared on logout or kept under the per-user database.
- **Testing:** none exist in (B). Needed: unit tests for the parser (dates, weekdays, times, priority, counts), supertest tests for the AI routes with a mocked provider (auth required, validation, rate limit, fallback on failure), component tests for the preview card actions.

## 5. Recommended actions

| Priority | Action | Phase |
|---|---|---|
| High | Choose provider, model and per-user quota; write the privacy disclosure and opt-in | Before 5 |
| High | Specify schema validation for every model response and the prompt-injection stance | Before 5 |
| High | Do not ship AI routes before auth-aware rate limiting exists | 5 (pull rate limiting forward) |
| Medium | Build one shared heuristic parser (real date/time handling) used offline and as the server fallback | 5 |
| Medium | Replace the hard-coded recommendation with a ranking over real tasks | 5 |
| Medium | Merge US-AI-05 into US-AI-03; align story numbering with the plan | Docs |
| Low | Streaming, more locales, quality evaluation harness | Later |

## 6. Open questions
1. Which LLM provider and model, and what monthly cost ceiling?
2. Is sending note and task text to a third party acceptable by default, or opt-in only?
3. One shared heuristic implementation for client and server, or two?
4. Should chat history sync across devices or stay local?

## 7. Resolution (2026-10-24)

**Status key:** *Resolved (code)* is implemented and tested. *Resolved (docs)* is decided and written into the requirements and `implementation.md`. *Decided* is settled and will be built in the named phase. *Open* still needs work or a decision. *Deferred* and *Accepted* are conscious non-goals.

| Gap | Status | Outcome |
|---|---|---|
| Provider undecided | Resolved (docs) | Gemini behind a provider-agnostic interface |
| Privacy / consent | Resolved (docs) | Cloud AI opt-in, off by default, with disclosure (US-AI-08) |
| Two heuristic implementations | Resolved (docs) | One shared module for client and server fallback |
| Prompt injection and untrusted output | Resolved (docs) | zod-validated outputs, never rendered as HTML, bounded sizes |
| Auth and rate limiting on AI routes | Resolved (docs) | Required for every `/api/v1/ai/*` route; auth rate limiter already exists as a pattern |
| Date always "tomorrow"; no time/weekday parsing | Resolved (docs) | US-AI-02 amended: real parsing, undated when unclear |
| Hard-coded recommendation | Resolved (docs) | Ranking rule in US-AI-04 |
| Chat "deconstruct" is display-only | Resolved (docs) | Merged into US-AI-03 |
| Per-user quotas and monthly cost ceiling | Open | Set numbers before Phase 5 |
| Streaming vs structured responses; locales; quality evaluation set | Open | Decide at the start of Phase 5 |
| Implementation, tests with a mocked provider | Decided | Phase 5 |

## 8. Phase 5 outcome (2026-10-29)

| Gap | Status | Outcome |
|---|---|---|
| Provider, privacy, one heuristic module, prompt injection, auth plus rate limits | Resolved (code) | Gemini behind a provider interface; opt-in consent enforced on the server with an in-app disclosure; the local helper is the only fallback; user text is delimited and sanitized and every answer is schema-validated; login required and per-IP, per-user and shared limits applied |
| Date always "tomorrow"; no time or weekday parsing | Resolved (code) | A real parser with about 90 test cases; unclear wording leaves the task undated and says so |
| Hard-coded recommendation | Resolved (code) | Documented ranking rule, local and offline |
| Chat "deconstruct" is display-only | Resolved (code) | Opens the same suggestions dialog as the task drawer |
| Per-user quotas and monthly cost ceiling | Resolved (code), with a caveat | 50 per user per day, shared caps, cooldowns and a kill switch; no dollar ceiling because the free tier cannot charge. The shared limits are conservative guesses to compare against AI Studio |
| Streaming vs structured responses | Resolved (docs) | Structured replies shown when complete |
| Real model behaviour | Resolved (code) | Found live: slow default model (switched to Flash-Lite) and times returned with seconds (now accepted) |
| Locales other than English; a model-quality evaluation set | Open | Not built |
| Summarize-note against the live model | Open | Covered by tests only; try it from the Notepad |
| Retention and the free-tier "may be used to improve products" wording | Accepted | Disclosed in the settings panel; enabling billing changes Google's terms, so review them if you do |
