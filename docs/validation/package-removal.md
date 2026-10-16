# Package-removal verification — 2026-10-16

Issue #8 verifies/adapts the existing removal flow, not a second uninstall path.
This is implementation evidence, not independent review or release approval.

## Package identity and boundary

Public recipe `9063449e9d0da31df9b5c4860308d8ffcbaebd85` produces pacman
package **ancs-bridge 0.1.0-2**, daemon source
`c4544e07060245f939f0a2fc0dbe18de10be2ba4`, API v1. The existing fixed argv
`omarchy launch terminal omarchy pkg drop ancs-bridge` names that same package;
no command change is necessary. See [installation evidence](local-package.md).

Both confirmed modes still use `ancs-bridge teardown --forget-device`. Only
package mode launches the terminal, once, after validated unconfigured status
and inactive/disabled user-unit state. Completion copy now explicitly provides
fallback if the terminal did not open/removal failed, and states that package
removal is unverified. A synchronous launch exception preserves verified cleanup
and gives separate package-removal guidance. Asynchronous terminal/package
errors cannot be observed and are not presented as success.

## Automated and QML checks

- `node --test tests/*.test.js`: **48/48 passed**. New tests execute actual
  Service.qml methods with inert process/timer/terminal spies: both modes,
  exactly-once launch only after verification, teardown failure, malformed/
  failed/incompatible verification, active/enabled/unknown unit state, bounded
  timeout, retry-mode preservation, conflicting-operation exclusion, cancellation
  and terminal exceptions.
- Existing assertions retain accessible confirmation, keyboard routing, shared
  close/reopen progress and iPhone/plugin guidance.
- `qmllint Panel.qml Service.qml` and `git diff --check`: passed.
- Quickshell loaded the real Panel with native Omarchy Ui/Commons and an inert
  removal service. Programmatic keyboard-action routing passed forward/backward
  selection, package-mode activation, busy close preserving state, error Retry
  and completion Done. This tests methods used by keys, **not physical key
  events, visual layout or focus restoration**. Host filesystem was read-only
  except disposable fixture/cache; only a Wayland socket was exposed, no D-Bus
  or package/clipboard/daemon action. Expected incomplete-fixture property and
  software-renderer warnings occurred.

## Disposable Arch package check

Bubblewrap private user/PID/network/IPC namespaces used a temporary copy-on-write
overlay over issue #7's Arch bootstrap. Earlier files/artifacts stayed unchanged.
No host package, Bluetooth, pairing, systemd or audio state was mutated.

1. Reinstalled the public-build artifact with namespace-root
   `pacman -U --noconfirm`. SHA-256:
   `65ecd919620b3fefe2bea3ac822f03c36fdc19e24ba6a6032cd68076275c5624`.
2. `pacman -Q` reported `ancs-bridge 0.1.0-2`; ownership checks confirmed
   `/usr/bin/ancs-bridge` and `/usr/lib/systemd/user/ancs-bridge.service`.
   Installed version returned API 1/version 0.1.0; status was unconfigured.
3. Public `ancs-bridge teardown --forget-device` exited zero in this already
   unconfigured environment. Status stayed unconfigured; global unit enablement
   was disabled. No phone configuration or audio-policy file existed.
   `systemctl --user is-active` could not connect: no user bus/manager exists.
   **This does not prove verified cleanup for a configured phone.**
4. Explicit namespace-only `pacman -R --noconfirm ancs-bridge` removed exactly
   one package, without recursive dependency cleanup. Package query then failed
   as expected; binary and user unit were absent. Standard systemd hooks skipped
   the unbooted root. Audio policy remained absent; WirePlumber was not running,
   so no restoration/health claim is made.

The real terminal/Omarchy wrapper and privilege prompt were not run: they would
target the host. Argv tests verify package identity; this disposable check proves
ordinary pacman removability, not a full operator-driven terminal session.

## Outstanding operator/hardware acceptance

An authorized disposable Omarchy session with a physical iPhone is still needed
for install → guided setup → each teardown mode → actual visible-terminal
package removal. Verify inactive **and** disabled user service, Linux bond/config/
audio cleanup, healthy WirePlumber/unaffected AirPods, iPhone-side forgetting,
real Tab/Shift+Tab/arrow/Enter/Space/Escape and focus restoration, and panel
close/reopen. No device or booted disposable desktop was available; host mutation
was explicitly not authorized. Do not substitute fixtures or unconfigured
teardown for those checks. Issue #13 still owns the pre-release daemon update.
