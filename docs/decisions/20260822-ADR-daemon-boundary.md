# ADR — Source-only plugin and daemon contract boundary

Status: Accepted
Date: 2026-08-22

Historical decision reconstructed on 2026-09-30. The date reflects completed
Iteration 001, not a newly invented acceptance timestamp.

## Context

Omarchy needs a guided frontend for iPhone notifications without duplicating the
installed daemon's ANCS implementation or introducing a bundled executable.

## Decision

Ship source-only QML/JavaScript with a shared model/controller. The plugin owns
Omarchy UI and Bluetooth-power policy; `ancs-bridge` owns ANCS/GATT, notification
delivery, configuration, pairing, audio policy, and cleanup.

Consume the daemon's canonical machine API v1 at an exact reviewed revision.
Use fixtures and strict validation rather than copying its JSON schemas. Ignore
unknown additive fields, but reject unsupported versions, malformed required
fields, unsafe states, addresses, and timestamps. Retain only validated
operational metadata; notification content is outside the plugin boundary.

Use fixed argv for daemon, user-systemd, and Bluetooth commands. Separate machine
stdout from stderr; neither may become dynamic shell source. Keep package actions
in a visible terminal with no hidden installer or privilege escalation.

## Consequences

- The installed compatible daemon is a required dependency; API upgrades require
  a reviewed contract/pin update rather than guessing compatibility.
- Shared service state keeps every UI flow consistent and testable with fixtures.
- Fixtures do not mutate real Bluetooth, systemd, audio, or pairing state.
- Source-only delivery and metadata-only state remain marketplace/security
  constraints, not optional implementation details.

## Alternatives considered

- Bundled/native daemon, duplicated ANCS, copied schemas, dynamic shell commands,
  and notification-content storage are excluded by the recorded requirements.
  No additional comparative evaluation was recorded.

## Provenance

- [Completed Iteration 001](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/iteration-001-contract-foundation.md)
- [Distribution/security requirements](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/prd/03-distribution-security.md)
- Current component layout and daemon revision: [architecture](../architecture.md).
