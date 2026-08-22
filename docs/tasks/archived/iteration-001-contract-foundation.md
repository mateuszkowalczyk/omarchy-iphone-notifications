# Iteration 001 — Daemon contract foundation

**Status:** Completed

## Sources

- `docs/prd/01-plugin.md`
- `docs/prd/02-integration-ux.md`
- `docs/prd/03-distribution-security.md`
- `docs/prd/04-validation-release.md`
- [`ancs-bridge` machine API v1](https://github.com/mateuszkowalczyk/ancs-bridge/blob/f10b5ea663d12b4ac347d44972b9e671bf002cd7/docs/prd/02-machine-api.md)
- [`ancs-bridge` README](https://github.com/mateuszkowalczyk/ancs-bridge/blob/f10b5ea663d12b4ac347d44972b9e671bf002cd7/README.md)

## Tasks

### Plugin scaffold

- [x] Add the source-only Omarchy plugin manifest with ID `mateuszkowalczyk.iphone-notifications`, MIT metadata, the `bar-widget`, `panel`, and `service` kinds, and their entry points.
- [x] Add the plugin README documenting the installed-daemon dependency, API-v1 revision pin, Bluetooth always-on policy, mandatory daemon-owned phone-audio policy, visible-terminal installation, service lifecycle, and manual cleanup warning.

### Contract fixtures and validation

- [x] Add version-1 fixtures for `version`, `doctor`, unconfigured/stale/live `status`, setup state/confirmation/complete/error events, and representative malformed or unsupported responses, without storing notification content.
- [x] Implement strict parsing for required daemon fields, API version, state/reason/error enums, RFC 3339 timestamps, and Bluetooth addresses while ignoring unknown additive fields.
- [x] Add tests proving malformed or incompatible daemon output cannot reach state-changing operations and that stdout parsing remains separate from stderr diagnostics.

### Shared service foundation

- [x] Implement the shared service model and approximately ten-second reconciliation using `ancs-bridge status` plus user-service state, including absent/stale-status fallback and the `setup-required`, `waiting`, `ready`, and `attention` mapping.
- [x] Implement fixed-argv process boundaries for daemon commands, `systemctl --user`, and Bluetooth power recovery with debounce/backoff hooks; do not construct shell source from daemon output.
- [x] Add model tests for service availability, API incompatibility, stale/dead service, adapter/phone/ANCS/subscription state, timestamps, and actionable stable error codes.

## Completion notes

- The implementation remains source-only and does not run daemon teardown or alter real Bluetooth, systemd, audio, or pairing state.
- Quickshell 0.3 smoke loading was run for all three QML entry points with an offscreen shell; the process was intentionally stopped after the load check.

## Dependencies and test preconditions

- `ancs-bridge` is assumed to be installed for local integration checks.
- Before a fresh-setup hardware test, run the public cleanup sequence from `docs/prd/04-validation-release.md` and verify the daemon is unconfigured and its user service is inactive and disabled. Also forget the Linux host from the iPhone's Bluetooth settings.

## Deferred work

- Bar widget presentation, panel/dashboard UI, setup wizard, recovery controls, removal UI, visual QA, hardware acceptance, and marketplace validation remain for later iterations.
