# Task 006 — Waiting Bluetooth guidance

Status: Completed
Builder tier: simple
Sources: docs/specs/operational-dashboard.md, docs/prd/02-integration-ux.md
Depends on: None

## Outcome

Give users concise iPhone Bluetooth recovery guidance when the widget reports a waiting-for-connection state.

## Acceptance

- For `advertising` and `waiting-for-phone`, the widget status displays the approved two-line copy: “The bridge is advertising and waiting for the iPhone.” followed by “If it stays this way for a while, restart Bluetooth on your iPhone.”
- The guidance is limited to the relevant waiting state and does not alter other widget statuses.
- Automated checks covering the status guidance pass.

## Plan

Set the fixed runtime guidance for both `advertising` and `waiting-for-phone` to
the approved two-line copy, separated by a newline. Add focused tests for exact
text, line separation, and unchanged neighboring states; run the complete Node
test suite. After implementation, hover the real widget status during the
advertising/waiting-for-connection state and verify both lines appear and remain
absent from unrelated states.

## Validation

`node --test tests/*.test.js` — passed (37 tests). Includes exact-copy and newline
assertions for advertising and waiting-for-phone guidance/tooltips, plus checks
that neighboring waiting states retain their prior guidance. `git diff --check` —
passed.

## Review

PASS — `pmd-reviewer` reviewed the complete diff after the user-approved
two-line-copy change, confirming exact wording, newline separation, state
specificity, tests, scope, and simplification.

Reviewed baseline (before Coordinator gate recording):

- Isolation base: `dc2f116cc7119fb2f4660f50d91a30da06e0a18e`.
- Complete reviewed file inventory: modified `lib/Dashboard.js`
  (`sha256 a8f9bbc9c307d4eaa77d7f73bcf6452cd6cd11b419a601255c1b547c48ff05bb`);
  modified `tests/dashboard.test.js`
  (`sha256 49a596b5dcfee4277d8024f79fdbb87bb2c15f4e3f41e4005ed536fdacf35e3c`);
  initially untracked addition `docs/tasks/current/task-006-waiting-bluetooth-guidance.md`.
- Reviewed task contract: title `Task 006 — Waiting Bluetooth guidance`; tier
  `simple`; Sources `docs/specs/operational-dashboard.md,
  docs/prd/02-integration-ux.md`; Depends on `None`; Outcome and three
  Acceptance bullets as recorded above. Plan and Validation were also reviewed.
- Task contract, Plan, and Validation content fingerprint (excluding only
  Status, Review, and Manual validation gate records):
  `sha256 5c1ee9f59516aab486ee5c5085041659873d477a3a02fe361275b0e83d9f6bfe`.

Builder direct validation passed: `node --test tests/*.test.js` (37 tests) and
`git diff --check`.

## Manual validation

Passed: the user confirmed both approved copy lines appear separately while the
bridge is advertising and reported that everything looks good. No other status
issues were reported.
