# Omarchy iPhone notifications

Source-only Omarchy shell plugin for the installed [`ancs-bridge`](https://github.com/mateuszkowalczyk/ancs-bridge) daemon.

## Compatibility

The initial implementation targets machine API v1 at daemon commit
[`f10b5ea`](https://github.com/mateuszkowalczyk/ancs-bridge/tree/f10b5ea663d12b4ac347d44972b9e671bf002cd7)
(package version `0.1.0`). The canonical contract is the daemon's
[machine API](https://github.com/mateuszkowalczyk/ancs-bridge/blob/f10b5ea663d12b4ac347d44972b9e671bf002cd7/docs/prd/02-machine-api.md);
the daemon [README](https://github.com/mateuszkowalczyk/ancs-bridge/blob/f10b5ea663d12b4ac347d44972b9e671bf002cd7/README.md)
describes the user-facing workflow.

The plugin targets Omarchy 4, Quickshell 0.3, BlueZ 5.87, the validated Intel
Bluetooth controller, and one physical iPhone. Other adapters are experimental
until they pass the complete hardware matrix.

## What it does

- Observes daemon and Quickshell Bluetooth state.
- Shows setup-required, waiting, ready, and attention states in the bar.
- Uses the daemon's metadata-only API and never stores notification content.
- Keeps Bluetooth powered while the plugin is enabled, through Omarchy's
  Bluetooth power policy.

`ancs-bridge` must already be installed. Installation and package removal are
performed only in a visible terminal using Omarchy's package workflow; the
plugin does not bundle an executable, use an install hook, or invoke privilege
escalation.

## Audio and service policy

The daemon owns the exact-device iPhone audio suppression and output-only
Bluetooth role. Current daemon setup applies that policy automatically and may
restart WirePlumber. AirPods and other Bluetooth devices must remain unaffected.
The plugin discloses this behavior and delegates its cleanup to
`ancs-bridge teardown`.

The daemon user service is enabled or disabled only through explicit user
actions. The plugin does not start setup and production daemon processes at the
same time.

## Cleanup

Remove integration through the plugin so it can run:

```text
ancs-bridge teardown
```

Use `--forget-device` only after explicit confirmation. Before a fresh setup
test, reset daemon-owned state with `ancs-bridge teardown --forget-device`,
verify `ancs-bridge status` reports `unconfigured`, verify the user service is
inactive and disabled, and forget the Linux host from the iPhone's Bluetooth
settings. Do not delete daemon configuration, bonds, or audio rules directly.

Deleting this plugin directory cannot perform daemon cleanup and may leave a
service, pairing, configuration, or WirePlumber rule behind.

## Privacy

The plugin retains operational metadata only: states, addresses, timestamps,
and stable reason/error codes. It does not log, persist, display, or inspect
notification titles, bodies, app identifiers, or payloads.
