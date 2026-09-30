# ADR — Daemon-owned teardown with verified lifecycle completion

Status: Accepted
Date: 2026-08-29

Historical decision reconstructed on 2026-09-30. The cleanup boundary was
delivered in Iteration 004 and reused by Iteration 005 on the date above.

## Context

Reset and removal affect daemon configuration, systemd, Bluetooth pairing, and
audio/WirePlumber state. Frontend-owned deletion or success based solely on an
exit code could leave an inconsistent integration.

## Decision

Use fixed `ancs-bridge teardown --forget-device` for both reset and confirmed
removal. The daemon owns service stop/disable, configuration deletion,
exact-device audio-policy cleanup, WirePlumber restoration, and Linux-side bond
removal. Neither plugin code nor fresh-setup tests directly delete those resources.

After successful command exit, reconcile validated daemon status and systemd
active/enabled state. Completion requires `unconfigured`, inactive, and disabled.
Bound verification attempts; malformed output, failure, or timeout stays a safe
error with Retry/Back. Keep operation progress in the shared service, and exclude
setup, service control, reset, and removal while teardown/verification is active.
Once started, teardown has no panel cancellation.

Parse status incrementally into sanitized metadata, not raw JSON retained in QML
state. Unknown additive content fields must be discarded; canary tests cover this
boundary. Package removal can begin only after verified integration cleanup.

## Consequences

- A zero command exit is necessary but insufficient evidence of cleanup.
- Panel close/reopen does not lose truthful cleanup progress; this is not a
  promise to persist unfinished operations across shell restart.
- iOS-side forgetting and package/plugin deletion remain separate responsibilities.
- Retry relies on the daemon's retry-safe public cleanup, not ad hoc file removal.

## Alternatives considered

- Direct config/bond/audio deletion and exit-code-only completion violate the
  recorded cleanup contract.
- Raw status-output retention was removed during completion review of removal;
  retain only allowlisted metadata.

## Provenance

- [Iteration 004 cleanup and hardware validation](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/iteration-004-pairing-reset.md)
- [Iteration 005 reuse and completion review](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/iteration-005-integration-removal.md)
- Current boundaries: [architecture](../architecture.md#process-and-lifecycle-coordination).
