# PRD: Integration and User Journey

## Contract consumption

Consume API version 1 exactly as defined by the daemon's canonical [`02-machine-api.md`](https://github.com/mateuszkowalczyk/ancs-bridge/blob/c4544e0/docs/prd/02-machine-api.md). Use the daemon [README](https://github.com/mateuszkowalczyk/ancs-bridge/blob/c4544e0/README.md) for the supported CLI workflow. Ignore unknown additive fields, but reject unsupported versions, malformed required fields, unsafe unknown states, and invalid Bluetooth addresses before state-changing operations.

Machine-readable stdout is JSON/JSONL; stderr is diagnostic text. Never interpolate either into shell source.

## End-to-end setup flow

1. Ensure Bluetooth is on with `omarchy bluetooth power on`.
2. Check daemon presence/API and run `ancs-bridge doctor` behind one user-facing readiness screen; when absent, open a visible terminal for `omarchy pkg aur add ancs-bridge` and detect completion through `ancs-bridge version`. Proceed directly to pairing preparation when the checks succeed.
3. If the iPhone was paired before, instruct the user to remove the old Bluetooth pairing on Omarchy and the iPhone, and wait for confirmation before continuing.
4. Reuse an existing paired iPhone only when diagnostics prove ANCS readiness; otherwise require the old pairing to be forgotten before standard setup. A configured missing bond uses `Set up again` first.
5. Stop `ancs-bridge.service` before launching setup so GATT registrations cannot conflict.
6. Launch `ancs-bridge setup` with stdin enabled and do not pass `--repair`; pairing reset returns to unconfigured state before another standard setup. Setup JSONL is unconditional and phone-audio suppression is always applied by the daemon.
7. Daemon captures adapter state, registers HID GATT/setup advertisement and temporary pairing agent, then waits for iPhone-initiated pairing.
8. Show the pairing code and tell the user to tap `Pair` on the iPhone first, then confirm in the panel. Return the user's explicit `confirm` or `reject` command for the active confirmation.
9. Daemon accepts/trusts only that phone, writes configuration, applies its exact-device and output-only audio policy, restores adapter state, and exits.
10. Tell the user to tap `Allow` on the iPhone to allow notification forwarding and wait for confirmation in the panel.
11. Enable/start the user service only after that confirmation.
12. Production daemon registers runtime GATT/advertisement and waits for the iPhone connection.
13. Declare the wizard complete after the user confirms the Allow action and
    service startup has been requested; runtime status may remain waiting until
    the iPhone connects.

Malformed JSONL or unexpected setup exit is a recoverable UI failure. Show safe diagnostics and allow retry. Cancellation must terminate setup and wait for daemon cleanup before allowing another setup or starting the production service.

## Status mapping

Watch `$XDG_RUNTIME_DIR/ancs-bridge/status.json` and reconcile about every ten seconds. If stale/absent, call `ancs-bridge status` and inspect `systemctl --user is-active ancs-bridge.service`.

Map daemon states:

- `unconfigured` → `setup-required`
- `waiting-for-bluez`, `waiting-for-adapter`, `advertising`, `waiting-for-phone`, `waiting-for-services`, `subscribing`, `backoff` → `waiting`, unless timeout/error context elevates them
- `ready` → `ready`
- Incompatible API, stale/dead service, or `error` → `attention`

Detailed state and reason/error codes remain visible in the panel and tooltip.

## Reconnection journey

Normal reconnect is incoming from the iPhone:

1. Plugin keeps the local adapter powered.
2. Daemon keeps/recreates its HID and ANCS-soliciting advertisement.
3. iPhone reconnects to the bonded accessory.
4. Daemon observes `ServicesResolved` and ANCS availability.
5. Daemon subscribes Data Source, then Notification Source.
6. Status becomes `ready` and forwarding resumes.

On disconnect the daemon clears only session state and resumes advertising/waiting. On BlueZ restart, adapter loss, or resume, it rebuilds stale handles with 1/2/5/10/30-second backoff and five-second reconciliation.

Neither component routinely calls generic `Device1.Connect()`. A confirmed
missing configured bond is not repaired in place; the panel offers an explicit
`Set up again` action that removes the old integration state before another
standard setup.

Routine reconnect should need no desktop action and no repeated iPhone Settings visit.

## Audio-suppression user experience

Explain that suppression creates an exact-address WirePlumber rule owned by the daemon, disables only the configured iPhone's PipeWire device, and restarts WirePlumber. AirPods and other Bluetooth devices must remain unaffected.

The plugin does not generate the rule itself. It asks the daemon to apply/remove it and reports the result. In the current daemon contract, setup applies this policy automatically; the plugin discloses it but does not offer a setup-time opt-out. Hardware acceptance must prove ANCS remains ready and AirPods playback/microphone remain functional.

## Disable, reset pairing, and remove

- Disable bridge stops/disables the user service but retains package, pairing, and configuration for later re-enable.
- Set up again is offered only when daemon status confirms the configured bond is missing. Activating it immediately runs `ancs-bridge teardown --forget-device`, verifies the bridge is unconfigured and inactive, and returns to the standard setup-required dashboard without starting setup automatically; there is no second confirmation screen.
- Remove integration stops/disables service, runs `ancs-bridge teardown --forget-device`, removes/reverts audio suppression, and reminds the user to forget `omarchy` on the iPhone. `Remove device` keeps the daemon package; `Remove device & service` opens visible-terminal package removal after verified cleanup.
- Package removal is a separate visible-terminal action.
- Documentation warns that direct plugin deletion cannot run cleanup.

## End-to-end acceptance

- Setup and production daemon never run concurrently.
- Every setup exit path restores temporary adapter state through the daemon before the UI continues.
- Version incompatibility fails safely before pairing/service/configuration mutation.
- Suspend, range loss, iPhone Bluetooth off/on, and component restarts return to `ready` without connection spam.
- iPhone-initiated connection guidance is explicit when needed.
- Audio suppression affects only the configured iPhone and is fully reversible.
