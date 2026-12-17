# Feature Requirements: Theme, Shell & Account Controls

> **Two builds:** this document describes the **static prototype**. The real Angular + Express build now implements part of this feature (theme engine, app shell, signup/login/logout, token refresh, change password); see the section "Implemented in the Angular + Express build" below. The Deferred list is trimmed accordingly.
>
> **Status note (prototype):** The original title was "Authentication, Settings & Backend Core." Renamed here because **there is no authentication and no backend in this prototype** — no login screen, no signup, no JWT, no Express server, no database. What exists is a static shell (theme switching, collapsible sidebar, a profile menu with demo-only actions) around a single hard-coded user ("Ethan Armstrong"). The JWT/Express/PostgreSQL server architecture described in `AGENTS.md` remains the long-term plan for a later build, not something this document should claim is already working.

## 1. Feature Overview
Provides the app shell: light/dark Soft UI theme switching, a collapsible sidebar, global search, keyboard shortcuts, and an account/profile popover with demo-only actions (no real account exists to manage yet).

---

## 2. User Stories & Acceptance Criteria

### User Story 1: Light & Dark Soft UI Theme Switching
**ID:** `US-AUTH-01`
**As a** user working across different environmental lighting conditions
**I want to** toggle between Frosted Ice (Light) and Abyssal Cosmic (Dark) themes with a single click
**So that** I have visual comfort at any time of day.

#### Acceptance Criteria
1. The sidebar footer has a Light/Dark theme switch with sun/moon icons; both buttons expose `aria-pressed` reflecting the active theme.
2. Clicking a theme button sets `document.documentElement`'s `data-theme` attribute (`"light"` or `"dark"`), which drives every CSS variable (canvas, surface, shadows, dial colors) via the `html[data-theme="..."]` selectors in `styles.css`.
3. The palette switches instantly: Vapor Grey `#E0F2F1` / Celeste `#B2EBF2` / Mint `#B2DFDB` (light) vs. Midnight Nebula `#191970` / Ancient Forest `#2F4F4F` / Abyssal `#008080` (dark).
4. The choice persists in `localStorage` (`aether-theme`) and is restored on the next visit — this is, notably, the **only** piece of state in the whole prototype that survives a page reload.

---

### User Story 2: Collapsible Sidebar
**ID:** `US-AUTH-02`
**As a** user who values screen real estate
**I want to** collapse the sidebar into an icon-only dock or expand it to show full labels
**So that** I can maximize the active workspace.

#### Acceptance Criteria
1. The sidebar toggle button (`aria-pressed` reflects collapsed state) shrinks the sidebar from `250px` to `78px`.
2. When collapsed, text labels, badges, and the profile card's name/role fade out; icons stay centered; `title` attributes still provide hover tooltips.
3. The collapsed/expanded state lives only in `state.sidebarCollapsed` for the session — it is not persisted.

---

### User Story 3: Account / Profile Popover (demo actions only)
**ID:** `US-AUTH-03`
**As a** user
**I want to** access account-related actions from a profile menu
**So that** I know where account settings would live, even before real auth exists.

#### Acceptance Criteria
1. Clicking the profile card (now a proper `<button>` with `aria-haspopup="menu"` / `aria-expanded`) opens a popover with three items: "Keyboard Shortcuts," "Account Settings," and "Sign Out." It closes on outside click or `Escape`.
2. Each item is honest about current limits: "Keyboard Shortcuts" shows the actual shortcut list (⌘K search, ⌘J Copilot, Space to start/pause, Esc to close); "Account Settings" and "Sign Out" show a toast explaining that there's no account/auth backend yet, rather than silently doing nothing or pretending to sign the user out.
3. **Not yet implemented:** real account settings, password changes, or sign-out — all deferred until an actual auth layer exists.

---

### User Story 4: Global Search & Keyboard Shortcuts
**ID:** `US-AUTH-04`
**As a** keyboard-oriented user
**I want** quick search and shortcuts
**So that** I can navigate without reaching for the mouse.

#### Acceptance Criteria
1. The header search box (`aria-label`'d for screen readers) filters the Kanban board and the dashboard's mini task list by title/description as the user types, and clears on `Escape`.
2. `⌘K`/`Ctrl+K` focuses search; `⌘J`/`Ctrl+J` opens the AI Copilot drawer; `Escape` closes any open modal, drawer, or popover; `Space` starts/pauses the Pomodoro timer when focus isn't in a text field.

---

## 2b. Implemented in the Angular + Express build (Phase 1)

Lives in `frontend/` and `backend/`, not in the prototype. Behavior:
- **Signup / login** (`POST /api/v1/auth/signup`, `/login`): email (trimmed, lowercased) and a password of 8 to 72 bytes; passwords hashed with bcrypt (12 rounds). A duplicate email returns 409; a wrong password and an unknown email return the same 401 message.
- **Sessions**: a 15-minute access JWT (in the response body, kept in memory) plus a 7-day refresh token delivered **only** as an httpOnly, `SameSite=Strict` cookie scoped to `/api/v1/auth` and stored hashed in `refresh_tokens`. `POST /auth/refresh` rotates the cookie atomically; presenting an already-rotated one revokes all of that user's sessions (unless it was rotated within a 10 s duplicate-request grace window). `POST /auth/logout` revokes the cookie's token and clears it. `GET /auth/me` returns the current user. `refresh` and `logout` reject a foreign `Origin`.
- **Change password** (`POST /auth/change-password`): requires the current password, then revokes every session and returns fresh tokens so the current device stays signed in.
- **Client**: only the user profile is cached in `localStorage` (so the app opens offline); no token is ever stored there. The interceptor attaches the in-memory bearer token and, on a 401, refreshes once (concurrent requests share one refresh) and retries. A rejected refresh signs the user out; being offline does not. Route guards send signed-out users to `/login` and signed-in users away from it.
- **Shell**: collapsible sidebar (`w-64` to `w-20`, tooltips when collapsed), header with theme toggle and a mini-timer slot, profile popover (Account Settings and Archived Tasks are disabled "Soon" items), change-password modal with focus trap and `Escape`.
- **Errors**: `{ success: false, message, status }`.

---

## 3. Explicitly Deferred (not part of this prototype)
These were in the original architecture plan and remain the long-term target, but nothing below exists in the current build — this section replaces the old "Express REST API & JWT Authorization" user story, which described a server that was never built for the prototype phase:
- *(Now built in the Angular + Express build, see 2b: Express backend, JWT signup/login/refresh/logout, bcrypt, change password, PostgreSQL + Docker.)*
- Still deferred everywhere: multi-device sync, an Account Settings page, rate limiting, email verification and password reset.
- Any real user account — "Ethan Armstrong" is a hard-coded display name, not a logged-in session.

---

## 4. UI/UX Guidelines
Soft UI per `brand.md` — diffuse layered shadows (`shadow-soft-sm/md/lg/inset`), not neumorphic dual-shadow extrusion. The profile popover and all modals/drawers use `role="dialog"`/`role="menu"` with proper `aria-*` state and focus management (focus moves in on open, returns to the trigger on close).

## 2c. Stories for the Angular + Express build (added 2026-10-24)

### Amendments to the prototype stories
- **US-AUTH-01:** the canonical control is a single icon button in the header (and on login/signup) with an `aria-label` that names the action ("Switch to dark theme"). It defaults to the OS preference, then persists in `localStorage` (`aether-theme`). A script in `index.html` applies it before first paint.
- **US-AUTH-02:** the collapsed state **is persisted** (`aether-sidebar-collapsed`). Below the `md` breakpoint the sidebar is an off-canvas drawer opened from the header menu button, with a backdrop, `Escape` to close, and focus restored to the button.
- **US-AUTH-03:** the account menu contains Account Settings (disabled until built), Change Password, Archived Tasks (disabled until Phase 2), Keyboard Shortcuts (Phase 2) and Log out. It supports Up/Down/Home/End and `Escape`, and returns focus to its trigger.
- **US-AUTH-04:** delivered in Phase 2 together with Kanban: a shortcuts service (`Ctrl/Cmd+K` search, `Space` timer, `Esc` closes the topmost overlay) and global search. `Ctrl/Cmd+J` (Copilot) arrives in Phase 5.

### User Story 5: Sign up
**ID:** `US-AUTH-05` · **As a** new user **I want to** create an account **so that** my data is tied to me.
1. Fields: name (1 to 100 characters), email (valid, at most 255, trimmed and lowercased), password (8 to 72 **bytes**, the bcrypt limit; multi-byte characters count by bytes).
2. Success returns 201, signs the user in and opens the app. A duplicate email returns 409 and an inline error. Validation errors appear next to the field.
3. Passwords are hashed with bcrypt (12 rounds); the hash never leaves the server.

### User Story 6: Log in
**ID:** `US-AUTH-06` · **As a** returning user **I want to** sign in **so that** I can reach my workspace.
1. A wrong password and an unknown email produce the **same** 401 message and similar timing.
2. More than 10 failed attempts per IP in 15 minutes return 429 with the standard error envelope; the UI shows a "too many attempts" message.
3. Signed-in users visiting `/login` or `/signup` are redirected to the dashboard; signed-out users visiting app routes are redirected to `/login`.

### User Story 7: Stay signed in
**ID:** `US-AUTH-07` · **As a** user **I want** my session to survive reloads and short outages **so that** I am not logged out unexpectedly.
1. The access token (15 minutes) lives in memory only; the refresh token (7 days) is an httpOnly cookie that scripts cannot read.
2. After a reload the cached profile shows immediately and a background refresh obtains a new access token.
3. A 401 triggers exactly one refresh (concurrent requests share it) and a retry. A *rejected* refresh signs the user out; being offline or a server error does not.
4. Refresh tokens rotate on every use. Reuse of a stolen, already-rotated token revokes all of the user's sessions.
5. Known limit: two tabs refreshing in the same instant can sign one tab out.

### User Story 8: Change password
**ID:** `US-AUTH-08` · **As a** user **I want to** change my password **so that** I can respond to a leak or just rotate it.
1. Requires the current password; the new password follows the same 8 to 72 byte rule, must differ from the current one and must match its confirmation.
2. On success every other session is revoked, this device stays signed in with a fresh cookie, and the dialog confirms success.
3. The dialog is accessible: focus trap, `Escape` to close, focus returned to the trigger.

### User Story 9: Log out
**ID:** `US-AUTH-09` · **As a** user **I want to** sign out **so that** nobody else can use my session on this device.
1. The local session is cleared immediately (also when offline); the server revokes the refresh token and clears the cookie on a best-effort basis; the user lands on `/login`.

### Explicitly out of scope for v1
Password reset, email verification, change email or name, delete account, multi-factor authentication, and a "sign out of all devices" button. Each needs its own story before it is built.
