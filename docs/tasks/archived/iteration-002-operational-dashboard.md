# Iteration 002 — Operational dashboard

**Status:** Completed

## Sources

- `docs/prd/01-plugin.md`
- `docs/prd/02-integration-ux.md`
- `docs/prd/04-validation-release.md`
- `docs/tasks/archived/iteration-001-contract-foundation.md`
- `docs/specs/operational-dashboard.md`
- [Omarchy shell plugin contract](https://github.com/basecamp/omarchy/blob/quattro/shell/README.md)

## Scope

Turn the current placeholder bar/panel into a read-only operational view backed
by the existing shared service. The panel also includes the explicitly approved
user-service start/stop toggle. This iteration does not start setup, recover or
restart the daemon, forget a pairing, change audio policy, or remove anything.

## Tasks

### Bar widget

- [x] Refine the four top-level widget states (`setup-required`, `waiting`, `ready`, and `attention`) with active Omarchy theme colors/icons and precise state-specific tooltips.
- [x] Verify the widget's click, shell summon/toggle, `open`, `close`, and `opened` behavior across repeated opens and closes without creating an auto-open loop.

### Read-only dashboard

- [x] Replace the placeholder panel with a theme-styled compact dashboard showing the state icon, service toggle, current state, and configured phone name.
- [x] Render state-specific guidance for setup required, waiting, ready, recoverable error, stale/dead service, and incompatible/missing daemon states.
- [x] Display stable daemon reason/error codes through fixed user-oriented guidance without rendering raw stderr, notification content, or arbitrary daemon strings.
- [x] Add a service toggle that starts/stops `ancs-bridge.service` through fixed `systemctl --user` arguments and reflects transition state safely.
- [x] Keep all other mutating controls deferred or disabled; setup, recovery, pairing, Bluetooth, audio, and package actions remain out of scope.

### Focus, injection, and verification

- [x] Implement complete keyboard focus movement, activation, close, and focus restoration for the dashboard using the Omarchy panel primitives.
- [x] Verify service injection through `shell.serviceFor(manifest.id)` for both the bar widget and directly summoned panel, including service-unavailable startup behavior.
- [x] Add view-model tests covering every dashboard state, metadata-only rendering, stale status, API incompatibility, and omission of notification payload fields.
- [x] Run Quickshell smoke loading and visual/manual QA for all dashboard states under the active Omarchy theme.

## Dependencies and test preconditions

- `ancs-bridge` remains an installed dependency; no fresh pairing is required for read-only dashboard tests.
- Fixture-driven tests must remain independent of real Bluetooth, systemd, WirePlumber, pairing, and notification content.

## Deferred work

- First-run installation and setup wizard, `doctor` presentation, setup JSONL process management, passkey confirmation, daemon restart/recovery, disable/re-enable, teardown, package removal, hardware acceptance, and marketplace validation remain for later iterations.
