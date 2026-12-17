# Gap Analysis: Theme, Shell & Account Controls (Auth)

> **As of 2026-10-24.** Compares three baselines: **(P)** the static prototype as described in `auth-and-account-requirements.md`, **(A)** the plan in `implementation.md` (Phase 1), and **(B)** the real Angular + Express build in `frontend/` and `backend/`.
> **Status legend:** Done, Partial, Missing, Conflict (two sources disagree).
> **Not verified:** the Angular UI has unit tests but has not been checked in a browser. "Done" for UI items means implemented and built, not visually confirmed.

## 1. Summary

Phase 1 is built: theme engine, app shell, signup/login/refresh/logout/me/change-password, with 12 backend and 9 frontend tests passing. The biggest gaps are **in the requirements themselves**: the requirements doc has no stories for the auth flows that now exist, its story IDs disagree with `implementation.md`, and global search and keyboard shortcuts (`US-AUTH-04`) are not assigned to any phase.

## 2. Requirement-by-requirement

| ID | Requirement | Prototype (P) | Angular + Express (B) | Gap / action |
|---|---|---|---|---|
| US-AUTH-01 | Light/dark theme switch, persisted | Done | **Done.** `ThemeService` sets `data-theme` and `dark` class, persists `aether-theme`, falls back to the OS preference, and an inline script in `index.html` prevents a flash. | Toggle is a single icon button in the header with `aria-label`; the requirement asks for `aria-pressed` on a two-button switch in the sidebar footer. Decide which pattern is canonical and update the doc. Dark-mode contrast is not audited (planned Phase 6). Manual browser check pending. |
| US-AUTH-02 | Collapsible sidebar, `aria-pressed`, tooltips | Done (250px/78px, session only) | **Done.** `w-64`/`w-20`, labels hidden, custom tooltips on hover and keyboard focus, `aria-expanded` on the toggle. State is **persisted** in `localStorage`. | Conflict: requirement says collapse state is *not* persisted; the build persists it (arguably better). Update the doc. No mobile overlay behavior: it only auto-collapses at first load on narrow screens, and does not react to resizing. |
| US-AUTH-03 | Profile popover: Keyboard Shortcuts, Account Settings, Sign Out | Done (demo toasts) | **Partial.** Menu has Account Settings (disabled "Soon"), Change Password, Archived Tasks (disabled "Soon"), Log out (real). | Missing: **Keyboard Shortcuts** item. Missing: arrow-key navigation (`role="menu"` normally needs roving focus and Up/Down/Home/End). Escape only works while focus is inside the popover. Account Settings page undefined (what settings? name change, email change, delete account?). |
| US-AUTH-04 | Global search + keyboard shortcuts | Done (`Ctrl+K`, `Ctrl+J`, `Space`, `Esc`) | **Missing.** | No phase owns it (see section 3). Search has nothing to search until tasks and notes exist (Phase 2 and 3). `Esc` is handled per component only. |

## 3. Gaps in the requirements themselves

1. **Missing stories for what was built.** There are no user stories or acceptance criteria for signup, login, session refresh, logout, or change password. They are described only in section 2b of the requirements doc, which is a description, not a requirement. Suggested new IDs: `US-AUTH-05` Signup, `US-AUTH-06` Login, `US-AUTH-07` Session persistence and refresh, `US-AUTH-08` Change password, `US-AUTH-09` Logout.
2. **ID conflict.** `implementation.md` maps `US-AUTH-03` and `US-AUTH-04` to "Auth & Express Core" (traceability table and Phase 1 header), but this doc defines them as the profile popover and search/shortcuts. Renumber one side.
3. **No owner for `US-AUTH-04`.** `implementation.md` never schedules global search or keyboard shortcuts. Proposed: shortcuts service in Phase 2 (`Space`, `Esc`, `Ctrl+K`), search with Kanban in Phase 2, `Ctrl+J` in Phase 5.
4. **Password policy is undocumented in requirements.** The build enforces 8 to 72 bytes (bcrypt limit); the rationale and any complexity rules are not stated.
5. **Plan wording drift.** `implementation.md` says the popover has "Account Settings, Change Password, Archived Tasks trigger, and Logout"; this doc says "Keyboard Shortcuts, Account Settings, Sign Out". Pick one list.
6. **Seed identity.** The prototype's hard-coded user ("Ethan Armstrong") has no equivalent in the real build; any demo/seed-data story (Phase 2) must say how it relates to real accounts.

## 4. Technical and non-functional gaps

**Account lifecycle (not built, not planned):** password reset, email verification, change email/name, delete account, "sign out of all devices" UI (the API can revoke all sessions on password change, but there is no standalone endpoint), expired `refresh_tokens` row cleanup.

**Security observations.** These are informal notes from reading the code, *not* a substitute for `/security-review`, which could not run because the project is not a git repository.
- Tokens (including the 7-day refresh token) are stored in `localStorage`, readable by any script that runs in the page. The plan endorses this, but it raises the impact of any future XSS (for example from Markdown preview in Phase 3 or AI output in Phase 5). Consider an httpOnly cookie for the refresh token.
- No rate limiting or lockout on login/signup/refresh (planned for Phase 6; brute force is possible until then).
- No security headers (`helmet`), and no request logging.
- Signup returns 409 for an existing email, which lets callers test whether an email is registered. Login is protected with a constant-time dummy hash comparison.
- Dev database credentials are the compose defaults and `.env` secrets are local-only; production secret management is not defined.
- `express.json({ limit: '100kb' })` is fine for auth but will block large notes and sync batches later (see notepad gap analysis).

**Accessibility:** modal has a focus trap, focus restore and Escape; menu lacks roving focus; error text is shown but not associated to inputs with `aria-describedby`; sidebar tooltips are not announced to screen readers when collapsed (links carry `aria-label`, which covers it).

**Testing:** backend has 12 supertest cases. Missing: expired-token cases, 72-byte password boundary, CORS preflight test, concurrent refresh race. Frontend has service and guard specs only: no component tests (shell, sidebar, modal focus trap), no interceptor retry test, no end-to-end test.

**Offline-first:** the cached session works offline, but there is no UI cue when the server is unreachable, and the plan's per-user Dexie database name is not yet implemented (Phase 2).

## 5. Recommended actions

| Priority | Action | Phase |
|---|---|---|
| High | Rewrite this requirements doc: add `US-AUTH-05` to `09`, fix ID mapping with `implementation.md`, update US-AUTH-01/02/03 to match the build | Now |
| High | Manual browser pass on theme, sidebar, popover, modal (light and dark) | Now |
| High | Run `/security-review` after `git init` and a baseline commit | Now |
| Medium | Add interceptor retry and component tests; add boundary tests for password length | 1 (hardening) |
| Medium | Menu keyboard navigation; add Keyboard Shortcuts item and a shortcuts service | 2 |
| Medium | Decide token storage (localStorage vs httpOnly cookie) before adding Markdown/AI content | Before 3 |
| Medium | Rate limiting, `helmet`, request logging | 6 (consider earlier for auth routes) |
| Low | Account Settings page, password reset, email verification, delete account | Unscheduled |

## 6. Open questions
1. Is a single-icon theme toggle acceptable, or must it be the two-button `aria-pressed` switch?
2. Should collapse state persist (current build) or reset per session (requirement)?
3. What belongs in Account Settings, and is password reset in scope for v1?
4. Keep refresh tokens in `localStorage`, or move to an httpOnly cookie?

## 7. Resolution (2026-10-24)

**Status key:** *Resolved (code)* is implemented and tested. *Resolved (docs)* is decided and written into the requirements and `implementation.md`. *Decided* is settled and will be built in the named phase. *Open* still needs work or a decision. *Deferred* and *Accepted* are conscious non-goals.

| Gap | Status | Outcome |
|---|---|---|
| Missing stories for signup, login, sessions, change password, logout | Resolved (docs) | US-AUTH-05 to 09 added |
| ID conflict with `implementation.md` | Resolved (docs) | Traceability table and Phase 1 header updated |
| No owner for US-AUTH-04 (search, shortcuts) | Resolved (code) | Phase 2: `Ctrl/Cmd+K` search, `Space`, `?`, Esc, shortcut dialog; `Ctrl+J` waits for Phase 5 |
| Theme toggle pattern; sidebar persistence | Resolved (docs) | Single icon button with `aria-label`; collapse state persists |
| Tokens readable by scripts in `localStorage` | Resolved (code) | Refresh token now an httpOnly `SameSite=Strict` cookie; access token in memory only; legacy storage entry deleted on startup |
| CSRF exposure introduced by a cookie | Resolved (code) | `Origin` check on refresh/logout, `SameSite=Strict`, cookie scoped to `/api/v1/auth`; tested |
| No rate limiting / lockout on credentials routes | Resolved (code) | Login, signup, change-password limited per IP (429 envelope); other auth routes have a looser cap; tested |
| No security headers | Resolved (code) | `helmet` enabled; tested |
| Concurrent-refresh race | Resolved (code) | Atomic claim; 10 s duplicate grace; test with two simultaneous requests |
| Expired `refresh_tokens` never cleaned | Resolved (code) | Purge at startup and every 6 hours; tested |
| Profile menu keyboard navigation | Resolved (code) | Up/Down/Home/End and focus handling are present in the popover |
| No mobile sidebar behavior | Resolved (code) | Off-canvas drawer below `md`, backdrop, Escape, skip link are present |
| Missing tests: interceptor retry, expired token, 72-byte boundary, CORS, rotation race | Resolved (code) | Backend 20 tests, frontend 16 specs, all passing |
| Field errors not linked with `aria-describedby`; no component tests; no end-to-end test | Open | Next accessibility and testing pass |
| Manual browser verification (light/dark, sidebar, popover, modal) | Open | Cannot be done from this environment |
| `/security-review` | Open | Needs a git repository; run after `git init` and a baseline commit |
| Request logging | Deferred | Not implemented; revisit before deployment |
| Signup returns 409 for an existing email | Accepted | Usability over enumeration resistance; login stays uniform and throttled |
| Password reset, email verification, account deletion, MFA | Deferred | Listed as out of scope for v1 |
| Rate limiting behind a reverse proxy; same-site deployment for the cookie | Open | Deployment checklist item (`trust proxy`, API and app on one site) |
