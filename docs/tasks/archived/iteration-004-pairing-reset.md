# Iteration 004 — Pairing reset

**Status:** Completed

## Sources

- `docs/prd/01-plugin.md`
- `docs/prd/02-integration-ux.md`
- `docs/prd/03-distribution-security.md`
- `docs/prd/04-validation-release.md`
- `docs/specs/pairing-reset.md`
- `docs/specs/operational-dashboard.md`
- `docs/specs/setup-wizard.md`
- `docs/tasks/archived/iteration-003-setup-wizard.md`

## Scope

Add one explicit `Set up again` path when daemon status proves that the
configured iPhone bond is missing. The path removes daemon-owned integration
state through public teardown and returns to the existing setup-required
dashboard. It does not add proactive restart/reconnect controls, in-place
repair, full integration removal, or package removal.

## Tasks

### Eligibility and dashboard guidance

- [x] Detect the exact fresh `error` plus `configured-device-not-bonded` condition from validated status and expose pairing-reset eligibility only while a configured phone identity is present.
- [x] Show plain-language missing-pairing guidance and a `Set up again` action without exposing it during routine waiting, authorization, backoff, stale, missing-daemon, or incompatible-API states.

### Direct teardown

- [x] Make the narrowly eligible `Set up again` action start cleanup immediately without a second confirmation screen.
- [x] Run fixed argv for `ancs-bridge teardown --forget-device` from the shared service, keeping setup, service control, and duplicate reset actions mutually exclusive while teardown is active.
- [x] Reconcile daemon status and user-service active/enabled state after teardown, and report success only after observing `unconfigured`, inactive, and disabled.
- [x] Return successful cleanup to the ordinary setup-required dashboard without auto-opening setup; preserve truthful progress across panel close/reopen.
- [x] Map teardown failure, malformed verification, and verification timeout to privacy-safe `Retry` and `Back` behavior without claiming cleanup succeeded.

### Focus, documentation, and verification

- [x] Implement keyboard activation, error-action navigation, panel-close persistence, and focus restoration for every reset state.
- [x] Update the README to describe `Set up again`, daemon-owned cleanup, Linux-side bond forgetting, and the remaining iPhone-side forget/setup preparation step.
- [x] Add tests for exact eligibility, ineligible transient states, fixed teardown arguments, action exclusion, verification, retry/failure handling, panel persistence, and omission of notification content.
- [x] Run automated checks, simplification review, Quickshell/QML validation, and manual QA for confirmed missing bond, immediate successful reset, teardown failure, shell reload, and a subsequent fresh setup.

## Dependencies and test preconditions

- Manual success QA requires a configured physical iPhone, then removal of only
  its Linux-side bond so the daemon publishes
  `configured-device-not-bonded` while configuration still exists.
- Cleanup must run only through `ancs-bridge teardown --forget-device`; tests
  must not directly delete daemon configuration or audio rules.

## Validation notes

- Automated tests, `git diff --check`, `qmllint`, simplification review, and a
  Quickshell service smoke load passed on 2026-08-28.
- The daemon missing-device classification was corrected during manual QA. A
  fresh `error` / `configured-device-not-bonded` state was observed, and the
  reset completed with `unconfigured`, inactive, and disabled reconciliation.
- User validation then removed the redundant second confirmation screen. The
  revised direct-action flow passed automated, QML, simplification, and
  Quickshell smoke checks.
- Manual QA passed direct reset, verified unconfigured/inactive/disabled
  reconciliation, controlled teardown failure with Retry/Back and panel
  persistence, shell reload, notification delivery, a subsequent fresh setup,
  and final production cleanup. The temporary failure injection was removed
  before the final automated and smoke checks.

## Deferred work

- Explicit disable/re-enable, full integration removal, package removal,
  marketplace validation, and broader hardware acceptance remain for later
  iterations.
