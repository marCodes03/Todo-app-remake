# Defects — kanban

Log of defects found while running the `kanban` stories (KAN-US01 … KAN-US06).
One row per defect. Never delete a row; move it to **Closed** when verified.

## How to log a defect

| Field | Meaning |
|---|---|
| ID | `KAN-D###`, next free number |
| Story / Test | Story and test-case ID that exposed it, e.g. `KAN-US02-TC05` |
| Severity | **S1** blocker / data loss / security · **S2** major feature broken, no workaround · **S3** minor or has a workaround · **S4** cosmetic |
| Status | Open · In progress · Fixed (unverified) · Closed · Won't fix · Not a bug |
| Found in | Commit/branch and browser |

Evidence goes in `docs/testing/kanban/evidence/KAN-D###/` (trace zip, screenshot, video from `test-results/`).

## Areas to probe (not defects, just where to look first)

- Escape on an edited-but-unsaved drawer (KAN-US03-TC09): is the edit lost silently?
- Est. Pomodoros out-of-range handling (KAN-US01-TC08).
- Drag and drop with a filter active: does the dropped card land in the right position?
- Done column "Show all N" with more than the visible limit.

## Open

| ID | Story / Test | Severity | Status | Summary | Steps to reproduce | Expected | Actual | Found in | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| _none yet_ | | | | | | | | | |

## Closed

| ID | Story / Test | Severity | Closed on | Fix reference | Verified by |
|---|---|---|---|---|---|
| _none yet_ | | | | | |
