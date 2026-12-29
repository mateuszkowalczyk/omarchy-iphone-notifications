# iPhone notifications for Omarchy

```sh
omarchy plugin add https://github.com/mateuszkowalczyk/omarchy-iphone-notifications --enable
```

Open **iPhone notifications** from its bar icon and choose **Start setup**.
The widget walks you through the rest on your computer and iPhone.

## Setup

This repository is not public yet; installation requires access from its
maintainer. Only install plugins you trust.

Setup helps you install [ancs-bridge](https://github.com/mateuszkowalczyk/ancs-bridge),
the background service that forwards notifications. Review any installation
commands before running them; the widget does not install software automatically.
For manual installation or upgrades, see the [installation guide](docs/daemon-package.md).

## Using and reconnecting

Forwarding starts at login. Use the panel's switch to pause or resume it.
Disabling the widget does not stop forwarding, so use the switch first if you
want it stopped.

If the panel stays waiting for your iPhone, turn Bluetooth off and back on in
iPhone **Settings → Bluetooth**, then give it time to reconnect. Do not routinely
forget or re-pair the phone for a temporary disconnect. Use **Set up again** only
when the panel reports a missing saved pairing.

If Bluetooth is off on your computer, turn it on in Omarchy.

Setup may briefly interrupt audio. It hides the paired iPhone from Bluetooth
audio devices and stops phones from using your computer as a Bluetooth speaker
or headset. Headphone playback and microphones, including AirPods, remain available.

Forwarding is local and read-only. The widget does not keep notification content
and has no analytics or telemetry.

## Notification previews

On your iPhone, use **Settings → Notifications → Show Previews → When Unlocked**
or **Always**. On the tested iPhone, **Never** prevented desktop delivery.
Compatibility with every app or device is not guaranteed; see the
[known limitation](docs/product.md#notification-preview-limitation).

## Removing the integration

Before removing the widget, choose **Remove integration** beside the phone name:

- **Remove device** cleans up forwarding and the computer's pairing, but keeps
  the supporting software installed.
- **Remove device & service** also offers instructions to uninstall that
  software. You review and run the uninstall command yourself.

Then forget **omarchy** in iPhone **Settings → Bluetooth** and remove the widget:

```sh
omarchy plugin remove mateuszkowalczyk.iphone-notifications
```

Deleting the widget alone can leave its background service, pairing and audio
settings behind. If the widget is already gone, clean up the integration with:

```sh
ancs-bridge teardown --forget-device
```

This cleanup does not uninstall the supporting software.

## License

[MIT](LICENSE).
