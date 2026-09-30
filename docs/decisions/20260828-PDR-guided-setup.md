# PDR — Explicit guided setup and permission-gated service handoff

Status: Accepted
Date: 2026-08-28

Historical decision reconstructed on 2026-09-30 from completed Iteration 003.
The human reconfirmed explicit entry and direct checks progression on migration.

## Context

Non-technical users need install/pairing guidance without separate windows,
flashing internal machine stages, competing daemon processes, or false failures
while the production service starts.

## Decision

Make setup an explicit mode of the existing anchored panel. Combine dependency,
API, Bluetooth, and doctor checks behind one readiness screen. Offer a visible
package-install terminal when needed and detect completion through daemon version
checks. On success proceed directly to pairing preparation, with no extra
checks-success Continue screen. Wait for the user to acknowledge removing old
pairings before standard setup; do not invoke in-place `--repair`.

Stop production before setup. Show the pairing code only when requested, instruct
the user to tap Pair on iPhone first, and then send explicit confirmation from
the panel. Go directly to Allow notifications and wait for the user's permission
confirmation. Show `All set!` / `Your iPhone will connect shortly.` immediately
after that confirmation, but enable/start production only after successful setup
exit. Only fresh runtime ready status makes the dashboard ready.

Map malformed output, rejection, exit, timeout, and recoverable failures to safe
Retry/Cancel. Cancellation waits for process cleanup. Reconcile a delayed service
handoff rather than declaring a false setup failure. Keep every step keyboard-
complete and free of raw daemon output or notification content.

## Consequences

- UI completion, daemon setup completion, service startup, and ANCS readiness
  are distinct facts and must not be conflated.
- Missing-daemon setup must not remain stuck on a checks screen.
- Setup and production never compete for GATT registration.
- The daemon automatically applies its audio policy; disclosure and release
  validation remain obligations, without a setup-time opt-out.

## Alternatives considered

- Automatic setup entry and separate wizard windows were rejected by delivered
  panel-mode behavior.
- Extra readiness confirmation and waiting screens were removed in favor of the
  direct flow; the contradictory checks-success sentence in the old spec was
  explicitly resolved during migration.
- Waiting for runtime ready before showing completion is not the chosen UX.

## Provenance

- [Completed Iteration 003](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/iteration-003-setup-wizard.md)
- [Setup spec](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/specs/setup-wizard.md)
- Current flow: [product](../product.md#first-run-setup).
