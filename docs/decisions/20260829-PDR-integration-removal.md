# PDR — Secondary confirmed removal with separate package cleanup

Status: Accepted
Date: 2026-08-29

Historical decision reconstructed on 2026-09-30 from completed Iteration 005
and its physical-iPhone/user validation notes.

## Context

Users need complete integration cleanup without making destructive removal a
primary dashboard action or confusing daemon cleanup, package removal, and
deleting the Omarchy plugin.

## Decision

Expose a small subdued `Remove integration` icon in the configured-device row
only for fresh compatible configured status and no conflicting operation. Use a
short non-technical confirmation with Cancel, `Remove device`, and
`Remove device & service`.

Both removal choices forget the Linux-side pairing through verified daemon
teardown. Device-only removal keeps the package. Device-and-service removal opens
the fixed visible package-removal terminal automatically only after cleanup is
verified. Retry preserves that selection. The plugin does not control the
terminal session or assert package-removal success.

The package-command handoff above is superseded by the accepted
[20261017 manual-removal decision](20261017-PDR-manual-package-removal.md):
open a plain terminal and offer a user-run narrow command, not automatic
execution of Omarchy's recursive package-removal wrapper.

Completion confirms Linux-side cleanup, reminds the user to forget “omarchy” in
iPhone Bluetooth settings, and explains separate plugin removal. Warn that
directly deleting the plugin cannot run cleanup. All actions support keyboard,
accessible labeling, focus restoration, and truthful shared progress.

## Consequences

- A configured-device row can remain visible outside ready state when removal
  is safely available; removal stays secondary rather than a main action.
- Package-terminal failure cannot invalidate already verified integration cleanup.
- General removal needs confirmation, unlike the narrowly eligible reset action.
- Live-shell QA is essential: static lint missed panel instantiation/icon hover
  failures, and user validation confirmed the fitted one-row confirmation layout.

## Alternatives considered

- Primary-action removal and direct plugin deletion do not provide the chosen
  safety/cleanup UX.
- Hidden package removal, pre-verification package launch, and treating package
  completion as integration completion were excluded by the recorded contract.

## Provenance

- [Completed Iteration 005 and validation notes](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/tasks/archived/iteration-005-integration-removal.md)
- [Removal spec](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/blob/531b218a450ac04439f0a2a43343354753c8d63d/docs/specs/integration-removal.md)
- Current behavior: [product](../product.md#integration-removal).
