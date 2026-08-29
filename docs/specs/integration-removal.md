# Spec: Integration removal

## Scope

This spec defines deliberate removal of a configured iPhone notification
integration. It covers daemon-owned cleanup, Linux-side pairing removal, and
optional visible-terminal removal of the daemon package. It does
not remove the Omarchy plugin itself or change routine service, reconnection,
pairing-reset, or setup behavior.

## Entry and confirmation

- When fresh validated status contains a configured phone and the daemon API is
  compatible, the dashboard shows a small, subdued icon button in the
  configured-device row, behind the existing separator, with the tooltip and
  accessible label `Remove integration`. Removal is not presented as a primary
  dashboard action.
- Removal is unavailable while setup, service control, pairing reset, another
  removal, or stale/incompatible/missing-daemon handling prevents a safe
  state-changing operation.
- Activating the icon opens a short, non-technical confirmation step.
- `Remove device` removes the integration and Linux-side Bluetooth pairing but
  keeps the daemon package installed.
- `Remove device & service` performs the same cleanup and then opens visible
  package removal after cleanup is verified.
- Cancel returns without changing system state. The UI warns that deleting the
  plugin directly cannot perform this cleanup.

## Cleanup

- Both removal choices run fixed argv equivalent to:

  ```text
  ancs-bridge teardown --forget-device
  ```

- The daemon owns service stop/disable, configuration removal, audio-policy
  cleanup, WirePlumber restoration, and Linux-side bond removal. The
  plugin does not delete these resources directly.
- Setup, service control, pairing reset, and duplicate removal actions remain
  mutually exclusive while teardown or verification is active.
- Once teardown starts, the UI does not offer cancellation or claim completion
  early. Progress survives panel close/reopen through the shared service.

## Completion and failure

- A successful command triggers reconciliation. Completion is reported only
  after status is `unconfigured` and the user service is inactive and disabled.
- Completion states that the Linux-side pairing was forgotten and reminds the
  user to also forget `omarchy` in iPhone **Settings → Bluetooth** because Linux
  cleanup cannot remove the iOS-side entry.
- Command failure, malformed verification, or timeout exposes fixed,
  privacy-safe `Retry` and `Back` actions without claiming cleanup succeeded.
- Retrying preserves whether package removal was selected and uses the same
  fixed teardown command.

## Optional package removal

- When `Remove device & service` was selected, verified integration cleanup
  automatically opens a visible terminal using fixed argv equivalent to:

  ```text
  omarchy launch terminal omarchy pkg drop ancs-bridge
  ```

- The plugin does not control or parse the package-manager session and does not
  claim that package removal succeeded.
- Failing to launch or complete package removal does not change the already
  verified integration-cleanup result.
- The completion copy explains that the Omarchy plugin remains installed and
  must be removed separately through the normal plugin-management path.

## Focus, privacy, and safety

- The icon button and every confirmation, progress, failure, and completion
  action support the panel's existing keyboard navigation, accessible labeling,
  and focus restoration behavior.
- Only validated operational metadata and fixed user-facing copy are rendered.
  Notification content, raw daemon output, and arbitrary diagnostics are never
  displayed, retained, or logged.
- Commands use fixed argv with no dynamic shell source, privilege escalation,
  generic Bluetooth connect, or guessed device identity.
