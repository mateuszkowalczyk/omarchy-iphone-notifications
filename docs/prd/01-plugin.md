# PRD: Omarchy Plugin

## Product and repository boundaries

Build a source-only, MIT-licensed Omarchy shell plugin that provides the complete guided experience for installing, pairing, observing, recovering, disabling, and removing iPhone notification forwarding.

The plugin owns the product-facing workflow, Omarchy UI, and Bluetooth always-on policy. It does not implement ANCS and bundles no daemon or native executable. It consumes the versioned [`ancs-bridge` machine API v1](https://github.com/mateuszkowalczyk/ancs-bridge/blob/f10b5ea663d12b4ac347d44972b9e671bf002cd7/docs/prd/02-machine-api.md), with the daemon README as the user-facing command reference. The supported daemon revision must be pinned to an exact reviewed commit until a tagged release is adopted; the plugin must not copy the daemon's JSON schemas into this repository.

V1 must provide:

- One configured iPhone with read-only notification forwarding.
- A bar status widget, panel, shared service, and complete setup wizard.
- Visible-terminal installation of the source-built `ancs-bridge` AUR package.
- Guided pairing, notification authorization, reconnection guidance, phone-audio suppression disclosure, and cleanup.
- Automatic frontend recovery after Omarchy shell restart and clear visibility into daemon, adapter, phone, authorization, and subscription state.

V1 explicitly excludes notification actions, replies, history, filters, multiple phones, media control, Apple Media Service, MAP/SMS, and support for non-Omarchy frontends.

The initial compatibility target is Omarchy 4, Quickshell 0.3, BlueZ 5.87, the detected Intel Bluetooth controller, and a physical iPhone. Other capable adapters must be presented as experimental until they pass the complete hardware acceptance matrix.

## Identity and architecture

- Repository: `omarchy-iphone-notifications`
- Plugin ID: `mateuszkowalczyk.iphone-notifications`
- Kinds: `["bar-widget", "panel", "service"]`
- Entry points: `barWidget`, `panel`, and `service`
- License: MIT

Follow the current [Omarchy shell plugin contract](https://github.com/basecamp/omarchy/blob/quattro/shell/README.md). The service is the shared model/controller. Omarchy injects it into the panel; the bar widget retrieves it through `shell.serviceFor(manifest.id)` and tolerates the short period before service availability.

## Service requirements

The service must:

- Observe Quickshell Bluetooth adapter/device state.
- Watch `$XDG_RUNTIME_DIR/ancs-bridge/status.json` and validate `apiVersion` before trusting it.
- Reconcile approximately every ten seconds using `ancs-bridge status` and `systemctl --user is-active ancs-bridge.service` when status is absent or stale. The daemon's machine commands emit JSON without a format flag.
- Expose one model for daemon availability/compatibility, adapter state, phone state, setup progress, systemd state, ANCS authorization, subscription readiness, timestamps, and actionable errors.
- Open setup once when configuration is incomplete. After dismissal, do not repeatedly reopen it in the same shell session; leave the bar widget actionable.
- Keep Bluetooth on whenever the plugin is enabled. If the adapter is absent or disabled, invoke fixed arguments equivalent to `omarchy bluetooth power on` with debounce and exponential backoff so persistent rfkill is handled at the Omarchy layer.
- Use [`Quickshell.Bluetooth`](https://quickshell.org/docs/v0.3.0/types/Quickshell.Bluetooth/) only for adapter/device observation and management; never implement GATT/ANCS or auto-call generic BlueZ `Connect()`.

## Bar widget

Expose four top-level states:

- `setup-required`
- `waiting`
- `ready`
- `attention`

Use the active Omarchy theme for icon and color. Tooltip text gives the precise state or required action. Clicking calls the shell toggle/summon path for the plugin panel.

## Panel contract

- Implement `open(payloadJson)` and `close()`.
- Use theme-provided styling.
- Manage focus correctly and support complete keyboard navigation.
- Render setup, waiting, authorization, ready, recoverable error, incompatible daemon, and removal states.

## First-run wizard

Present these ordered steps:

1. Welcome and disclosures: privacy, Bluetooth always-on policy, daemon installation, and the mandatory daemon-owned phone-audio suppression policy.
2. Detect `ancs-bridge` and validate machine API compatibility.
3. If missing, open a visible terminal with fixed arguments equivalent to `omarchy launch terminal omarchy pkg aur add ancs-bridge`; poll for binary/version completion without controlling the package-manager session.
4. Run `ancs-bridge doctor` and explain unsupported adapter, BlueZ, advertising, or WirePlumber conditions.
5. Reuse an existing pairing only when diagnostics prove ANCS readiness; otherwise obtain explicit confirmation before forgetting/re-pairing.
6. Stop the production user service and launch `ancs-bridge setup` with stdin enabled. Use `--repair` only for an explicitly confirmed repair of a configured, non-ready bond. Setup JSONL is the default machine output and setup always applies the daemon's exact-device and output-only phone-audio policy.
7. Show iPhone Settings → Bluetooth instructions, incoming phone identity, and passkey. Send explicit confirm/reject/cancel through Quickshell [`Process.write()`](https://quickshell.org/docs/v0.3.0/types/Quickshell.Io/Process/).
8. Explain the mandatory exact-device audio suppression, output-only Bluetooth role, and WirePlumber restart.
9. Enable/start `ancs-bridge.service` under the user default target.
10. When status is `waiting-for-authorization`, explain the notification-related toggle in the iPhone Bluetooth-device details.
11. Wait for `ready`; offer a test screen that observes only `lastNotificationAt`, never notification content.

The wizard permits cancellation and retry. It must not leave setup and production daemon competing for GATT registration.

## Operational dashboard

Display:

- Adapter and Bluetooth-power status.
- Configured phone name/address and connection state.
- systemd service state.
- `ServicesResolved`, ANCS availability/authorization, and subscription readiness.
- Last state transition and last-notification timestamps.
- Stable daemon reason/error codes translated into user-oriented guidance.

Controls:

- Restart bridge.
- Recover connection.
- Re-pair.
- Disable bridge.
- Remove integration.

Recover connection restarts/re-registers the daemon and asks the user to tap the Linux host on the iPhone when necessary. It must not create a connection-spam loop.

Remove integration requires confirmation, stops/disables the service, runs daemon teardown, removes audio suppression, restarts WirePlumber when needed, and offers keep-pairing by default or forget-pairing. A separate visible-terminal action may remove the AUR package. Warn that directly deleting the plugin cannot execute cleanup and may leave service, package, configuration, and audio rule behind.

## Acceptance criteria

- A new user can install the daemon, pair, authorize notifications, and reach `ready` through the panel plus visible package-build terminal.
- The widget always shows meaningful state and opens the correct panel.
- Setup dismissal does not produce an auto-open loop.
- Adapter recovery does not produce a Bluetooth-power command storm.
- Missing/incompatible daemon versions show actionable install/upgrade UI rather than undefined behavior.
- UI does not display, log, or persist forwarded content outside the standard Linux notification.
- Every state passes visual and keyboard-navigation QA.
