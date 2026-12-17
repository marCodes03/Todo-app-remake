# Defects — dashboard

Log of defects found while running the `dashboard` stories (DASH-US01 … DASH-US06).
One row per defect. Never delete a row; move it to **Closed** when verified.

## How to log a defect

| Field | Meaning |
|---|---|
| ID | `DASH-D###`, next free number |
| Story / Test | Story and test-case ID that exposed it, e.g. `DASH-US03-TC04` |
| Severity | **S1** blocker / data loss / security · **S2** major feature broken, no workaround · **S3** minor or has a workaround · **S4** cosmetic |
| Status | Open · In progress · Fixed (unverified) · Closed · Won't fix · Not a bug |
| Found in | Commit/branch and browser |

Evidence goes in `docs/testing/dashboard/evidence/DASH-D###/` (trace zip, screenshot, video from `test-results/`).

## Areas to probe (not defects, just where to look first)

- "1 minutes logged" (singular) on the Total focus time card; `focusHours` rounding for small totals (0.0 h vs 0 h).
- Trend line wording and sign for the previous-7-days comparison (only visible once there is history; needs seeded logs).
- Streak across a day boundary and across a time-zone change; the at-risk state (needs seeded `pomodoroLogs`).
- Week boundary: Sunday evening vs Monday morning in a non-UTC zone.
- Completion rate when every task is archived (division by zero, should show the empty state).
- Dashboard staying open past midnight (the page refreshes "today" once a minute).
- Colour-only meaning in the priority bars and chart in dark mode (contrast).

## Open

| ID | Story / Test | Severity | Status | Summary | Steps to reproduce | Expected | Actual | Found in | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| _none yet_ | | | | | | | | | |

## Closed

| ID | Story / Test | Severity | Closed on | Fix reference | Verified by |
|---|---|---|---|---|---|
| _none yet_ | | | | | |
