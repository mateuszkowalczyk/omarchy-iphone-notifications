# iPhone notifications for Omarchy

Forward iPhone notifications privately to Omarchy over a local Bluetooth
connection. No extra apps are needed on your iPhone.

## Quick start

```sh
omarchy plugin add https://github.com/mateuszkowalczyk/omarchy-iphone-notifications --enable
```

Open **iPhone notifications** from its bar icon and choose **Start setup**.
The widget walks you through the rest on your computer and iPhone.

Forwarding is local and read-only. The widget does not keep notification content
and has no analytics or telemetry.

## Using and reconnecting

After setup, forwarding starts at login. Use the panel's switch to pause or
resume it.
Disabling the widget does not stop forwarding, so use the switch first if you
want it stopped.

If the panel stays waiting for your iPhone, turn Bluetooth off and back on in
iPhone **Settings → Bluetooth**, then give it time to reconnect. Do not
routinely forget or re-pair the phone for a temporary disconnect.

## Notification previews

On your iPhone, use **Settings → Notifications → Show Previews → When Unlocked**
or **Always**. On the tested iPhone, **Never** prevented desktop delivery.

## Background service

Setup helps you install
[ancs-bridge](https://github.com/mateuszkowalczyk/ancs-bridge), the background
service that forwards notifications. Visit
[ancs-bridge](https://github.com/mateuszkowalczyk/ancs-bridge) to learn more.

## Removing the integration

Before removing the widget, choose **Remove integration** beside the phone name:

- **Remove device** cleans up forwarding and the computer's pairing, but keeps
  the background service installed.
- **Remove device & service** also offers instructions to uninstall that
  service. You review and run the uninstall command yourself.

Then forget **omarchy** in iPhone **Settings → Bluetooth** and remove the
widget:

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
