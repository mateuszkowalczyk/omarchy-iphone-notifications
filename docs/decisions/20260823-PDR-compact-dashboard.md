# PDR — Compact dashboard and explicit service control

Status: Accepted
Date: 2026-08-23

Historical decision reconstructed on 2026-09-30 from completed Iteration 002 and
its dashboard spec. The human reconfirmed shipped behavior during migration.

## Context

Users need a small native Omarchy status/control surface, not a verbose daemon
diagnostics console or an unsolicited setup window.

## Decision

Use themed cellphone glyphs and a compact anchored panel with a title, short
status, service toggle, and connected-phone metadata. Put precise, fixed guidance
on the panel status target, not a bar tooltip; preserve native panel underline,
padding, keyboard navigation, and focus restoration. Do not render raw stderr,
daemon codes, verbose fields, or notification content.

Open the panel only through the user's shell summon/toggle action. Start/stop
`ancs-bridge.service` through fixed user-unit commands; the dashboard toggle does
not enable or disable the unit. A failed operation restores the previous desired
state; start remains waiting until active service and fresh status agree.

## Consequences

- Stopping preserves pairing, package, configuration, audio policy, and unit
  enablement; it is not integration removal or a persistent disable operation.
- Setup and destructive lifecycle flows require their own explicit actions.
- The shared model can contain more operational metadata than the panel shows.
- Later removal added a configured-device row outside ready state when safe;
  that refinement is documented in the removal decision and current product doc.

## Alternatives considered

- A verbose dashboard and raw diagnostics were excluded in favor of fixed,
  user-oriented guidance.
- Earlier PRD auto-opening and stop/disable wording were superseded by delivered
  explicit opening and start/stop-only behavior, reconfirmed on 2026-09-30.

## Provenance

- [Completed Iteration 002](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/iteration-002-operational-dashboard.md)
- [Dashboard spec](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/specs/operational-dashboard.md)
- Current behavior: [product](../product.md#operational-dashboard).
