# Package-removal verification — corrected 2026-10-17

Issue #8 adapts the existing removal flow, not a second uninstall path.
This is implementation evidence, not independent review or release approval.

## Correction to earlier evidence

The 2026-10-16 implementation incorrectly said no command change was necessary
because package identity matched. The shipped `omarchy pkg drop` wrapper actually
ran `sudo pacman -Rns --noconfirm`: recursive cleanup and skipped confirmation
violate the narrow removal boundary. The earlier namespace-only
`pacman -R --noconfirm` check did **not** validate that wrapper. Its removability
result must not be used as evidence for the delivered interaction.

The human-approved [manual-removal decision](../decisions/20261017-PDR-manual-package-removal.md)
replaces that path. The plugin now launches exactly `omarchy launch terminal`,
without a package command. After verified package-mode cleanup, completion
displays `sudo pacman -R ancs-bridge` and offers **Copy command** and **Done**.
The user reviews and runs the copied instruction, then reviews pacman's normal
transaction confirmation. The plugin never executes sudo or the transaction.

## Package identity and lifecycle boundary

Public recipe `9063449e9d0da31df9b5c4860308d8ffcbaebd85` produces pacman
package **ancs-bridge 0.1.0-2**, daemon source
`c4544e07060245f939f0a2fc0dbe18de10be2ba4`, API v1.
See [installation evidence](local-package.md).

Both confirmed modes use `ancs-bridge teardown --forget-device`. Only package
mode launches a plain terminal, once, after validated unconfigured status and
inactive/disabled user-unit state. Neither command display nor clipboard action
is available before that verified completion or in device-only mode. Completion
retains iPhone-side forgetting and separate plugin-removal guidance.
Synchronous terminal-launch exceptions preserve verified cleanup; asynchronous
terminal/package outcomes are unobservable and are never presented as success.
The displayed command remains available if clipboard/terminal launch fails.

## Fresh automated and QML checks

- `node --test tests/*.test.js`: **49/49 passed**. Actual Service.qml methods
  run with inert process/timer/terminal spies: both modes, exactly-once plain
  launch after verification, teardown failure, malformed/failed/incompatible
  verification, active/enabled/unknown unit state, bounded timeout, retry mode,
  exclusion, cancellation and terminal exceptions. Actual Panel action tests
  check gated clipboard argv, package-mode Copy/Done and device-only Done.
- `qmllint Panel.qml Service.qml` and `git diff --check`: passed.
- Real Panel/native Omarchy components smoke-loaded with an inert service:
  confirmation navigation/package selection, busy close/state preservation,
  Retry, package-mode Copy/Done action count and navigation to Done passed.
  No real clipboard action was invoked. This is programmatic action routing,
  **not physical-key, focus, visual or operator-terminal acceptance**.

## Fresh isolated transaction check

A private user namespace with subordinate UID/GID mapping and Bubblewrap
PID/network/IPC/UTS isolation used a temporary overlay over issue #7's Arch root.
No host filesystem, package, Bluetooth, pairing, systemd or audio state changed.
No host D-Bus, runtime or device sockets were exposed. Previous artifacts stayed
unchanged. Sudoers mode was tightened to 0400 only in the disposable overlay;
the instruction used the real installed sudo/pacman, not wrapper spies.

1. Reinstalled the exact public-build package via namespace-root
   `pacman -U --noconfirm` (installation fixture preparation, **not removal**).
   Artifact SHA-256:
   `65ecd919620b3fefe2bea3ac822f03c36fdc19e24ba6a6032cd68076275c5624`.
   Pacman ownership confirmed binary/user unit; version was API 1 / 0.1.0.
2. Public `ancs-bridge teardown --forget-device` returned zero in the already
   unconfigured root. Status remained unconfigured, global unit enablement was
   disabled. No configured phone/audio policy existed. There is no user bus or
   booted user manager; `systemctl --user is-active` failed to connect.
   **This is not configured teardown or inactive-user-service verification.**
3. Marked real runtime dependency `bluez` as dependency-installed in this
   disposable database. Saved the entire installed-package name set.
4. Generated the instruction file directly from
   `require('./lib/Commands.js').REMOVE_INSTRUCTIONS`, then ran it with real sudo
   inside the namespace. With stdin `n\n`, pacman showed exactly one package
   and `Do you want to remove these packages? [Y/n]`; exit was 1 and the full
   installed-package set remained identical, including ancs-bridge.
5. Ran the **same exact instruction** with stdin `y\n`. Pacman again displayed
   the ordinary confirmation for one package, then removed ancs-bridge. Full
   before/after comparison proved ancs-bridge was the only removed package and
   no packages were added. Binary and user unit became absent. `pacman -Qd bluez`
   still returned `bluez 5.87-2`, proving dependency-installed runtime retention.

The scripted stdin responses demonstrate normal transaction confirmation and
decline/accept semantics without `--noconfirm` or recursive removal. Namespace
root sudo required no password; this is **not** a physical interactive privilege
prompt or a real visible-terminal session. Systemd hooks skipped the unbooted
root; audio policy remained absent and WirePlumber was not running, so there is
no audio restoration/health claim.

## Outstanding operator/hardware acceptance

An authorized disposable Omarchy session with a physical iPhone is still needed
for install → guided setup → each teardown mode → actual visible-terminal
package removal. Verify inactive **and** disabled user service, Linux bond/config/
audio cleanup, healthy WirePlumber/unaffected AirPods, iPhone-side forgetting,
real Tab/Shift+Tab/arrow/Enter/Space/Escape and focus restoration, and panel
close/reopen. No device or booted disposable desktop was available; host mutation
was explicitly not authorized. Do not substitute fixtures or unconfigured
teardown for those checks. Issue #13 still owns the pre-release daemon update.
