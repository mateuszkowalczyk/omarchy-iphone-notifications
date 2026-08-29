# Iteration 005 — Integration removal

**Status:** Completed

## Sources

- `docs/prd/01-plugin.md`
- `docs/prd/02-integration-ux.md`
- `docs/prd/03-distribution-security.md`
- `docs/prd/04-validation-release.md`
- `docs/specs/integration-removal.md`
- `docs/specs/pairing-reset.md`
- `docs/specs/operational-dashboard.md`
- `docs/tasks/archived/iteration-004-pairing-reset.md`

## Scope

Add a deliberately secondary removal flow for a configured integration. The
flow confirms daemon-owned cleanup and Linux-side pairing removal, then opens
visible package removal after verification when the user selected complete
service removal. It does not remove the Omarchy plugin itself or add release
and hardware-matrix validation.

## Tasks

### Entry and confirmation

- [x] Expose removal only for a configured phone with fresh, compatible daemon status, and keep it unavailable during conflicting operations or unsafe daemon states.
- [x] Add a small subdued dashboard icon with the tooltip and accessible label `Remove integration`, without presenting removal as a primary action.
- [x] Add a compact, non-technical confirmation mode offering cancel, `Remove device`, or `Remove device & service`.

### Cleanup and verification

- [x] Run fixed `ancs-bridge teardown --forget-device` arguments for both confirmed choices, reusing the daemon-owned cleanup boundary.
- [x] Keep setup, service control, pairing reset, and duplicate removal actions mutually exclusive while teardown or verification is active, with truthful progress preserved across panel close/reopen.
- [x] Reconcile daemon and user-service state after teardown and report completion only after observing `unconfigured`, inactive, and disabled.
- [x] Map command failure, malformed verification, and timeout to privacy-safe `Retry` and `Back` behavior while preserving the selected package-removal mode.

### Completion and package removal

- [x] Show a concise completion state confirming Linux-side pairing removal, reminding the user to forget `omarchy` on the iPhone, and explaining that the Omarchy plugin remains installed.
- [x] After verified cleanup only, automatically open visible-terminal package removal for `Remove device & service` with fixed arguments equivalent to `omarchy launch terminal omarchy pkg drop ancs-bridge`, without controlling the package manager or claiming package-removal success.

### Focus, documentation, and verification

- [x] Implement keyboard navigation, accessible labeling, activation, panel-close persistence, and focus restoration for every removal state.
- [x] Update the README with daemon-owned pairing cleanup, the iPhone-side forget reminder, package removal, and the direct plugin-deletion warning.
- [x] Add tests for removal eligibility and prominence, confirmation choices, exact fixed commands, action exclusion, verification, retry/failure behavior, persistence, package-terminal launch, and omission of notification content.
- [x] Run automated checks, simplification review, Quickshell/QML validation, and manual QA for cancel, device removal, device-and-service removal, teardown failure, panel reopen, and package-removal launch.

## Dependencies and test preconditions

- Manual cleanup QA requires a configured physical iPhone and an installed
  compatible `ancs-bridge`; package removal should be exercised only after all
  teardown-dependent cases pass.
- Cleanup must run only through `ancs-bridge teardown`; tests must not directly
  delete daemon configuration, bonds, service state, or audio rules.

## Validation notes

- Both pre- and post-simplification runs passed 36 Node tests, `qmllint` for all
  QML entry points, and `git diff --check` on 2026-08-29.
- An offscreen Quickshell 0.3 service smoke load reached `Configuration Loaded`.
- Live-shell validation caught and fixed panel-instantiation and icon-hover
  errors that static QML lint did not report. The user then confirmed bar-panel
  opening and the dynamically fitted one-row confirmation layout.
- Manual physical-iPhone QA passed cancel, device removal, device-and-service
  removal, failure handling, panel reopen, package launch, iPhone-side guidance,
  and final state verification on 2026-08-29.
- Completion review removed raw status-output retention, added canary coverage
  for unknown fields, aligned the final hardware-matrix wording, and passed a
  live ready-status refresh after shell restart.

## Deferred work

- Marketplace scanning, complete privacy/security release validation, broader
  hardware acceptance, plugin submission, and plugin-manager removal remain for
  later iterations.
