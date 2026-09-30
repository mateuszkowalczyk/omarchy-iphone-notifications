# PDR — Direct reset only for a confirmed missing pairing

Status: Accepted
Date: 2026-08-28

Historical decision reconstructed on 2026-09-30 from completed Iteration 004,
including the user-validated removal of a redundant confirmation screen.

## Context

A configured phone whose Linux-side bond is missing cannot be fixed by ordinary
reconnection, but destructive reset must not be offered for transient waiting,
authorization, or disconnection states.

## Decision

Offer `Set up again` only when compatible, fresh validated daemon status contains
a configured phone identity, `state: error`, and
`reasonCode: configured-device-not-bonded`. Explain the missing pairing in plain
language.

That explicit, narrowly eligible action immediately delegates to
`ancs-bridge teardown --forget-device`, without a second confirmation. Block
conflicting operations and verify unconfigured/inactive/disabled state before
returning to the ordinary setup-required dashboard. Do not start or auto-open
setup. Preserve shared progress across panel reopen; failures offer Retry/Back,
never premature success or cancellation of running teardown.

## Consequences

- Routine reconnect remains non-destructive and daemon-owned.
- Reset removes old configuration/audio/service state before standard setup;
  the plugin does not repair a bond in place or guess the device identity.
- The iPhone-side bond remains the user's responsibility in setup preparation.
- Eligibility and verification require focused tests and physical missing-bond QA.

## Alternatives considered

- The second reset confirmation screen was explicitly removed during user QA;
  the labeled action already expresses sufficient intent in this exact state.
- General reconnect/reset controls and in-place repair were outside the approved
  recovery path.

## Provenance

- [Completed Iteration 004 and validation notes](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/iteration-004-pairing-reset.md)
- [Pairing reset spec](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/specs/pairing-reset.md)
- Current behavior: [product](../product.md#missing-pairing-recovery).
