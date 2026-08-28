# Iteration 003 — Setup wizard

**Status:** Completed

## Sources

- `docs/prd/01-plugin.md`
- `docs/prd/02-integration-ux.md`
- `docs/prd/03-distribution-security.md`
- `docs/prd/04-validation-release.md`
- `docs/specs/setup-wizard.md`
- `docs/specs/operational-dashboard.md`
- `docs/tasks/archived/iteration-002-operational-dashboard.md`

## Scope

Implement the first-run setup experience inside the existing anchored widget
panel, from `SETUP REQUIRED` through a fresh `ready` service state. Keep the
experience minimal and plain-language for non-technical users. Recovery,
re-pairing, teardown, removal, and package removal remain out of scope.

## Tasks

### Wizard shell and panel mode

- [x] Add a setup-wizard mode to the existing anchored `KeyboardPanel`, including a clear transition from the compact dashboard and return to it after cancel or success.
- [x] Show the wizard only after an explicit user action from `SETUP REQUIRED`; do not auto-open it from service state changes.
- [x] Implement the minimal step layout, primary actions, progress labels, theme styling, native panel underline, and responsive sizing.

### Dependency and system checks

- [x] Check daemon presence and API compatibility with fixed commands and map results to plain-language setup steps.
- [x] Open a visible terminal with the documented fixed Omarchy package command when `ancs-bridge` is missing, then detect installation completion without controlling the package manager.
- [x] Run `ancs-bridge doctor`, summarize required failures without raw output, and provide safe retry/cancel actions.

### Setup protocol

- [x] Launch `ancs-bridge setup` with fixed argv and expose only concise progress states from its JSONL output.
- [x] Render the pairing confirmation with the large passkey and concise pairing instructions, and send the current daemon's confirm/reject/cancel responses for the active request.
- [x] Handle malformed JSONL, rejection, cancellation, timeout, unexpected exit, and recoverable failure without leaking raw diagnostics.
- [x] Ensure setup and the production service never run concurrently and that cancellation waits for setup cleanup.

### Service handoff and completion

- [x] Enable/start `ancs-bridge.service` with fixed user-service arguments after successful setup.
- [x] Show the final confirmation after the user confirms notification permission, while the user service starts in the background.
- [x] Return to the operational dashboard with the correct ready icon, status, and connected-device presentation.

### Focus, privacy, and verification

- [x] Implement keyboard focus movement, activation, cancellation, and focus restoration for every wizard step.
- [x] Add tests for wizard state transitions, fixed commands, JSONL handling, cancellation cleanup, safe error mapping, and omission of notification content.
- [x] Fix setup getting stuck on “Checking your setup” when the dashboard already knows the daemon is missing.
- [x] Fix the false setup-failure message shown after the daemon setup and service handoff have actually succeeded.
- [x] Run manual QA for missing daemon, dependency completion, doctor failure, pairing confirmation, rejection, cancellation, retry, successful service handoff, and shell reload behavior.

## Dependencies and test preconditions

- `ancs-bridge` remains installed for the normal setup tests; missing-daemon behavior uses a controlled test path.
- Full pairing tests require a disposable daemon configuration and a physical iPhone. Reset only through `ancs-bridge teardown --forget-device` and forget the Linux host on the iPhone.
- Fixture-driven tests remain independent of real Bluetooth, systemd, WirePlumber, pairing, and notification content.

## Deferred work

- Recovery/restart controls, explicit re-pair flows, teardown/removal, package removal, hardware acceptance, and marketplace validation remain outside this iteration.
