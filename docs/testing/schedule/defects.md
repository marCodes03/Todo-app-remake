# Defects — schedule

Log of defects found while running the `schedule` stories (SCH-US01 … SCH-US03).
One row per defect. Never delete a row; move it to **Closed** when verified.

## How to log a defect

| Field | Meaning |
|---|---|
| ID | `SCH-D###`, next free number |
| Story / Test | Story and test-case ID that exposed it, e.g. `SCH-US02-TC03` |
| Severity | **S1** blocker / data loss / security · **S2** major feature broken, no workaround · **S3** minor or has a workaround · **S4** cosmetic |
| Status | Open · In progress · Fixed (unverified) · Closed · Won't fix · Not a bug |
| Found in | Commit/branch and browser |

Evidence goes in `docs/testing/schedule/evidence/SCH-D###/` (trace zip, screenshot, video from `test-results/`).

## Areas to probe (not defects, just where to look first)

- Month boundaries: 28/29/30/31-day months, a Monday-start grid spilling into adjacent months, and leap day.
- Time zones: dates are floating local values. Run once with `timezoneId` set to `Pacific/Auckland` and `America/Los_Angeles`.
- Daylight-saving transitions for timed tasks.
- A month cell with many tasks ("+N more") and keyboard access to it.
- The custom date picker versus the native `<input type="date">` (SCH-US03 sets the native input directly).

## Open

| ID | Story / Test | Severity | Status | Summary | Steps to reproduce | Expected | Actual | Found in | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| _none yet_ | | | | | | | | | |

## Closed

| ID | Story / Test | Severity | Closed on | Fix reference | Verified by |
|---|---|---|---|---|---|
| _none yet_ | | | | | |
