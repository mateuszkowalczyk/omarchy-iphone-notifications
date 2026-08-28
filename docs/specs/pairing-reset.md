# Spec: Pairing reset

## Scope

This spec defines one destructive recovery path for a configured iPhone whose
Bluetooth bond is confirmed missing. It resets daemon-owned integration state
and returns to the existing first-run setup entry. Routine reconnection,
notification authorization, service recovery, disabling, complete integration
removal, and package removal are outside this capability.

## Eligibility and presentation

- The operational dashboard shows `Set up again` only when validated, fresh
  daemon status reports `state: error`, reason code
  `configured-device-not-bonded`, and a configured phone identity is present.
- Ordinary waiting, disconnected, authorization, backoff, stale, missing-daemon,
  and incompatible-API states never expose this destructive action.
- The dashboard explains in plain language that the saved iPhone pairing is
  missing. Raw daemon output and technical details remain hidden.
- Activating `Set up again` starts cleanup immediately. The narrowly eligible,
  explicitly labeled action is sufficient user intent; no second confirmation
  screen is shown.

## Direct cleanup

- `Set up again` launches fixed argv equivalent to:

  ```text
  ancs-bridge teardown --forget-device
  ```

- The daemon command owns stopping/disabling its user service, removing its
  configuration and audio policy, restoring WirePlumber when required, and
  forgetting only the configured Linux-side phone bond. The plugin never
  deletes these resources directly.
- Setup, service control, and another reset cannot start while teardown or
  cleanup verification is active. Once teardown starts, the UI does not claim
  that it can cancel the daemon operation.
- Keyboard activation and focus restoration follow the existing panel
  behavior.

## Completion and failure

- A zero command exit triggers status and service reconciliation. Completion is
  reported only after status is `unconfigured` and the user service is inactive
  and disabled.
- Successful reset returns to the ordinary `SETUP REQUIRED` dashboard and does
  not start or auto-open the setup wizard.
- The existing setup preparation step remains responsible for reminding the
  user to forget `omarchy` in iPhone Bluetooth settings when necessary.
- Command failure, malformed verification output, or verification timeout keeps
  the panel in a safe error state with `Retry` and `Back` actions. It never
  claims that cleanup succeeded.
- Closing and reopening the panel during an active reset preserves truthful
  progress through the shared service.

## Privacy and safety

- Only validated operational metadata and fixed user-facing copy are rendered.
  Notification content is never displayed, retained, or logged.
- No dynamic shell source, privilege escalation, generic Bluetooth connect, or
  guessed device identity is used.
