# Aether Product Test Plan

End-to-end tests for the Angular + Express + Postgres build, written for Playwright.
Covers six areas: **auth-shell, kanban, focus-timer, notepad, schedule, dashboard**.

## 1. Layout

```
docs/testing/
├── README.md                  this plan
├── playwright.config.ts       starts API (4400) + web (4401); expects Postgres (5433) already up
├── package.json · tsconfig.json
├── fixtures/                  shared test API: signed-in `app` fixture, board / timer / notes / calendar helpers
└── <feature>/
    ├── defects.md             defect log for the feature
    └── US##/
        ├── US##.md            story, acceptance criteria, test-case table
        └── US##.spec.ts       Playwright implementation, one `test()` per case
```

| Feature | Prefix | Stories | Defect IDs |
|---|---|---|---|
| auth-shell | `AUTH` | US01 sign up · US02 log in · US03 session/guards/logout · US04 change password · US05 navigation and theme | `AUTH-D###` |
| kanban | `KAN` | US01 create · US02 move · US03 view/edit/subtasks · US04 delete/undo · US05 archive/restore · US06 samples and filter | `KAN-D###` |
| focus-timer | `POM` | US01 run a session · US02 modes/cycle · US03 settings and goal · US04 task link and mini-timer | `POM-D###` |
| notepad | `NOTE` | US01 autosave · US02 safe Markdown · US03 extract tasks · US04 search and delete | `NOTE-D###` |
| schedule | `SCH` | US01 browse · US02 schedule a task · US03 act from the calendar | `SCH-D###` |
| dashboard | `DASH` | US01 KPI cards and zero states · US02 KPIs reflect data · US03 weekly chart · US04 priority split · US05 streak · US06 local, private, accessible | `DASH-D###` |

**Traceability.** Every test title starts with its case ID (`KAN-US02-TC05 …`). The `.md` table, the spec and the defect log all use that ID, so `--grep "KAN-US02"` runs a story and a defect row points straight at a test.

## 2. Strategy

- **Level:** browser end-to-end against the real stack. The backend and Dexie are both exercised; unit tests already exist in `frontend/` and `backend/` and are not duplicated here.
- **Isolation:** every test gets its own account (`user` fixture signs up through the API, `app` fixture logs in through the UI). Dexie databases are per user, so tests never share data and run in parallel.
- **Seeding:** tasks and notes are created through the UI helpers because Dexie is the source of truth until Phase 6 sync. There is no server-side seed for them.
- **Time:** the timer is timestamp-based, so `page.clock` fast-forwards a 25-minute session instantly. The browser runs in `UTC`, `en-US`.
- **Selectors:** role and accessible name first (the app has strong ARIA coverage); `#f-title`-style ids only where the DOM offers nothing better. A failing selector is often an accessibility regression, so look before changing the test.
- **Cases marked "Auto: No"** in the `.md` tables are manual or need tooling not set up yet (network throttling, device emulation, rate-limit servers, clock plus Dexie seeding).

## 3. Running

Prerequisites, once:

```powershell
docker-compose up -d                    # repo root: postgres on 5433
cd backend ; npm install ; npm run db:migrate
cd ../frontend ; npm install
cd ../docs/testing ; npm install ; npm run install:browsers
```

Then:

```powershell
cd docs/testing
npm test                                          # everything (starts API + web if they are not already running)
npx playwright test kanban                        # one feature
npx playwright test -g "KAN-US02"                 # one story
npx playwright test -g "KAN-US02-TC05" --headed   # one case, visible
npm run report                                    # open the HTML report
```

The config sets `AUTH_RATE_LIMIT_MAX=100000` for the API **it starts**. If you already have the API running (`reuseExistingServer`), restart it with a high `AUTH_RATE_LIMIT_MAX`, or the default of 10 per 15 minutes will fail most tests with 429s.

## 4. Entry and exit criteria

- **Entry:** Postgres is up and migrated; `npm test` passes in `backend/` and `npx ng test --watch=false` passes in `frontend/`.
- **Exit (a feature is releasable):** every P0 case passes; no open S1 or S2 defect; every open S3 has an owner; "Auto: No" cases for that feature have been executed manually and recorded.

## 5. Severity and defect handling

| Level | Definition | Example |
|---|---|---|
| S1 | Data loss, security hole, app unusable | Sanitizer lets a script run; another user's data visible |
| S2 | Feature broken, no workaround | Cannot create a task |
| S3 | Wrong behaviour with a workaround | Counter off until reload |
| S4 | Cosmetic | Misaligned label |

Flow: a failing case → open `<feature>/defects.md` → add a row (`AUTH-D001`, linked case ID, steps, expected vs actual, evidence from `test-results/`) → fix → re-run the case → move the row to **Closed**. If the test, not the app, was wrong, mark the row **Not a bug** and fix the test.

## 6. Out of scope and known gaps

- **AI Copilot**, sync engine, real LLM: not built.
- **Account Settings** page: the menu item is disabled ("Soon"); only that fact is asserted.
- **Cross-browser:** Chromium only for now. Add Firefox/WebKit projects in `playwright.config.ts` once the suite is stable.
- **Mobile layout:** not covered. The app has a drawer-style sidebar below `md`; add a `Pixel 7` project and a short responsive story per feature.
- **Audio and desktop notifications:** cannot be asserted headless; manual check.
- **Accessibility audits:** roles and names are asserted along the way; a full axe pass (`@axe-core/playwright`) is a good next addition.
- **Time-travel cases** (auto-archive after 30 days, midnight rollover, multi-day streaks and 7-day trends, which need `pomodoroLogs` seeded into IndexedDB): need Dexie seeding plus a clock; listed as "Auto: No".
- **Backend API tests** already live in `backend/src/tests` (vitest + supertest).

## 7. Status of this suite

Written against the code as of 2026-10-29 from reading the components. Selectors and copy were taken from the templates; the suite has **not yet been run against a live stack**. Expect a first-run triage pass: treat each failure as either a test bug (fix the spec) or a real defect (log it).
