# PRD: Omarchy Plugin

## Product and repository boundaries

Build a source-only, MIT-licensed Omarchy shell plugin that provides the complete guided experience for installing, pairing, observing, recovering, disabling, and removing iPhone notification forwarding.

The plugin owns the product-facing workflow, Omarchy UI, and Bluetooth always-on policy. It does not implement ANCS and bundles no daemon or native executable. It consumes the versioned [`ancs-bridge` machine API v1](https://github.com/mateuszkowalczyk/ancs-bridge/blob/c4544e0/docs/prd/02-machine-api.md), with the daemon README as the user-facing command reference. The supported daemon revision must be pinned to an exact reviewed commit until a tagged release is adopted; the plugin must not copy the daemon's JSON schemas into this repository.

V1 must provide:

- One configured iPhone with read-only notification forwarding.
- A bar status widget, panel, shared service, and complete setup wizard.
- Visible-terminal installation of the source-built `ancs-bridge` AUR package.
- Guided pairing, reconnection guidance, phone-audio suppression disclosure, and cleanup.
- Automatic frontend recovery after Omarchy shell restart and clear visibility into daemon, adapter, phone, and subscription state.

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
- Expose one model for daemon availability/compatibility, adapter state, phone state, setup progress, systemd state, subscription readiness, timestamps, and actionable errors.
- Open setup once when configuration is incomplete. After dismissal, do not repeatedly reopen it in the same shell session; leave the bar widget actionable.
- Keep Bluetooth on whenever the plugin is enabled. If the adapter is absent or disabled, invoke fixed arguments equivalent to `omarchy bluetooth power on` with debounce and exponential backoff so persistent rfkill is handled at the Omarchy layer.
- Use [`Quickshell.Bluetooth`](https://quickshell.org/docs/v0.3.0/types/Quickshell.Bluetooth/) only for adapter/device observation and management; never implement GATT/ANCS or auto-call generic BlueZ `Connect()`.

## Bar widget

Expose four top-level states:

- `setup-required`
- `waiting`
- `ready`
- `attention`

Use the active Omarchy theme for icon and color. The panel’s status tooltip
gives the precise state or required action; the bar icon itself has no tooltip.
Clicking calls the shell toggle/summon path for the plugin panel.

## Panel contract

- Implement `open(payloadJson)` and `close()`.
- Use theme-provided styling.
- Manage focus correctly and support complete keyboard navigation.
- Render setup, waiting, ready, recoverable error, incompatible daemon, and removal states.

## First-run wizard

Present these ordered steps:

1. Begin with one combined readiness check covering `ancs-bridge`, machine API compatibility, Bluetooth, and system readiness. If missing, open a visible terminal with fixed arguments equivalent to `omarchy launch terminal omarchy pkg aur add ancs-bridge`; poll for binary/version completion without controlling the package-manager session. When the checks succeed, proceed directly to pairing preparation.
2. If the iPhone was paired before, instruct the user to remove the old Bluetooth pairing on Omarchy and the iPhone, then wait for confirmation before continuing.
3. Reuse an existing pairing only when diagnostics prove ANCS readiness; otherwise require the old pairing to be forgotten before standard setup. A configured missing bond uses `Set up again` first.
4. Stop the production user service and launch `ancs-bridge setup` with stdin enabled. The plugin does not invoke `--repair`; pairing reset returns to unconfigured state before another standard setup. Setup JSONL is the default machine output and setup always applies the daemon's exact-device and output-only phone-audio policy.
5. Show concise iPhone `Settings → Bluetooth` instructions and the pairing code. Ask the user to tap `Pair` on the iPhone first, then confirm in the panel. Send explicit `confirm`, `reject`, or `cancel` commands for the active confirmation through Quickshell [`Process.write()`](https://quickshell.org/docs/v0.3.0/types/Quickshell.Io/Process/).
6. Explain the mandatory exact-device audio suppression, output-only Bluetooth role, and WirePlumber restart.
7. Tell the user to tap `Allow` on the iPhone to allow notification forwarding, wait for the user's confirmation in the panel, then enable/start `ancs-bridge.service` under the user default target.
8. Show the final confirmation immediately after the user confirms the Allow action; start the user service in the background and let the iPhone connect shortly afterward. The dashboard observes only `lastNotificationAt`, never notification content.

The wizard permits cancellation and retry. It must not leave setup and production daemon competing for GATT registration.

## Operational dashboard

Display:

- Adapter and Bluetooth-power status.
- Configured phone name/address and connection state.
- systemd service state.
- `ServicesResolved`, ANCS availability, and subscription readiness.
- Last state transition and last-notification timestamps.
- Stable daemon reason/error codes translated into user-oriented guidance.

Controls:

- Set up again after a confirmed missing pairing.
- Disable bridge.
- Remove integration.

When daemon status confirms that the configured iPhone bond is missing, explain
the problem and offer `Set up again`. Activating that explicit recovery action
runs daemon teardown with device forgetting immediately and returns to the
standard unconfigured state without a second confirmation screen.
Do not offer this destructive reset for routine disconnection, reconnection,
authorization, or other transient waiting states.

Remove integration requires confirmation, stops/disables the service, runs daemon teardown with Linux-side pairing removal, removes audio suppression, and restarts WirePlumber when needed. It offers `Remove device`, which keeps the daemon package, and `Remove device & service`, which opens visible-terminal package removal after verified cleanup. Remind the user to forget `omarchy` in iPhone Bluetooth settings. Warn that directly deleting the plugin cannot execute cleanup and may leave service, package, configuration, and audio rule behind.

## Acceptance criteria

- A new user can install the daemon, pair, and reach `ready` through the panel plus visible package-build terminal.
- The widget always shows meaningful state and opens the correct panel.
- Setup dismissal does not produce an auto-open loop.
- Adapter recovery does not produce a Bluetooth-power command storm.
- Missing/incompatible daemon versions show actionable install/upgrade UI rather than undefined behavior.
- UI does not display, log, or persist forwarded content outside the standard Linux notification.
- Every state passes visual and keyboard-navigation QA.
