# PDR — User-controlled Bluetooth power and MIT licensing

Status: Accepted
Date: 2026-12-23

## Context

The security review found that current documentation promised Bluetooth always-on
behavior while the power helper was unused. The root MIT license was also missing.
The [human decision on #12](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/12#issuecomment-7991815309)
resolves both publication prerequisites.

## Decision

Leave Bluetooth power to the user and Omarchy. The plugin observes adapter state
and gives guidance when power is off; it must not turn Bluetooth on or enforce
always-on behavior. This supersedes the Bluetooth-power ownership in the
[2026-08-22 boundary decision](20260822-ADR-daemon-boundary.md), without changing
daemon, notification, pairing, or audio responsibilities.

Add the standard MIT license now, using the existing manifest author,
Mateusz Kowalczyk. Keep the repository private until just before marketplace
submission. No visibility change or submission is authorized by this decision.

## Consequences

- Remove unused plugin power commands and retry state, not read-only observation.
- Current documentation and powered-off guidance describe user-controlled power;
  ordinary status resumes when Bluetooth returns.
- Historical decisions and validation remain historical evidence, not rewritten
  claims that this policy was already implemented or tested.
- A license and this decision do not complete security, hardware, or release gates.

## Alternatives considered

- Implement Bluetooth always-on enforcement: rejected by the human.
- Change visibility or submit now: not authorized.
