# Omarchy iPhone notifications

Source-only Omarchy shell plugin for the installed [`ancs-bridge`](https://github.com/mateuszkowalczyk/ancs-bridge) daemon.

## Compatibility

The initial implementation targets machine API v1 at daemon commit
[`c4544e0`](https://github.com/mateuszkowalczyk/ancs-bridge/tree/c4544e0)
(package version `0.1.0`). The canonical contract is the daemon's
[machine API](https://github.com/mateuszkowalczyk/ancs-bridge/blob/c4544e0/docs/prd/02-machine-api.md);
the daemon [README](https://github.com/mateuszkowalczyk/ancs-bridge/blob/c4544e0/README.md)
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

`ancs-bridge` is installed separately. Setup offers copyable instructions to
review and [build a local pacman package](docs/daemon-package.md) in a
visible terminal, without AUR or a prebuilt repository. The plugin opens only a
terminal; it never runs the recipe or package manager, bundles an executable,
uses an install hook, or acquires privileges. Package removal also opens only
a plain terminal and offers a user-run command, never a package transaction.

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

When the dashboard confirms that the saved iPhone pairing is missing, use
**Set up again**. This explicit recovery action immediately delegates cleanup to:

```text
ancs-bridge teardown --forget-device
```

The daemon removes its configuration, audio policy, WirePlumber integration,
user-service state, and the Linux-side Bluetooth bond. The plugin reports
success only after status is `unconfigured` and the user service is inactive
and disabled. It then returns to the normal setup-required dashboard; it does
not start setup automatically.

Before pairing again, also forget the Linux host from the iPhone in
**Settings → Bluetooth**, because Linux-side cleanup cannot remove the entry
stored by iOS. Do not delete daemon configuration, bonds, or audio rules
directly.

Deleting this plugin directory cannot perform daemon cleanup and may leave a
service, pairing, configuration, or WirePlumber rule behind.

For a configured integration, use the dashboard's small **Remove integration**
icon in the configured-device row before deleting the plugin. Both removal
choices delegate service, configuration, audio-policy, WirePlumber, and
Linux-side pairing cleanup to `ancs-bridge teardown --forget-device`. Also
forget **“omarchy”** in iPhone **Settings → Bluetooth** afterward.

After cleanup is verified as unconfigured, inactive, and disabled, the
`Remove device & service` choice opens a plain terminal and offers copyable
`sudo pacman -R ancs-bridge`. Review and run it yourself, then review pacman's
transaction before confirming. The plugin does not execute sudo or verify
package removal. Package removal remains separate from deleting the Omarchy
plugin itself.

## Privacy

The plugin retains operational metadata only: states, addresses, timestamps,
and stable reason/error codes. It does not log, persist, display, or inspect
notification titles, bodies, app identifiers, or payloads.
