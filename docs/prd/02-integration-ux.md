# PRD: Integration and User Journey

## Contract consumption

Consume API version 1 exactly as defined by the daemon's canonical [`02-machine-api.md`](https://github.com/mateuszkowalczyk/ancs-bridge/blob/f10b5ea663d12b4ac347d44972b9e671bf002cd7/docs/prd/02-machine-api.md). Use the daemon [README](https://github.com/mateuszkowalczyk/ancs-bridge/blob/f10b5ea663d12b4ac347d44972b9e671bf002cd7/README.md) for the supported CLI workflow. Ignore unknown additive fields, but reject unsupported versions, malformed required fields, unsafe unknown states, and invalid Bluetooth addresses before state-changing operations.

Machine-readable stdout is JSON/JSONL; stderr is diagnostic text. Never interpolate either into shell source.

## End-to-end setup flow

1. Ensure Bluetooth is on with `omarchy bluetooth power on`.
2. Check daemon presence/API; when absent, open a visible terminal for `omarchy pkg aur add ancs-bridge` and detect completion through `ancs-bridge version`.
3. Run `ancs-bridge doctor`.
4. Reuse an existing paired iPhone only when diagnostics prove ANCS readiness; otherwise explicitly confirm forget/re-pair.
5. Stop `ancs-bridge.service` before launching setup so GATT registrations cannot conflict.
6. Launch `ancs-bridge setup` with stdin enabled. Pass `--repair` only for an explicitly confirmed repair flow; setup JSONL is unconditional and phone-audio suppression is always applied by the daemon.
7. Daemon captures adapter state, registers HID GATT/setup advertisement and temporary pairing agent, then waits for iPhone-initiated pairing.
8. Show the incoming identity/passkey and return the user's explicit confirmation through the opaque request ID.
9. Daemon accepts/trusts only that phone, writes configuration, applies its exact-device and output-only audio policy, restores adapter state, and exits.
10. Enable/start the user service.
11. Production daemon registers runtime GATT/advertisement and waits for the iPhone connection.
12. If ANCS is unauthorized, show the iPhone Bluetooth-device notification-toggle instructions while monitoring status.
13. Declare setup successful only when runtime status reaches `ready`.

Malformed JSONL or unexpected setup exit is a recoverable UI failure. Show safe diagnostics and allow retry. Cancellation must terminate setup and wait for daemon cleanup before allowing another setup or starting the production service.

## Status mapping

Watch `$XDG_RUNTIME_DIR/ancs-bridge/status.json` and reconcile about every ten seconds. If stale/absent, call `ancs-bridge status` and inspect `systemctl --user is-active ancs-bridge.service`.

Map daemon states:

- `unconfigured` → `setup-required`
- `waiting-for-bluez`, `waiting-for-adapter`, `advertising`, `waiting-for-phone`, `waiting-for-services`, `subscribing`, `backoff` → `waiting`, unless timeout/error context elevates them
- `ready` → `ready`
- `waiting-for-authorization`, incompatible API, stale/dead service, or `error` → `attention`

Detailed state and reason/error codes remain visible in the panel and tooltip.

## Reconnection journey

Normal reconnect is incoming from the iPhone:

1. Plugin keeps the local adapter powered.
2. Daemon keeps/recreates its HID and ANCS-soliciting advertisement.
3. iPhone reconnects to the bonded accessory.
4. Daemon observes `ServicesResolved` and ANCS availability/authorization.
5. Daemon subscribes Data Source, then Notification Source.
6. Status becomes `ready` and forwarding resumes.

On disconnect the daemon clears only session state and resumes advertising/waiting. On BlueZ restart, adapter loss, or resume, it rebuilds stale handles with 1/2/5/10/30-second backoff and five-second reconciliation.

Neither component routinely calls generic `Device1.Connect()`. Recover connection restarts/re-registers the daemon and provides precise iPhone guidance rather than looping attempts.

Routine reconnect should need no desktop action and no repeated iPhone Settings visit. A one-time iPhone action is acceptable when iOS explicitly requires authorization or pairing.

## Audio-suppression user experience

Explain that suppression creates an exact-address WirePlumber rule owned by the daemon, disables only the configured iPhone's PipeWire device, and restarts WirePlumber. AirPods and other Bluetooth devices must remain unaffected.

The plugin does not generate the rule itself. It asks the daemon to apply/remove it and reports the result. In the current daemon contract, setup applies this policy automatically; the plugin discloses it but does not offer a setup-time opt-out. Hardware acceptance must prove ANCS remains ready and AirPods playback/microphone remain functional.

## Disable, re-pair, and remove

- Disable bridge stops/disables the user service but retains package, pairing, and configuration for later re-enable.
- Re-pair stops the service, obtains explicit confirmation before forgetting the old phone when needed, reruns `ancs-bridge setup --repair`, and restarts only after success.
- Remove integration stops/disables service, runs `ancs-bridge teardown`, removes/reverts audio suppression, then optionally forgets the phone.
- Package removal is a separate visible-terminal action.
- Documentation warns that direct plugin deletion cannot run cleanup.

## End-to-end acceptance

- Setup and production daemon never run concurrently.
- Every setup exit path restores temporary adapter state through the daemon before the UI continues.
- Version incompatibility fails safely before pairing/service/configuration mutation.
- Suspend, range loss, iPhone Bluetooth off/on, and component restarts return to `ready` without connection spam.
- Authorization and iPhone-initiated connection guidance is explicit when needed.
- Audio suppression affects only the configured iPhone and is fully reversible.
