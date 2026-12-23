# iPhone notifications for Omarchy

```sh
omarchy plugin add https://github.com/mateuszkowalczyk/omarchy-iphone-notifications --enable
```

Open **iPhone notifications** from its bar icon and choose **Start setup**. The
widget guides you through installing the daemon, pairing your iPhone and allowing
notifications.

## Setup and requirements

This repository is private and is not yet a public plugin release; installation
requires access from its maintainer. [Omarchy plugins](https://omarchy.org/manual/shell-plugins/)
run unsandboxed inside the shell, so review the code before enabling it.

The widget requires the separate [`ancs-bridge`](https://github.com/mateuszkowalczyk/ancs-bridge)
daemon, exactly **0.2.0**, machine API **1**. The reviewed Arch package is
**0.2.0-2**. If it is missing or incompatible, choose **Copy & open terminal** in
the wizard and run the copied command to review the pinned PKGBUILD. Press **q**
to exit, then run `makepkg --syncdeps --install` only if you accept the recipe.
The widget does not run the recipe or package manager. See the
[package guide](docs/daemon-package.md) for the exact pins and installation steps.

For pairing, open iPhone **Settings → Bluetooth** and select **omarchy**. Check
that the codes match, tap **Pair** on the iPhone, then confirm in the panel. Tap
**Allow** when the iPhone asks to share notifications. Setup may briefly interrupt
audio; the changes are explained below.

## Everyday use and reconnecting

Setup enables forwarding at login. The panel's service toggle starts or stops
the daemon without changing that login setting. Disabling the widget **does not
stop or disable `ancs-bridge.service`**; stop it with the panel toggle first if
that is what you want.

If the bridge stays waiting for the iPhone, turn Bluetooth off and back on in
iPhone **Settings → Bluetooth**, then give it time to reconnect. Do not
routinely forget or re-pair the phone for a temporary disconnect. If the panel
specifically reports a missing saved pairing, use **Set up again** to clean up
that integration before pairing again.

You and Omarchy control the computer's Bluetooth power. If it is off, turn it on
in Omarchy; the widget never turns it on for you.

## Bluetooth audio and privacy

For your user account, setup hides the configured iPhone from Omarchy's Bluetooth
audio devices and stops phones from using Omarchy as a Bluetooth speaker or
headset. Bluetooth headset playback and microphones, including AirPods, remain
available. Restarting WirePlumber during setup may briefly interrupt audio.

The daemon forwards notifications locally and read-only. This source-only widget
retains operational metadata, not notification titles, text, apps or payloads.
There is no analytics or telemetry.

## Compatibility and notification previews

The initial target is Omarchy 4, Quickshell 0.3, BlueZ 5.87, the tested Intel
controller and a physical iPhone. Other adapters are experimental; full hardware,
privacy/security and release acceptance are not established.

On iPhone 15 Pro / iOS 27.0.1 with daemon package `0.2.0-2`, **Show Previews →
Never** delivered notifications on the phone but not the computer, locked or
unlocked. Restoring **When Unlocked** restored forwarding; **Always** also worked
in a locked-phone test. Use **Settings → Notifications → Show Previews → When
Unlocked** or **Always**. The cause is unknown, and this does not guarantee every
app or device.

## Upgrading the daemon

Build and install the pinned package in place using the package guide. Keep the
existing pairing and configuration; no re-pairing or configuration migration is
needed. If the service was running, restart it yourself after the upgrade:

```sh
systemctl --user restart ancs-bridge.service
```

Leave a previously stopped service stopped unless you want to start it.

## Removing the integration

Before removing the widget, use **Remove integration** beside the phone name:

- **Remove device** cleans up the integration and Linux-side pairing, keeping
  the daemon package.
- **Remove device & service** does the same cleanup, then offers
  `sudo pacman -R ancs-bridge` for you to review and run, with normal pacman
  confirmation. The widget neither runs it nor verifies package removal.

After either option, forget **omarchy** in iPhone **Settings → Bluetooth**.
Remove the widget separately:

```sh
omarchy plugin remove mateuszkowalczyk.iphone-notifications
```

Deleting the plugin directory directly leaves its daemon package and can leave
service, pairing, configuration and audio rules behind. For manual integration
cleanup, run the daemon's public command as your user:

```sh
ancs-bridge teardown --forget-device
```

See the [daemon cleanup reference](https://github.com/mateuszkowalczyk/ancs-bridge/blob/e19e2869441646d72f3a4090270e98e4cf368fc6/README.md#integration)
and [package guide](docs/daemon-package.md) for details.

## License

[MIT](LICENSE).
