# Product test plan (Playwright)

The automated end-to-end suite lives in this folder (`docs/testing/`); [README.md](./README.md) is the plan (strategy, how to run, entry/exit criteria, severity, known gaps).

| Feature | Stories | Defect log |
|---|---|---|
| auth-shell | US01–US05 | [defects.md](./auth-shell/defects.md) |
| kanban | US01–US06 | [defects.md](./kanban/defects.md) |
| focus-timer | US01–US04 | [defects.md](./focus-timer/defects.md) |
| notepad | US01–US04 | [defects.md](./notepad/defects.md) |
| schedule | US01–US03 | [defects.md](./schedule/defects.md) |
| dashboard | US01–US06 | [defects.md](./dashboard/defects.md) |

**Status (2026-10-29):** 205 tests written; they list and typecheck, but have **not been run** against a live stack. Ports: API 4400, web 4401, Postgres 5433. Layout: `docs/testing/<feature>/US##/US##.md` + `US##.spec.ts`.

The manual checklists in this folder remain the source for browser checks the suite does not automate.
