# Spec: Operational dashboard

## Scope

This spec defines the bar widget and compact panel delivered by Iteration 002.
It does not define setup, pairing, recovery, teardown, package installation, or
audio-policy workflows; those remain future capabilities described by the PRDs.

## Shared service and daemon boundary

- The shared service consumes `ancs-bridge` machine API v1 and exposes validated
  daemon availability, API compatibility, status, and user-service state.
- Service control is limited to the per-user unit
  `ancs-bridge.service`.
- Start and stop use fixed argv equivalent to:

  ```text
  systemctl --user start ancs-bridge.service
  systemctl --user stop ancs-bridge.service
  ```

- No `sudo`, `pkexec`, shell interpolation, or dynamic daemon output is used.
- The service remains enabled; the toggle changes only its current active state.
- A control operation is busy while in flight. Failed operations expose fixed
  `service-start-failed` or `service-stop-failed` guidance and restore the
  previous desired state.
- After starting, the service remains in a waiting transition until the user
  service is active and the daemon publishes a fresh, non-stale status.
- Refresh requests received while a refresh is already running are coalesced
  and executed immediately after the active refresh completes; they are not
  delayed until the next ten-second polling interval.

## Bar widget

The widget uses the active Omarchy theme’s normal foreground color. State icons
are Nerd Font cellphone glyphs and are not independently recolored by state.

| Condition | Icon | Compact status |
| --- | --- | --- |
| Ready | `cellphone` | `READY` |
| Waiting or starting | `cellphone_off` | `WAITING` |
| Setup required | `cellphone_cog` | `SETUP REQUIRED` |
| User-disabled service | `cellphone_off` | `STOPPED` |
| Bluetooth powered off, error, stale status, missing/incompatible daemon | `cellphone_information` | `NEEDS ATTENTION` or a specific requirement |

The widget has no bar tooltip because the panel is the detail view. Hovering the
tightly-sized status text target shows a fixed, user-oriented description of the
current condition without an `iPhone notifications` prefix, positioned near
that status target. The waiting icon variant is not used. A user-disabled
service remains represented by `cellphone_off` after a shell reload when the
status reports an inactive service with the daemon-not-running stale signature.

Clicking routes through the Omarchy shell’s plugin summon/toggle path. The
widget exposes its button as the panel anchor. While the panel is open, the
bar uses Omarchy’s native accent underline with the shell’s default indicator
extent. The widget does not auto-open the panel based on service state.

## Compact panel

The panel uses `KeyboardPanel` anchored to the widget button. Its content fills
the panel’s built-in popup padding, matching first-party Network and Bluetooth
panels.

The panel contains, in order:

1. A hero row with the current cellphone icon, the `iPhone Notifications`
   title, a short state line, and a trailing service toggle.
2. A standard panel separator.
3. A metadata row for the connected phone, shown only while the compact status
   is `READY`:
   - left label: `Connected Device`, using the subdued metadata-label style;
   - right value: the phone name, right-aligned using the metadata-value style.

The compact panel does not display connection, notification, timestamp, raw
stderr, notification content, or verbose daemon fields. If the state is not
`READY`, or no phone is configured, the metadata row and the separator directly
above it are hidden.

The service toggle is disabled when the daemon is missing or its API is
incompatible. Its tooltip identifies whether the available action is starting
or stopping the user service.

## Focus and routing

- Opening the panel focuses its keyboard catcher and refreshes the shared
  service.
- Left/right navigation moves focus to or away from the service toggle.
- Enter/Space activates the focused toggle or refreshes the service.
- Escape closes the panel.
- Closing restores the previously focused item when available.
- Directly summoned panels resolve the shared service through
  `shell.serviceFor(manifest.id)` and tolerate temporary service absence.

## Privacy and safety

Only operational metadata needed for the compact view is rendered. Notification
title, body, app name, and payload fields are neither displayed nor retained by
the dashboard view model. All state-changing process commands use fixed argv.
