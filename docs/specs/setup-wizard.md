# Spec: Setup wizard

## Scope

This spec defines the first-run setup experience for one iPhone. It covers
onboarding from `SETUP REQUIRED` through a successfully running
`ancs-bridge.service`. Recovery, re-pairing, teardown, removal, and package
removal are outside this capability.

## Entry and presentation

- The wizard is entered from the existing bar widget panel when the operational
  state is `SETUP REQUIRED`.
- The wizard uses the same anchored `KeyboardPanel` and panel ownership as the
  dashboard. It is a wizard mode of the existing panel, not a separate app
  window.
- Starting the wizard never happens automatically because the daemon is
  unconfigured.
- The panel keeps the native Omarchy open-panel underline and uses the active
  theme.
- The compact dashboard is replaced by one setup step at a time. A back/cancel
  action returns to the dashboard when safe.

## User-facing language

- The UI is designed for a non-technical user.
- Each step has one short explanation and one primary action where possible.
- Raw JSON, stderr, command lines, daemon state names, error codes, logs, and
  BlueZ details are never shown in the panel.
- Technical failures become short actionable messages such as “Setup could not
  continue” with `Retry` and `Cancel` actions.
- The pairing code is shown only when the user must confirm pairing; the phone
  name is not needed in this compact step.
- Progress uses plain labels such as “Checking your setup” and “Waiting for
  your iPhone...”.
- The dependency and system checks are presented as one check. The panel keeps
  showing “Checking your setup” while both checks run, then shows a short
  result and an explicit `Continue` action before pairing begins. Fast machine
  transitions do not flash multiple intermediate screens at the user.

## Steps

1. **Setup checks** — check for `ancs-bridge`, API compatibility, Bluetooth,
   and system readiness behind one “Checking your setup” screen. If the
   daemon is missing, open a visible terminal using the documented fixed
   Omarchy package command and tell the user to return after installation. If
   both checks succeed, proceed directly to pairing preparation. If a required
   check fails, show a plain-language next action and offer retry or cancel.
2. **Pairing preparation** — if the iPhone was paired before, tell the user to
   remove the old Bluetooth pairing on Omarchy and the iPhone. Wait for the
   user to continue.
3. **Pairing setup** — launch `ancs-bridge setup` with fixed argv and show
   progress while the daemon waits for the iPhone. Tell the user to open
   **Settings → Bluetooth** and choose **“omarchy”**.
4. **Pairing confirmation** — when setup emits a confirmation request, show
   only the large passkey and tell the user: **First** tap `Pair` on the iPhone,
   **after that** confirm the pairing in the panel. Responses use the fixed
   JSON commands written to the setup process stdin; the panel offers `Confirm
   pairing`, `Reject`, and `Cancel`. The current daemon confirms or rejects the
   active request without requiring a request ID. After confirmation, go
   directly to the notification-permission step without showing another
   waiting-for-iPhone screen.
5. **Allow notifications** — when setup reaches its configuration stage, tell
   the user to tap **`Allow`** on the iPhone to allow notification forwarding.
   Keep this screen visible until the user confirms in the panel that they have
   done so. The service handoff waits for both this confirmation and successful
   setup completion.
6. **Complete** — after that confirmation, enable/start the user service in the
   background and immediately show: “All set! Your iPhone will connect shortly.”
   The dashboard continues to show the live waiting/ready state as the phone
   connects.

## Process and safety behavior

- Setup and the production daemon must never run concurrently.
- Package installation remains a visible-terminal action; the plugin does not
  run or supervise a package manager and does not use privilege escalation.
- Setup, doctor, version, and service commands use fixed argv. No daemon output
  is interpolated into shell source or command arguments.
- While a process or transition is active, duplicate actions are disabled.
- Cancel terminates the setup process, waits for process cleanup, and leaves the
  dashboard in a safe state without claiming success.
- Unexpected setup exit, malformed JSONL, rejected pairing, timeout, and
  recoverable checks expose `Retry` and `Cancel` without raw diagnostics.
- The wizard may show “All set!” after the user confirms notification
  permission, but starts the service only after daemon setup completes
  successfully. Only the operational dashboard reports ready, after observing
  a fresh, non-stale `ready` status.

## Focus and privacy

- Opening the wizard focuses its keyboard catcher.
- Tab/Shift+Tab and Left/Right move between visible actions; Enter/Space
  activates the focused action; Escape cancels when cancellation is safe.
- Closing restores the previously focused item when available.
- The wizard renders setup metadata only. Notification titles, bodies, app
  names, and payloads are never displayed, logged, or retained.
