# PDR — Skip repeating pairing solely for a live setup privacy check

Status: Accepted
Date: 2026-12-23

## Context

The #12 privacy follow-up covered a synthetic notification on the configured
integration. A separate live setup-UI check would require removing that working
integration and pairing again. Earlier physical pairing/cancellation checks did
not establish setup privacy, but isolated setup checks already exercise additive
content rejection, sampled collectors and fixed error guidance. No live setup
content leak has been demonstrated.

## Decision

Do not repeat removal/pairing solely for this live setup-UI privacy check. Record
it as **not performed**, not passed. This records the
[operator decision in #12](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/12#issuecomment-7994735995).

## Consequences

- Keep the working integration and the existing isolated setup privacy evidence.
- The metadata-only privacy policy is unchanged; no content retention is allowed.
- Other unperformed privacy/hardware checks remain explicit gaps. This decision
  does not establish full privacy acceptance or authorize release/publication.

## Alternatives considered

- Remove and pair again solely for the check: declined by the operator.
- Treat isolated checks as a complete live privacy pass: unsupported.
