# iPhone notifications for Omarchy

This source-only Omarchy plugin guides setup and shows the state of
[`ancs-bridge`](https://github.com/mateuszkowalczyk/ancs-bridge), which forwards
iPhone notifications to your desktop. The daemon is a separate required
dependency; the plugin does not handle notification content.

## Install and set up

This repository is not yet a public Omarchy plugin release. Use the plugin
repository URL and access supplied by its maintainer. [Omarchy plugins](https://omarchy.org/manual/shell-plugins/)
run unsandboxed inside the shell, so review code before enabling it.

Use `omarchy plugin add REPOSITORY_URL --enable`, replacing `REPOSITORY_URL`
with the plugin URL supplied by its maintainer.

Then open **iPhone notifications** from its bar icon and choose **Start setup**.
The plugin requires exactly `ancs-bridge` **0.2.0** with machine API **1**.
If the daemon is missing or incompatible, use **Copy & open terminal** and run
the copied command to review the [pinned PKGBUILD](https://github.com/mateuszkowalczyk/ancs-bridge/blob/2eb58959d155f14677d49a656f5665a7ac3cebd0/PKGBUILD).
Press **q** to leave the review, then run `makepkg --syncdeps --install` only if
you accept the recipe.
See the [package guide](docs/daemon-package.md) for the full review and install
steps. The plugin does not run the recipe or package
manager. Follow the wizard to pair: open iPhone **Settings → Bluetooth**, select
**omarchy**, check the matching passkey, and allow notifications when asked.

The tested target is Omarchy 4, Quickshell 0.3, BlueZ 5.87, the validated Intel
Bluetooth controller, and a physical iPhone. Other adapters are experimental.
Broader hardware, privacy/security, and release validation remain outstanding.

### iPhone notification previews

Known limitation: on iPhone 15 Pro / iOS 27.0.1 with `ancs-bridge` Arch package
`0.2.0-2`, **Settings → Notifications → Show Previews → Never** delivered
notifications on the phone but not the computer. Restoring **When Unlocked**
restored forwarding; **Always** also worked in a locked-phone test. Use **When
Unlocked** or **Always** for forwarding. The cause is unknown, and these results
do not guarantee every app or device.

### Upgrade an existing installation

Build and install the pinned package in place. If the service was running,
restart it yourself to load the new executable:

```sh
systemctl --user restart ancs-bridge.service
```

Return to the panel. Keep your current iPhone pairing and configuration; the
upgrade does not require re-pairing or configuration migration. Leave a service
that was stopped stopped, unless you want to start it.

## Using and reconnecting

The panel's service toggle starts or stops the daemon process; it does not
change whether the service starts at login. Disabling the Omarchy plugin unloads
its interface and Omarchy plugin service, but **does not stop or disable
`ancs-bridge.service`**.
Stop the daemon with the panel toggle first if you want it stopped.

If the panel stays at “waiting for iPhone,” turn Bluetooth off and back on in
iPhone **Settings → Bluetooth**, then wait for it to reconnect. Do not routinely
forget or re-pair the phone to fix a temporary disconnect.

You and Omarchy control Bluetooth power; the plugin never turns it on for you.
If Bluetooth is off, turn it on in Omarchy to let the iPhone reconnect.

For your user account, setup hides the paired iPhone from Omarchy’s Bluetooth
audio devices and stops any phone from using Omarchy as a Bluetooth speaker or
headset. Playback and microphone support for Bluetooth headsets like AirPods
remain available, though
restarting WirePlumber during setup may briefly interrupt audio. The plugin keeps
operational metadata only—not notification titles, text, apps, or payloads—and
has no analytics or telemetry.

## Remove the integration

Before removing the plugin, use the panel's **Remove integration** action:

- **Remove device** removes the iPhone pairing and integration settings but
  keeps the daemon package.
- **Remove device & service** performs the same cleanup, then offers the
  user-run command `sudo pacman -R ancs-bridge`. Review the command and pacman's
  transaction yourself; the plugin does not run it or verify package removal.

After either choice, forget **omarchy** in iPhone **Settings → Bluetooth**.
Remove the plugin separately with:

```sh
omarchy plugin remove mateuszkowalczyk.iphone-notifications
```

Deleting the plugin directory directly does not uninstall the daemon package or
clean up its service, pairing, configuration, or audio rules. To clean up the
integration, run the daemon's public cleanup command as your user:

```sh
ancs-bridge teardown --forget-device
```

See the daemon's [CLI and cleanup documentation](https://github.com/mateuszkowalczyk/ancs-bridge/blob/e19e2869441646d72f3a4090270e98e4cf368fc6/README.md#integration)
and the [package guide](docs/daemon-package.md) for package removal details.
