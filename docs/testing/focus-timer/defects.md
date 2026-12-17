# Defects — focus-timer

Log of defects found while running the `focus-timer` stories (POM-US01 … POM-US04).
One row per defect. Never delete a row; move it to **Closed** when verified.

## How to log a defect

| Field | Meaning |
|---|---|
| ID | `POM-D###`, next free number |
| Story / Test | Story and test-case ID that exposed it, e.g. `POM-US01-TC06` |
| Severity | **S1** blocker / data loss / security · **S2** major feature broken, no workaround · **S3** minor or has a workaround · **S4** cosmetic |
| Status | Open · In progress · Fixed (unverified) · Closed · Won't fix · Not a bug |
| Found in | Commit/branch and browser |

Evidence goes in `docs/testing/focus-timer/evidence/POM-D###/` (trace zip, screenshot, video from `test-results/`).

## Areas to probe (not defects, just where to look first)

- Two tabs open: only one should credit a finished interval (the service adopts the other tab's result).
- Midnight rollover: "today" count resets by local day (specs run in UTC; try another time zone manually).
- Chime and desktop notifications cannot be asserted in headless Chromium; verify manually.
- Daily goal and Pomodoro `+1` after the bound task is edited to Done mid-run.

## Open

| ID | Story / Test | Severity | Status | Summary | Steps to reproduce | Expected | Actual | Found in | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| _none yet_ | | | | | | | | | |

## Closed

| ID | Story / Test | Severity | Closed on | Fix reference | Verified by |
|---|---|---|---|---|---|
| _none yet_ | | | | | |
