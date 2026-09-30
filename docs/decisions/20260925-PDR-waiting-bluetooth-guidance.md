# PDR — Two-line iPhone Bluetooth recovery guidance

Status: Accepted
Date: 2026-09-25

Historical decision reconstructed on 2026-09-30 from completed Task 006 and its
recorded exact-copy review and user validation.

## Context

Users observing a bridge that keeps advertising/waiting for their iPhone need a
concise recovery hint without changing other waiting or authorization states.

## Decision

For `advertising` and `waiting-for-phone` only, show the approved copy as two
separate lines:

```text
The bridge is advertising and waiting for the iPhone.
If it stays this way for a while, restart Bluetooth on your iPhone.
```

Keep all other status/guidance behavior unchanged.

## Consequences

- Tests must assert exact wording, newline separation, both eligible states,
  and unchanged neighboring states.
- The hint asks for an iPhone-side action only if waiting persists; it does not
  introduce automatic reconnect/reset or alter the normal incoming connection.
- User hover validation confirmed the two separate lines in the relevant state.

## Alternatives considered

- No comparative options were recorded; the exact two-line copy was explicitly
  approved, reviewed, and manually validated.

## Provenance

- [Completed Task 006](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/task-006-waiting-bluetooth-guidance.md)
- Current copy: [product](../product.md#operational-dashboard).
