# Product & Design

## Users and goals

Omarchy users with one physical iPhone should be able to install, pair, observe,
recover, stop/start, and remove read-only iPhone notification forwarding through
a compact, non-technical desktop experience.

The source-only plugin owns the Omarchy UI and observes Bluetooth state.
Bluetooth power stays under the user's and Omarchy's control.
The installed [`ancs-bridge`](https://github.com/mateuszkowalczyk/ancs-bridge)
daemon owns ANCS and delivers notifications through the standard Linux
notification system. The plugin never handles notification content.

Current behavior covers the operational dashboard, explicit first-run wizard,
missing-pairing reset, and confirmed integration removal. The owner accepted a
[stable release with documented validation limits](decisions/20261229-PDR-stable-release-scope.md),
not a claim that the complete hardware/privacy matrix passed. Marketplace
approval and the final exact-candidate checks remain separate publication gates.

## Scope and compatibility

- One configured iPhone; read-only notification forwarding.
- An Omarchy bar widget, anchored panel, and shared service.
- QML/JavaScript source only, under the [MIT license](../LICENSE); no bundled daemon,
  executable, native library, binary archive, or install hook.
- Initial compatibility target: Omarchy 4, Quickshell 0.3, BlueZ 5.87, the tested
  Intel Bluetooth controller, and a physical iPhone. Other adapters remain
  experimental until they pass the same complete hardware matrix.
- Requires exactly `ancs-bridge` 0.2.0 and machine API 1. The reviewed local
  package is `0.2.0-2`; see the [package guide](daemon-package.md) for
  immutable recipe and source revisions. Do not follow a moving branch.
- No notification actions, replies, history, filters, multiple phones, media
  control, Apple Media Service, MAP/SMS, or non-Omarchy frontends.

## Notification preview limitation

For the owner-approved stable release, **Show Previews → Never** is a documented
known limitation, not a passing delivery test. On iPhone 15 Pro / iOS 27.0.1 with
`ancs-bridge` Arch package `0.2.0-2`, notifications arrived on the phone but not
the computer with Never, both locked and unlocked. Restoring **When Unlocked**
restored forwarding; **Always** also delivered in a locked-phone test.
Recommend **When Unlocked** or **Always**, without guaranteeing every app/device
or attributing the cause to iOS or the daemon. See the
[accepted scope decision](decisions/20261218-PDR-notification-preview-limitation.md).
This does not turn the failed observation into a pass or broaden tested support.
The [stable-release decision](decisions/20261229-PDR-stable-release-scope.md)
records the owner's acceptance of the documented evidence limits.

## Operational dashboard

The bar icon uses the active theme's foreground and Nerd Font cellphone glyphs:

| Condition | Icon | Compact status |
| --- | --- | --- |
| Ready | `cellphone` | `READY` |
| Waiting or starting | `cellphone_off` | `WAITING` |
| Unconfigured | `cellphone_cog` | `SETUP REQUIRED` |
| Stopped service | `cellphone_off` | `STOPPED` |
| Unknown service state | `cellphone_information` | `SERVICE UNKNOWN` |
| Bluetooth off, error, stale status, missing/incompatible daemon | `cellphone_information` | Attention or a specific install/upgrade/authorization requirement |

Clicking toggles/summons the anchored panel through Omarchy. The bar has no
tooltip and uses the native accent underline while the panel is open. No state
change automatically opens the panel or starts setup.

The compact panel contains the current icon, `iPhone Notifications` title, short
status, and service toggle. Hovering the tightly sized status text shows fixed,
user-oriented guidance near that target, without an `iPhone notifications`
prefix. Raw JSON, stderr, daemon codes, command lines, logs, timestamps, and
verbose connection/subscription fields are not dashboard content.

When ready, the separated metadata row shows `Connected Device` and the
right-aligned phone name. A safely removable configured phone can also appear
while not ready as `Configured Device`, keeping the secondary removal control
available. Otherwise the row and its separator are hidden.

The service toggle starts/stops only the current `ancs-bridge.service` user
process; it does not change whether the unit is enabled. A stopped integration
retains its package, pairing, configuration, and audio policy, and remains
recognizable after shell reload. The toggle is unavailable for a
missing/incompatible daemon, missing or invalid daemon status, an unknown
service state, or a conflicting operation. Before changing the service, the
widget rechecks compatibility, daemon status, and whether the unit is active.
A successful command followed by an unavailable probe leaves the state unknown
until it can be checked; it is not reported as a command failure. Starting
remains waiting until the service is active and daemon status is fresh.

For `advertising` and `waiting-for-phone`, waiting guidance is exactly two lines:

```text
The bridge is advertising and waiting for the iPhone.
If it stays this way for a while, restart Bluetooth on your iPhone.
```

This copy does not apply to other waiting, authorization, or error conditions.

## First-run setup

Setup is an explicit action from the existing dashboard (including install or
upgrade required states), not a separate window or automatic onboarding popup.
The wizard replaces dashboard content with one short step at a time.

1. **Setup checks:** check exact daemon version/API, configuration, and system
   readiness. If the daemon is missing or incompatible, run the copied command
   to review the pinned `ancs-bridge` PKGBUILD. Press **q** to exit the review,
   then run `makepkg --syncdeps --install` only if you accept the recipe.
   The plugin never controls the package manager. If upgrading a configured
   integration, keep the existing pairing and configuration. If the service was
   running, the wizard keeps the manual restart reminder visible after checking
   the upgrade, until you choose Done and return to the dashboard. Only an
   unconfigured compatible daemon with successful checks proceeds to pairing
   preparation. After the user chooses Continue, a new refresh verifies
   compatibility and configuration.
2. **Prepare for pairing:** if this iPhone was paired before, instruct the user
   to remove the old pairing on Omarchy and iPhone, and wait for Continue.
   Existing pairing reuse is safe only when daemon diagnostics prove ANCS
   readiness; routine reconnection is not a fresh-pairing flow.
3. **Pairing:** stop the production user service, then recheck compatibility
   before launching standard daemon setup without `--repair`. Tell the user to
   open iPhone **Settings → Bluetooth** and choose **“omarchy”**. Setup owns the
   temporary pairing state and cleanup.
4. **Confirmation:** show the large passkey when requested. Tell the user to tap
   **Pair** on the iPhone first, then **Confirm pairing** in the panel. Offer
   Reject and Cancel; after confirmation proceed directly to notification
   permission, without an extra waiting screen.
   For an existing bond, ask the user to confirm reuse without an iPhone
   passkey prompt.
5. **Allow notifications:** tell the user to tap **Allow** on the iPhone and
   wait for explicit confirmation in the panel. The wizard keeps that confirmation
   if compatibility is lost. Service startup requires confirmed permission,
   a successful setup exit, and a new compatibility check.
6. **Complete:** show `All set!` and `Your iPhone will connect shortly.` immediately
   after permission confirmation, with service enable/start happening in the
   background when setup has successfully exited. This is not a claim that ANCS
   is ready; only fresh runtime status makes the dashboard `READY`.
   Done becomes available after the service handoff settles.

Malformed JSONL, unexpected exit, rejection, timeout, and check failures produce
short actionable messages with Retry/Cancel, never raw diagnostics. Cancel waits
for setup process cleanup before another setup or production start. Duplicate or
conflicting operations cannot run concurrently. Delayed service handoff is
reconciled before declaring a startup failure. Retry checks daemon compatibility
and retries service startup without repeating successful pairing.

## Reconnection and Bluetooth policy

- The user and Omarchy control Bluetooth power. The plugin observes adapter state
  but never powers Bluetooth on or enforces always-on behavior. When off, guide
  the user to turn it on in Omarchy; resume ordinary status when power returns.
- Routine reconnect is incoming from the iPhone. The daemon advertises,
  observes services/ANCS, subscribes, and returns to ready. Neither component
  routinely calls generic Bluetooth Connect or performs connection spam.
- Disconnect, BlueZ restart, adapter loss, resume, shell restart, range loss, and
  reboot/login must recover without a permanently dead integration. Routine
  reconnect should require no desktop action or repeated iPhone Settings visit.

## Missing-pairing recovery

Offer `Set up again` only for fresh, validated, compatible status with a
configured phone, `state: error`, and `reasonCode: configured-device-not-bonded`.
Never expose this destructive action for ordinary waiting, disconnection,
authorization, backoff, stale status, or missing/incompatible daemon states.

Explain that the saved pairing is missing. The explicit action rechecks
compatibility and whether the same phone still has a missing bond, then runs
daemon teardown with device forgetting. There is no second confirmation.
Cleanup owns service stop/disable, configuration/audio-policy removal,
WirePlumber restoration, and only that phone's Linux-side bond.

Report success only after the daemon is `unconfigured` and its user service is
inactive and disabled. Return to the ordinary setup-required dashboard without
starting or opening setup. The next preparation step reminds the user to forget
the Linux host on the iPhone. Failure, malformed verification, or timeout offers
Retry/Back without claiming success. Progress survives panel close/reopen; once
teardown starts, the panel cannot cancel it.
After partial teardown, Retry may continue cleanup for the same saved phone
even if the stopped daemon can no longer report a live missing-bond state.

## Integration removal

Removal is deliberate and secondary: a small subdued icon in the configured
device row, with tooltip and accessible name `Remove integration`. It requires a
configured phone, fresh compatible status, and no conflicting operation.

Opening it shows a short non-technical confirmation:

- **Remove device:** daemon cleanup and Linux-side bond removal, keeping the
  installed daemon package.
- **Remove device & service:** the same cleanup, then visible-terminal package
  removal guidance only after verified cleanup. Open a plain terminal and offer
  copyable `sudo pacman -R ancs-bridge`; the user reviews and runs it manually,
  with normal pacman transaction confirmation.
- **Cancel:** return without changing system state.

After confirmation or Retry, the widget rechecks compatibility and that the
selected phone is still configured before running `ancs-bridge teardown
--forget-device`. A successful teardown is followed by verification of
unconfigured/inactive/disabled state. Retry can recheck that result without
running successful teardown again. The chosen package-removal mode and
progress survive panel close/reopen; cleanup cannot be canceled while running.
After partial teardown, Retry can continue for the same saved phone when the
service is stopped, but cannot act on a different configured phone.

Completion confirms Linux-side pairing removal, tells the user to forget
**“omarchy”** in iPhone **Settings → Bluetooth**, and explains that the Omarchy
plugin remains installed and must be removed separately. Linux cleanup cannot
delete the iOS-side entry. The optional package terminal is not controlled or
parsed by the plugin, and the plugin does not claim package removal succeeded.
Terminal launch/package failure does not undo verified integration cleanup.

Direct plugin deletion cannot perform teardown and can leave service, package,
configuration, pairing, or audio rules behind. The README must retain manual
cleanup instructions and this warning.

## Audio, privacy, and interaction rules

- Daemon setup always hides the configured iPhone from Omarchy’s Bluetooth audio
  devices and stops phones from using Omarchy as a Bluetooth speaker or headset
  for the logged-in user. Playback and microphone support for headsets like
  AirPods remain available, but a WirePlumber restart may briefly interrupt
  audio. Warn about brief audio interruption before pairing; document the
  Bluetooth audio changes in the
  [technical guide](architecture.md#persistence-bluetooth-and-audio) and submission
  notes, preserving the owner-approved concise README.
  There is no setup-time opt-out, and the plugin never writes the audio rules.
- Retain/render operational metadata only (states, phone identity, timestamps,
  stable reason/error codes). Never display, retain, inspect, or log notification
  titles, bodies, app identifiers, or payloads, including in setup/test screens
  and diagnostics. A delivery check observes only `lastNotificationAt`.
- No analytics or telemetry; no hidden privilege escalation or installers.
- General phone forgetting and integration removal require explicit
  confirmation; narrowly eligible `Set up again` is itself the explicit intent.
- Use Omarchy's native panel primitives, theme, padding, and focus behavior.
  Opening focuses the keyboard catcher and refreshes service state. Tab/Shift+Tab
  and Left/Right move through visible actions; Enter/Space activates; Escape
  closes or cancels only when safe. Closing restores prior focus when available.
  Every state and removal icon must be keyboard-complete and accessibly labeled.

## Release acceptance and outstanding validation

The owner accepted stable classification based on long-term daily use and the
recorded automated/manual checks, not a complete controlled matrix. Missing
privacy/hardware evidence remains documented, not passed; see
[architecture validation](architecture.md#validation-and-release-gates).
The final exact-candidate scan/review and marketplace approval remain required.

The operator [declined repeating pairing solely for a live setup-UI privacy
check](decisions/20261223-PDR-skip-live-setup-privacy-retest.md). That check remains
not performed, with isolated setup privacy coverage retained. It is not a full
privacy PASS; the broader stable-release scope is recorded separately.

Release requires reliable guided pairing to ready; next-notification delivery
after routine reconnect without intervention; correct notification behavior
within the accepted stable-release preview-setting scope;
reversible Bluetooth audio changes with working AirPods; content-free
plugin state/logs/diagnostics; safe API incompatibility and cancellation; and no
dead integration after component restart, suspend, or range loss.

Publish the stable release with explicit known limitations and tested-environment
scope, as accepted in the
[release decision](decisions/20261229-PDR-stable-release-scope.md).
The [disposable rolling Arch validation for 0.2.0-2](validation/local-package-0.2.0-2.md)
is package evidence, not proof of every pairing or existing-bond upgrade case.
Retain the recorded hardware gaps under the accepted stable scope. Submit the
source-only plugin pinned to an exact reviewed commit and declared daemon
version/API. Expand adapter/iOS support only after the same complete matrix passes.

## Related decisions

- [Stable release with documented validation limits](decisions/20261229-PDR-stable-release-scope.md)
- [User-controlled Bluetooth power and MIT licensing](decisions/20261223-PDR-bluetooth-power-and-license.md)
- [Accepted notification preview limitation](decisions/20261218-PDR-notification-preview-limitation.md)
- [Compact dashboard and explicit control](decisions/20260823-PDR-compact-dashboard.md)
- [Guided setup and permission handoff](decisions/20260828-PDR-guided-setup.md)
- [Narrow missing-pairing reset](decisions/20260828-PDR-missing-pairing-reset.md)
- [Secondary confirmed removal](decisions/20260829-PDR-integration-removal.md)
- [User-run narrow package removal](decisions/20261017-PDR-manual-package-removal.md)
- [Two-line waiting guidance](decisions/20260925-PDR-waiting-bluetooth-guidance.md)
- [Build the daemon from a reviewed local PKGBUILD](decisions/20261016-ADR-local-pkgbld-install.md)
