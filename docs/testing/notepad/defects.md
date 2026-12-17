# Defects — notepad

Log of defects found while running the `notepad` stories (NOTE-US01 … NOTE-US04).
One row per defect. Never delete a row; move it to **Closed** when verified.

## How to log a defect

| Field | Meaning |
|---|---|
| ID | `NOTE-D###`, next free number |
| Story / Test | Story and test-case ID that exposed it, e.g. `NOTE-US02-TC03` |
| Severity | **S1** blocker / data loss / security · **S2** major feature broken, no workaround · **S3** minor or has a workaround · **S4** cosmetic |
| Status | Open · In progress · Fixed (unverified) · Closed · Won't fix · Not a bug |
| Found in | Commit/branch and browser |

Evidence goes in `docs/testing/notepad/evidence/NOTE-D###/` (trace zip, screenshot, video from `test-results/`).

## Areas to probe (not defects, just where to look first)

- Sanitizer bypasses beyond the spec payloads: SVG/MathML, `data:` URLs, nested Markdown inside HTML, reference-style links.
- Autosave failure path ("Could not save. Retrying"): needs a failing Dexie write to trigger; try storage-quota exhaustion or a blocked IndexedDB.
- Two tabs editing the same note.
- A 200,000-character note: typing latency in the textarea and preview render time.
- Extracting after renaming an already-extracted item (NOTE-US03-TC07).

## Open

| ID | Story / Test | Severity | Status | Summary | Steps to reproduce | Expected | Actual | Found in | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| _none yet_ | | | | | | | | | |

## Closed

| ID | Story / Test | Severity | Closed on | Fix reference | Verified by |
|---|---|---|---|---|---|
| _none yet_ | | | | | |
