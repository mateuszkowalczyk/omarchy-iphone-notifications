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

## Authorized host preflight — 2026-10-29

Coordinator recorded human authorization for the described #8 sequence on
`mk@omarchy` in issue #8. This supersedes the earlier lack of host authorization,
but does not waive exact-candidate, operator, or hardware acceptance requirements.
Preflight against PR #15 candidate
`2622915d3b79e6ff6f0bf72fb56fb2fc8bc1233e` found:

- `pacman -Q ancs-bridge`: package not found. Neither `/usr/bin/ancs-bridge`
  nor `/usr/lib/systemd/user/ancs-bridge.service` is package-owned.
- The user unit is active/enabled and executes `/usr/bin/ancs-bridge daemon`.
  Both the on-disk and running executable have SHA-256
  `daaa4a9187a7f42b6b28da60c9c286db8e96cefae0ed32e65f9311f470648f28`.
  Version reports API 1 / 0.1.0; this alone does not establish source provenance.
- The installed plugin symlink targets
  `/home/mk/Work/omarchy-iphone-notifications`, not the task checkout. That target
  is not a Git checkout and has no root `manifest.json`, `Panel.qml`, or
  `Service.qml`. A symlink is not evidence of a loaded exact-candidate plugin.
- Environment: Omarchy `4.5.0rc2-1`, Quickshell `0.3.2.r7.g2b4501a-1`, BlueZ
  `5.87-2`, WirePlumber `0.5.18-1`; WirePlumber user service is active.
- Fresh Node tests: **49/49 passed**; `qmllint Panel.qml Service.qml` and
  `git diff --check`: passed.

No host state was changed. Both configured-removal modes, booted cleanup
verification, actual manual package transaction, physical keyboard/focus/panel
reopen, and audio/AirPods checks remain **not run**. AirPods/operator readiness
was not independently confirmed. Coordinator must establish the exact plugin
candidate and approved pacman-managed package, resolve replacement/provenance of
the active unmanaged installation, and coordinate operator availability before
continuing. No files were overwritten, teardown invoked, or package transaction
started. Preflight details and the resource request are recorded in
[issue #8](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/8#issuecomment-6498684819).

## Authorized unmanaged-installation preparation — 2026-10-29

Coordinator's [explicit cleanup authorization](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/8#issuecomment-6499322530)
limited this pass to supported teardown as `mk@omarchy`, verification, and a
return to Coordinator. It did not authorize agents to remove installation files
or install the reviewed package/plugin. The human confirmed iPhone and AirPods
availability through Coordinator; playback/microphone restoration is not yet
operator-confirmed.

Before teardown, both exact paths were rechecked as root-owned regular files,
unowned by pacman, with the previously recorded hashes:

- `/usr/bin/ancs-bridge`: mode 0755, SHA-256
  `daaa4a9187a7f42b6b28da60c9c286db8e96cefae0ed32e65f9311f470648f28`.
- `/usr/lib/systemd/user/ancs-bridge.service`: mode 0644, SHA-256
  `0d0f3e22894804c35e4f4c5b1e39552905736a4e430238a7127289fab780ba93`.

The loaded unit had no drop-ins, was active/enabled, and executed the identified
binary with `daemon`. Configuration existed. Two bridge-named audio rules and
four other audio files were present. No configuration, notification content,
device names, or addresses are included in this evidence.

Executed `/usr/bin/ancs-bridge teardown --forget-device` as `mk`, without sudo:
exit **0**, empty stdout/stderr. Immediate verification established:

- `ancs-bridge status`: exit 0; validated with the candidate's
  `Contract.parseStatus`, state `unconfigured`, `stale: false`, no device identity,
  disconnected and unsubscribed. Raw status was not printed or saved.
- Booted user manager: `is-active ancs-bridge.service` = `inactive` (exit 3),
  `is-enabled ancs-bridge.service` = `disabled` (exit 1).
- Configuration and the prior enablement symlink are absent. Both prior
  bridge-named rules are absent; all four other audio files retain their original
  SHA-256 content hashes. No direct configuration/bond/rule/link deletion occurred.
- `is-active wireplumber.service` = `active` (exit 0).
- Both installation files remain present with unchanged hashes. No privileged
  removal, package transaction, plugin configuration change, or installation ran.

The daemon reported successful exact-device bond cleanup; no separate BlueZ
bond inventory comparison was captured, so that is not an independent bond
verification claim. Active WirePlumber and removed rules do not prove AirPods
playback/microphone restoration. Coordinator must obtain that operator check
before proceeding with the human-run removal of exactly the two unmanaged files
and subsequent user-manager reload. On audio failure, stop and investigate rather
than forcing removal. Recheck file identity/ownership immediately before the
human's privileged step, since these observations are point-in-time.

Fresh checks: `node --test tests/*.test.js` **49/49 passed**;
`qmllint Panel.qml Service.qml` and `git diff --check` passed. Implementation
remains candidate `2622915`; this is preparation evidence only, **not** either
plugin removal-mode acceptance, reviewed-package removal acceptance, physical
keyboard/focus acceptance, or independent review PASS. Those checks remain
outstanding until the exact package/plugin candidate is established.

## Reviewed-package and plugin preparation — 2026-10-29

The [latest Coordinator handoff](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/8#issuecomment-6499611437)
records human completion of the approved unmanaged two-file removal, AirPods
working after the requested playback/microphone check, and iPhone-side forgetting.
These are preparation/operator reports, not candidate acceptance. This pass
independently rechecked binary/unit absence, user-unit `LoadState=not-found` /
`ActiveState=inactive`, and active WirePlumber before package preparation.

### Exact public build inputs prepared

Fresh public clone at `/tmp/opencode/issue8-approved-package-build-20261029`,
detached at recipe `9063449e9d0da31df9b5c4860308d8ffcbaebd85`:

- Reviewed PKGBUILD and `.SRCINFO`: package `ancs-bridge 0.1.0-2`, exact source
  `c4544e07060245f939f0a2fc0dbe18de10be2ba4`; no hook or implicit service start.
- `bash -n PKGBUILD` and generated `makepkg --printsrcinfo` comparison passed.
- `makepkg --verifysource` downloaded the pinned archive and passed its checksum:
  `df3361c020b40c9650f2f3b3d24afc7df79b95a5da5963cc1c258dfa47150183`.
- PKGBUILD SHA-256:
  `a4c414f09fbcf4952ce4085833a8659063fa822b2a56ef6b9aae50e524ac9adb`.
- `.SRCINFO` SHA-256:
  `b1bf8822c5274b49c5c5c8b71bea6e4323f2290ac3b653b5558f24310932550b`.
- Installed `base-devel`, git, pkgconf, less, gcc, make and fakeroot are present.
  Mise supplies working cargo/rustc 1.98.1, but `pacman -T cargo pkgconf bluez dbus
  wireplumber` reports **cargo** unsatisfied. Neither Arch rust nor rustup package
  is installed. Do not bypass dependency checking: the human's normal syncdeps
  interaction must resolve the pacman provider and review any proposed changes.
- No build/package artifact was created in this pass; no installation, privilege
  acquisition or package transaction was executed. The earlier disposable artifact
  hash is not a predicted hash for a future local build.

Coordinator's next concrete operator step is to run the following separately in
a visible terminal, stopping on any mismatch/error:

```sh
cd /tmp/opencode/issue8-approved-package-build-20261029
git rev-parse HEAD
less PKGBUILD
```

The revision must equal the recipe pin above. After reviewing the entire recipe
and accepting it, quit less with **q**, then manually run:

```sh
makepkg --syncdeps --install
```

Run as `mk`, not root. Review dependency/provider selection and pacman installation
confirmation; do not use `--nodeps`, `--noconfirm` or overwrite flags. Stop and
report unexpected conflicts or unrelated changes. This is the existing approved
installation interaction, not a request for another blanket authorization.
After operator completion, a fresh Builder context must record the actual artifact
hash/contents and pacman ownership of binary/unit, validate API/status, and confirm
installation did not enable/start production before proceeding with guided setup.

### Candidate plugin installed using supported commands

Loaded the Omarchy customization skill/plugin guide and inspected the installed
`omarchy plugin add` / `enable` implementations. The old plugin path was only a
symlink to a non-plugin parent directory. Preserved that symlink (not its target)
and an exact shell.json snapshot in
`/tmp/opencode/issue8-plugin-preinstall-backup-20261029/`; no parent source files
were edited. An initial cross-filesystem rename failed without moving the link;
the supported add refused the still-existing path without replacing it. A
subsequent cross-filesystem-preserving move saved the symlink successfully.

After an issue comment coordinating reload/widget/Bluetooth-policy effects, ran:

```sh
omarchy plugin add file:///home/mk/Work/omarchy-iphone-notifications/builder-complex --yes
omarchy-shell shell rescanPlugins
omarchy plugin enable mateuszkowalczyk.iphone-notifications
```

The user plugin is now a clean Git clone at
`~/.config/omarchy/plugins/mateuszkowalczyk.iphone-notifications`, exact revision
`ce99fa1973861b0a30802273b5ec103272c25a24`. Its `Panel.qml`, `Service.qml`, `lib/`
and manifest have no difference from implementation candidate `2622915`.
`omarchy plugin validate` passed. The existing bar layout already referenced its
ID, and shell.json remains byte-identical to the backup. Explicit enable returned
success; the discovery list reports enabled, with `active: false` (also reported
for built-in widgets). This does **not** prove panel instantiation, visual health,
or operator acceptance: Coordinator must confirm widget visibility/opening and
physical keyboard/focus behavior. No shell-wide restart or other plugin changes
were performed. Do not use a generic plugin update to move this frozen candidate.

Daemon/package remain absent, production remains not-found/inactive, and
WirePlumber remains active. No pairing/setup/teardown was initiated in this pass.
Candidate configured setup, both removal modes, booted cleanup/audio-policy and
AirPods checks, physical keys/focus/reopen, and visible manual package removal
remain **not run**, pending the human-reviewed package installation and live UI
interaction through Coordinator. Automated checks freshly passed: **49/49** Node
tests, QML lint and whitespace check. No implementation change, independent PASS,
merge permission or release approval is implied.

## Human-built package verification — 2026-10-29

After the human reported completing `makepkg --syncdeps --install`, a fresh
Builder pass verified the resulting package read-only. Task checkout was
`643322ee70eb8c0258a245308118eb3850a90aa2`; the installed plugin remains clean at
`ce99fa1973861b0a30802273b5ec103272c25a24`, with application files identical to
`2622915`. No plugin update, package transaction or lifecycle command was run by
this verification pass.

- Prepared public recipe checkout remains at
  `9063449e9d0da31df9b5c4860308d8ffcbaebd85`, with unchanged tracked inputs and
  the previously recorded PKGBUILD/.SRCINFO hashes. Source archive SHA-256 remains
  `df3361c020b40c9650f2f3b3d24afc7df79b95a5da5963cc1c258dfa47150183`;
  all **78** regular source archive files match the extracted build-tree files.
  Source remains pinned to `c4544e07060245f939f0a2fc0dbe18de10be2ba4`.
- Actual local artifact:
  `/tmp/opencode/issue8-approved-package-build-20261029/ancs-bridge-0.1.0-2-x86_64.pkg.tar.zst`,
  SHA-256 `4dffd0ec6fe1cf33f6646c6ae8d1d1d36ea9b47ff023a6541713021a90001df2`.
  This is a new human-built artifact, not the historical disposable artifact.
  Package contents comprise package metadata, executable, user unit and MIT
  license; no package install script is present. `.PKGINFO` identifies
  `ancs-bridge 0.1.0-2`, x86_64, dependencies bluez/dbus/wireplumber.
- Pacman reports `ancs-bridge 0.1.0-2` and owns both executable and user unit.
  `pacman -Qkk ancs-bridge`: **11 files, 0 altered**. Installed executable,
  user unit and license bytes equal their corresponding artifact entries.
  Installed binary SHA-256:
  `073d96153dfcee775ded11ca24f02576b58511cef8139a471770b0fc0267600e`.
  Arch package `rust 1:1.99.1-1` is now installed. This is local-build provenance
  evidence, not an independent reproducible-build attestation.
- Installed `version` returns API **1**, version **0.1.0**. `status` exits 0 and
  passes candidate `Contract.parseStatus`: `unconfigured`, `stale: false`,
  disconnected/unsubscribed, no device address. Raw status was not printed/saved.
- Booted user manager currently reports loaded unit at the package-owned path,
  no drop-ins, **inactive / disabled**. WirePlumber is **active**. These are
  point-in-time setup-preflight observations, not post-removal acceptance or a
  guarantee about the operator's subsequent wizard state.

Coordinator reports the widget and Start setup panel were visible to the human,
and supplied the full wizard sequence while this pass ran. No resulting screen,
setup completion, READY or candidate AirPods result has yet been reported.
Do not launch competing setup/service commands or require another Start setup
click if the wizard is already active. Coordinator's next step is to collect the
current screen/outcome of that existing flow: proceed only through its displayed
preparation/Continue, iPhone Bluetooth selection, matching passkey (iPhone Pair
first, then desktop confirmation), Allow and explicit permission confirmation.
Stop on errors/mismatch and at READY; do not start removal yet. Obtain AirPods
playback/microphone results during configured operation and physical keyboard/
focus/close-reopen observations before scheduling device-only removal, then a
second guided setup and package-mode removal with the human-run narrow command.

Fresh Node validation: **49/49 passed**; `qmllint Panel.qml Service.qml` and
`git diff --check` passed. Both configured removal modes, their booted cleanup/
bond/audio verification, full physical UI acceptance and actual visible-terminal
manual package removal remain outstanding. Return to Coordinator for operator
results; eventual complete delivery still requires independent Reviewer PASS.

## Bounded post-setup diagnosis — 2026-10-29

After the operator reported pairing completed but Start setup still appeared,
Coordinator authorized read-only diagnosis only. Task evidence head was
`b82eb99`; installed plugin remained clean/frozen at `ce99fa1` (application
`2622915`). `pacman -Qkk ancs-bridge` still reported **11 files, 0 altered**;
the verified package/source baseline above was not changed.

At the diagnostic observation, `ancs-bridge status` exited 0 and passed the
candidate `Contract.parseStatus`: **ready**, stale false, device identity
present, connected, services resolved, ANCS available and subscribed, with
null reason/error codes and a runtime PID present. Only this allowlisted
summary was emitted; raw status and device identity were not printed/saved.
Configuration and the user-service enablement link exist (contents not read).
The booted user manager reports loaded, active/running, enabled, Result=success,
ExecMainStatus=0, package unit path and no drop-ins. Its active-enter timestamp
is 2026-10-29 15:49:50 CET. No user-owned `ancs-bridge setup` process was found
in the point-in-time process inventory. WirePlumber is active.

These facts establish configured backend readiness at observation, not merely
a bond, and do not support a persistent backend-unconfigured or failed-start
diagnosis. They do **not** establish which screen the human currently sees,
the historical desktop permission click, or a confirmed UI refresh defect.
Source inspection shows enable/start is gated by setup completion plus desktop
permission confirmation; that is a code invariant, not captured live in-memory
wizard evidence. No generic runtime inspection endpoint was added, no raw
journal/setup output was collected, and no state-changing command was run.

Coordinator next step: ask whether Start setup is **still** visible, obtain the
exact compact status, and ask whether the operator saw All set and explicitly
confirmed notification permission on desktop. Close/reopen the existing panel
once and report its status/action; opening already invokes the ordinary refresh.
Do not click Start setup again, toggle/restart services, reset, remove, unpair,
or restart the shell to conceal the observation. Request AirPods playback and
microphone results separately. If the stale setup entry persists despite fresh
backend readiness, preserve state and route a bounded UI-coordination diagnosis
or correction authorization rather than assuming pairing failed.

This pass leaves all prior removal, physical interaction and audio acceptance
gates outstanding. Backend READY alone is not candidate UI acceptance or an
independent PASS; no application, daemon, configuration or host lifecycle state
was changed by this diagnostic pass.

## Bounded UI-coordination diagnosis — 2026-10-29

Coordinator subsequently recorded the operator's persistent Start setup/bar
setup-required display after repeated panel reopen and a reported All set screen
(issue comment `6500114397`). This pass was authorized for read-only diagnosis,
not implementation or a live reload. Task/evidence head entering the pass was
`4fe119a`; the clean installed clone remains frozen at `ce99fa1`, application
`2622915`. No source/configuration changes were applied to that installed clone.

Fresh live observations:

- Candidate `Contract.parseStatus` again accepts **ready**, fresh, configured,
  connected, services resolved, ANCS available/subscribed, null reason/error codes.
  User service remains **active/enabled**; WirePlumber remains **active**.
  Only the allowlisted summary was emitted, not raw status or device identity.
- The long-running Omarchy shell is PID 2310, launched 2026-10-28 10:47:49,
  before candidate installation. Installed Omarchy is `4.5.0rc2-1` (installed
  2026-10-28 10:46:05); Quickshell is `0.3.2.r7.g2b4501a-1`. The running
  shell executable's bytes equal the installed Quickshell executable.
- Live plugin discovery reports this plugin enabled; its `active:false` field
  is also false for ordinary built-in widgets and is not service/model proof.
  Live IPC discovery exposes only open/close/show/hide/toggle for the candidate,
  not its service, compact model or wizard properties. No QML debugging option
  was present at shell launch. No inspection endpoint was added or bypassed.
- Shell and agent HOME, XDG_CONFIG_HOME, XDG_RUNTIME_DIR and session-bus
  environment agree. Although PATH differs, shell PATH resolves `ancs-bridge`
  only to the verified package binary (SHA-256
  `073d96153dfcee775ded11ca24f02576b58511cef8139a471770b0fc0267600e`)
  and systemctl only to `/usr/bin/systemctl`. No alternate daemon shim was found
  in that PATH. These are environment checks, not direct live model inspection.
- A bounded final-1000-line Quickshell log scan emitted only candidate
  file/line/error-class counts; no matching candidate diagnostics were found.
  No raw logs were printed or saved by the scan; absence in that bounded tail
  does not prove absence of earlier errors.

Compatibility/code observations:

- Current host `PluginShellApi.qml:30-32` supports `serviceFor`; the normal
  scoped API's `_serviceLookup` delegates to the owning plugin's service
  (`shell.qml:640-642`). Candidate `Panel.qml:42-45` resolves that service and
  derives Dashboard models; `Service.qml:550-714` polls and validates status.
  Null service maps to UNAVAILABLE, not SETUP REQUIRED. The displayed setup
  action alone is insufficient to identify which live property is stale.
- Importantly, disk provenance is **not** proof of the exact in-memory service
  revision. Host `shell.qml:992-1007` reuses existing service instances on rescan;
  `1053-1072` preserves `keepLoaded` services across plugin reload. This plugin
  sets `keepLoaded:true`. A retained pre-install service is therefore a concrete
  possible explanation that must be tested, **not a confirmed root cause**.
  Neither repeated panel reopen nor a filesystem revision check establishes
  that the frozen candidate Service.qml is the object currently being consumed.

Separate safety-limited reproduction (not the actual live panel/model):

- Prepared temporary copies under
  `/tmp/opencode/issue8-ui-diagnosis-pLhBHs`, with command-boundary guards allowing
  only version/status and systemd is-active/is-enabled; setup, teardown,
  service control/enable and Bluetooth power commands instead return fixed
  `/usr/bin/false`. No workflow actions or clipboard/package operations ran.
- A standalone Quickshell model probe consumed the real read-only backend and
  produced runtime state ready, uiState ready, compact READY, active service and
  refreshing false. A separate closed native Panel instance using the installed
  host PluginShellApi resolved that probe service and reported READY with
  setupEntryAvailable false. In that isolated model only, assigning a synthetic
  unconfigured state then restoring ready updated both the panel's compact state
  and setup-entry flag correctly. This does not reproduce the live disagreement
  and does not validate real service registration/history, physical UI or focus.
- Offscreen model probing worked, but native Panel offscreen loading lacked a
  PanelWindow backend. The native closed-panel probe therefore used a separate
  Wayland connection, never opening its panel. Minimal synthetic bar properties
  caused undefined style warnings; a portal registration warning also occurred.
  These limitations preclude presenting the probe as complete shell/UI QA.
  An initial probe used an unavailable quit method and was stopped by the tool
  timeout; subsequent probes used Qt.quit and exited. The live shell was not
  restarted or killed.

**Root cause remains unconfirmed within the current no-change/no-reload gate.**
The basic candidate parser/model/binding chain works in a separate process, but
the actual live service's runtimeState/uiState/status freshness, refresh flags,
and the actual panel's resolved service/compact state are not observable through
its existing read-only IPC. Do not turn the retained-service hypothesis into a
fix, repeat pairing, or infer a new daemon defect from this evidence.

Coordinator next decision: authorize a narrowly scoped metadata-only live-model
diagnostic or controlled plugin-instance recreation experiment, explicitly
accounting for keepLoaded retention and the risk that a reload removes the
original symptom. Capture only service-present, runtimeState/uiState, compact
status/setup-entry flag, availability/compatibility, active/enabled booleans,
refresh completion flags/line count, setup step and fixed error codes; exclude
phone identity, raw status, notification timestamps/content, passkeys and logs.
Any temporary instrumentation/reload requires a new scoped handoff: none was
performed here. If a real model/lookup/refresh defect is established, scope its
minimal correction and regression/live validation separately before implementing.
No persistent public diagnostic API, behavior change or daemon upgrade is
proposed. Continue preserving the configured backend; no setup/teardown or
service/shell restart is needed to unblock a read-only evidence decision.

Fresh validation: **49/49 Node tests passed**; `qmllint Panel.qml Service.qml`
and `git diff --check` passed. Both configured removal-mode acceptance passes,
candidate audio/AirPods checks, physical keyboard/focus/close-reopen acceptance
and real visible-terminal/manual package removal remain outstanding. This
diagnostic result is not independent PASS, merge permission or release approval.

## Authorized plugin-only recreation experiment — 2026-10-29

Coordinator recorded human approval in issue comment `6500373159` for recreation
of only this plugin instance, with a briefly hidden/reopened widget. No full shell
or daemon restart, pairing/teardown, source change or diagnostic endpoint was
authorized. Task evidence head entering this pass was `b79ceb9`; the installed
clone remained clean/frozen at `ce99fa1`, application `2622915`.

The supported host procedure does not require a shell restart:

- `omarchy plugin disable` calls `setPluginEnabled`; `PluginRegistry.qml:494-588`
  removes this third-party plugin's configuration reference and emits
  `pluginsChanged`. Host `shell.qml:1021-1035` destroys/removes disabled services
  regardless of `keepLoaded`. This differs from rescan's retained-service path.
- `omarchy plugin enable` calls `enablePlugin`; re-enabling the reference invokes
  ordinary service creation through `_syncServices`/`ensureService`. Configuration
  changes do not call the broad plugin reload path. No packaged source was edited.
- Inspection found exactly one simple entry `{id: ...}` at right-section index 6,
  with no inline custom settings or duplicate top-level plugin reference. Before
  mutation, preserved `shell.json` at
  `/tmp/opencode/issue8-plugin-recreation-nnp5639h/shell.json.before`.

Executed only these supported plugin lifecycle operations:

```sh
omarchy plugin disable mateuszkowalczyk.iphone-notifications
omarchy plugin enable mateuszkowalczyk.iphone-notifications --section right --index 6
```

Between operations, live discovery reported enabled false and on-disk config
had no target bar/top-level reference. Afterward discovery reported enabled true;
`active:false` remains the host's bar-option field, not a service-state result.
Final `shell.json` is both semantically and byte-for-byte identical to its
pre-experiment snapshot (SHA-256
`d3b0f44939cba6dd1c92fc994c97688821bee4a8fa4457e48f3b47b4d5970255`).
Installed plugin revision and clean Git state remain unchanged. No generic
rescan/update, shell restart, manual configuration rewrite or source edit ran.

Before and after, candidate `Contract.parseStatus` accepted **ready**, stale false,
configured, connected, services resolved, ANCS available/subscribed, null
reason/error codes. Only that allowlisted summary was emitted; raw status/device
identity was not printed or saved. Booted user service remained loaded,
active/running and enabled, MainPID **572102**, active-enter monotonic timestamp
**26026556034**, NRestarts **0**, unchanged across the experiment. WirePlumber
remained active and shell PID **2310** remained present. Before the experiment,
`pacman -Qkk ancs-bridge` again reported **11 files, 0 altered**. No daemon,
pairing, package or audio-policy command was executed by this pass.

**Operator icon/panel observation is the next gate.** No existing IPC exposes the
live model; the disabled/enabled discovery/config observations and inspected host
lifecycle establish the supported recreation procedure, not a captured old/new
QObject identity or rendered result. Coordinator should ask the human to open
the recreated widget once and report its compact status, whether Start setup is
still offered, and the bar icon. Do not click Start setup, toggle/restart services,
repeat pairing, or remove anything while reporting. If the discrepancy disappears,
record that outcome without claiming the retained pre-install model was proven
as root cause. If it persists, preserve state and scope further diagnosis
separately. Obtain configured-candidate AirPods playback/microphone results too.

Fresh validation: **49/49 Node tests passed**; `qmllint Panel.qml Service.qml`
and `git diff --check` passed. Both configured removal modes, exact-device bond/
audio cleanup evidence, candidate AirPods checks, full physical keyboard/focus/
reopen acceptance and actual visible-terminal/manual package removal remain
outstanding. Return to Coordinator / blocked for the operator observation; this
bounded experiment is not independent PASS, merge permission or release approval.

## Configured device-only baseline and keyboard Cancel gate — 2026-10-29

Coordinator comment `6500666143` records the human's explicit observations:
panel **READY**, working AirPods playback and microphone, Tab/Shift+Tab moving
panel focus, and Escape closing it. These are operator-reported configured
checks, not exhaustive keyboard/accessibility/audio acceptance or proof of the
retained-model hypothesis. The same comment authorizes only a read-only baseline
and proposed operator sequence before device-only removal, not implementation or
agent-triggered teardown.

At **2026-10-29 15:21:02 UTC**, the bounded baseline pass found:

- Installed plugin remains clean/frozen `ce99fa1`, application `2622915`; task
  evidence head entering the pass is `9b87c7b`. API/version remains **1 / 0.1.0**,
  with the previously verified `c4544e0` daemon/package baseline unchanged.
- Candidate `Contract.parseStatus` validates **ready**, stale false, configured,
  connected, services resolved, ANCS available/subscribed, null reason/error
  codes. Raw status and notification fields were neither emitted nor saved.
- Read-only BlueZ `GetManagedObjects` inspection matches exactly one device to
  the validated configured address: **Paired, Bonded, Trusted, Connected, and
  ServicesResolved all true**. There are two other observed device objects;
  their identity fingerprints and paired/bonded/trusted flags were captured
  privately for comparison, without retaining their names or raw object data.
  This is a before-removal observation, not evidence that any bond was removed.
- Both expected daemon-owned WirePlumber rules exist, and their bytes match
  `AudioRule::new` in the pinned source: the configured exact-device suppression
  rule and the output-only Bluetooth role rule. Four other regular audio files
  have private content hashes/modes for preservation checks. No rule was changed.
- Configuration and service enablement link exist; configuration contents were
  not read. Booted bridge user unit is loaded, active/running and enabled,
  package-owned, without drop-ins; MainPID **572102**, active-enter monotonic
  **26026556034**, NRestarts **0**. WirePlumber is active/running, MainPID
  **571880**, active-enter monotonic **26023016326**, NRestarts **0**.
- Pacman identifies **ancs-bridge 0.1.0-2**, owns binary/unit and reports
  **11 files, 0 altered**. Binary, unit and license match entries in the actual
  human-built artifact; artifact SHA-256 remains
  `4dffd0ec6fe1cf33f6646c6ae8d1d1d36ea9b47ff023a6541713021a90001df2`.

The minimal private comparison snapshot is
`/tmp/opencode/issue8-device-only-baseline-zOZAsq/baseline.json`, mode **0600**
inside a **0700** directory owned by the current user. It contains the configured
address/object path only for exact-device comparison, sanitized lifecycle state,
audio file hashes/paths, other-device identity fingerprints/bond flags, package
file/artifact hashes and shell-config hash; no notification data, passkeys, raw
status/configuration, or raw BlueZ output. The capture helper is
`/tmp/opencode/issue8-device-only-baseline.cjs`. Do not publish snapshot contents
or address-bearing rule paths. These local temporary files are not repository
artifacts; the next context must verify they still exist and recheck candidate/
baseline freshness before relying on them. They cannot substitute for after-state
checks or operator results.

### Newly identified gate: keyboard activation of Cancel

While inspecting the exact UI sequence, `Panel.qml:116` was found to call
`root.cancelRemoval()` from `activateRemovalAction()` when confirmation selection
is Cancel. **Panel has no `cancelRemoval` method.** Its actual `closeRemoval()`
method calls the service's `cancelRemoval()` during confirmation and resets
panel removal state. The mouse Cancel handler and Escape already use
`closeRemoval()`. Tab/arrow selection followed by Enter/Space takes the broken
activation path instead.

An inert Node/VM extraction of `activateRemovalAction()` from the frozen installed
source, with confirmation state and action index 2, reproduces
`TypeError: root.cancelRemoval is not a function`. No live UI action or teardown
was invoked. This is a confirmed source/method-resolution error, **not** an
operator-observed cancellation failure. The existing actual-panel test in
`tests/removal-controller.test.js` supplies an artificial `cancelRemoval()` stub
on its synthetic root, masking the absent real Panel method; the passing suite
therefore does not disprove this finding.

Proposed narrowly scoped correction for Coordinator to route, **not implemented
in this phase**: route confirmation Cancel activation through the existing
`closeRemoval()` method, and add a regression executing the real panel activation
and close methods with only the real service cancellation boundary stubbed.
Assert confirmation exits without any teardown/package launch and preserves
configured state. Revalidate tests/QML and obtain physical confirmation navigation,
Cancel and focus checks on an explicitly established corrected candidate before
destructive acceptance. Do not silently update the installed frozen candidate,
restart shell/daemon, or repeat pairing to address this UI defect.

### Staged operator sequence for Coordinator

**Pause before removal:** Coordinator must first scope/route the Cancel correction
or explicitly resolve how validation proceeds with the finding. No new operator
result or mutation is requested by this baseline pass. After that gate and fresh
baseline/candidate checks, the intended device-only sequence is:

1. Open the existing READY widget. Focus/hover the small configured-device-row
   icon; check its `Remove integration` label/tooltip. Open confirmation and
   verify **Remove device**, **Remove device & service**, **Cancel** are visible.
2. Without activating either destructive choice, use Tab/Shift+Tab and Left/Right
   to inspect selection, then activate **Cancel** with Enter/Space on the corrected
   candidate. Expect the same configured dashboard, no cleanup or terminal. Check
   Escape separately while in confirmation, and focus restoration on panel close.
   Stop/report any unexpected behavior; do not compensate with setup/reset.
3. Open confirmation again; deliberately choose **Remove device only** (the
   button text is **Remove device**, not **Remove device & service**). This begins
   supported cleanup and may restart WirePlumber; no cancellation is possible
   after confirmation. Do not use standalone CLI teardown, toggle services or
   run a package command alongside it.
4. If progress is visible, close the panel once with Escape and reopen via the
   widget. Expect truthful **Removing integration** / **Checking cleanup** or
   **Integration removed**, not reset/lost progress. If cleanup finishes too
   quickly, report that only completed-state reopen was observed; do not repeat
   setup/removal merely to manufacture an in-flight result.
5. On completion, verify the package-retained, Linux-pairing-removed, iPhone
   **Forget “omarchy”**, and plugin-still-installed guidance. No package terminal
   or copyable package-removal command should appear in device-only mode. Leave
   the completion screen available for observation. On error, record fixed UI
   wording and stop; do not retry/delete anything ad hoc.
6. Report exact screen/outcome, physical navigation/Cancel/focus/reopen results,
   whether any terminal appeared, and AirPods playback/microphone after cleanup
   (audio may briefly interrupt). Forget “omarchy” on the iPhone as guided, but
   **do not start the second setup or remove the package yet**. A fresh Builder
   pass must compare the private baseline against validated unconfigured status,
   inactive/disabled booted service, exact-device bond absence, both owned audio
   rules absent, other bond/audio preservation, active WirePlumber and retained
   intact package. Active WirePlumber alone does not prove audio restoration.

No setup, teardown, package operation, Bluetooth/service/audio mutation, plugin
reload or user configuration edit was performed by this phase. Both configured
removal modes, their cleanup evidence, full physical UI acceptance and actual
visible-terminal/manual package removal remain outstanding. Return to Coordinator
/ blocked for the narrow correction-scoping gate; independent Reviewer PASS and
all acceptance remain required.

Fresh validation after recording this baseline: **49/49 Node tests passed**;
`qmllint Panel.qml Service.qml` and `git diff --check` passed. The separate inert
Cancel reproduction above still demonstrates a gap in those passing tests.

## 2026-10-29 — Scoped keyboard Cancel correction, pending independent assessment

Coordinator authorized the local correction in issue #8 comment
`6500845304`, without authorizing a live candidate update or consuming the
configured baseline. Confirmation Cancel activation now calls the existing
Panel `closeRemoval()` path, as mouse Cancel and Escape already do. No daemon,
pin, cleanup gate, removal mode or product behavior changed.

The regression harness now extracts and attaches both actual Panel methods
(`activateRemovalAction` and `closeRemoval`) instead of supplying artificial
Panel cancellation/close stubs. It uses the actual extracted Service cancellation
controller with inert process/launch objects. Activating confirmation index 2
exits removal, resets selection, preserves the configured status object and
active/enabled service state, and starts no teardown, service control, terminal
or clipboard operation. The existing package-copy test uses the same real-method
harness, so it no longer invents the missing Panel method.

Red/green evidence: before changing Panel, the new targeted test failed with
`TypeError: root.cancelRemoval is not a function` (6 other targeted tests passed).
After the one-line correction, fresh `node --test tests/*.test.js` passed
**50/50**; `qmllint Panel.qml Service.qml`, `git diff --check` and the complete
base-to-head whitespace check passed. This is inert source-method execution and
lint, not live QML instantiation or physical Enter/Space/focus acceptance. No
corrected-candidate live smoke/reload or host lifecycle operation ran in this pass.

The installed frozen candidate remains intentionally untouched at `ce99fa1`
(application `2622915`); this correction exists only on the task branch pending
independent assessment of the **complete PR #15 diff**. The private baseline at
`/tmp/opencode/issue8-device-only-baseline-zOZAsq/baseline.json` still exists;
this pass neither read its contents nor modified it. Recheck its freshness after
Coordinator explicitly establishes the corrected live candidate. No pairing,
teardown, package transaction, shell/daemon restart, plugin reload or user
configuration edit was performed.

Prior operator reports establish only READY, configured AirPods playback and
microphone, Tab/Shift+Tab navigation and Escape closure on the old candidate.
Both configured removal modes, exact-device bond/audio cleanup and preservation,
post-cleanup audio, corrected physical Cancel/focus/reopen checks, and actual
visible-terminal/manual package removal remain outstanding. Reviewer should
assess the correction before Coordinator arranges candidate installation and
baseline refresh; no independent PASS, acceptance waiver, merge or release
approval is claimed.

## Corrected live candidate and refreshed baseline — 2026-10-29

Reviewer comment `6501004261` assessed the complete diff through `f42c576`
without material implementation findings, but did **not** return final PASS.
Coordinator comment `6501028509` then authorized exact corrected-candidate
establishment and plugin-only recreation, with no removal or daemon restart.

The installed clone was clean at `ce99fa1`. The generic Omarchy update command
fetches origin HEAD rather than accepting a revision, so it was not used.
Fetched only exact reviewed object `f42c576570af1602db99c881c178e44a37f897de`
from the existing local origin, verified ancestry, and used this pinned procedure:

1. Preserved shell.json outside the plugin directory at
   `/tmp/opencode/issue8-corrected-candidate-e82g6ats/shell.json.before`.
   Verified exactly one simple plugin entry at right-section index 6, no custom
   inline settings or additional reference requiring an overwrite.
2. Ran `omarchy plugin disable mateuszkowalczyk.iphone-notifications` and
   verified no target reference remained in shell.json. This supported lifecycle
   path removes the service even with `keepLoaded:true`, unlike rescan retention.
3. In the existing installed clone, ran
   `git merge --ff-only f42c576570af1602db99c881c178e44a37f897de` and
   `omarchy plugin validate` successfully. No reset, replacement clone, moving
   branch update, user-change discard or unrelated-plugin update was used.
4. Ran `omarchy plugin enable mateuszkowalczyk.iphone-notifications --section right --index 6`.
   Final shell.json is byte-identical to its backup; discovery reports enabled.
   Installed Git HEAD is exactly `f42c576570af1602db99c881c178e44a37f897de`,
   clean, with application files identical to that assessed revision. Only Panel's
   Cancel call changes application behavior relative to the prior installation.

The original private baseline was preserved unmodified. Fresh captures before
and after installation validate READY and match its selected exact-device,
other-device, audio-file, package-file, service, WirePlumber and shell-config
invariants. Refreshed **post-establishment** comparison snapshot:
`/tmp/opencode/issue8-device-only-baseline-59xQQH/baseline.json`, captured
**2026-10-29 15:35:11 UTC**, mode **0600** inside a **0700** directory.
The original `/tmp/opencode/issue8-device-only-baseline-zOZAsq/baseline.json`
and pre-establishment `/tmp/opencode/issue8-device-only-baseline-Gu8khD/baseline.json`
remain available privately. The existing capture helper was run in-memory with
only its expected plugin revision changed to the exact corrected pin; no
identity-bearing output or helper modification was published.

Post-establishment metadata:

- API **1 / 0.1.0**; validated fresh **ready**, configured, connected,
  services resolved, ANCS available/subscribed, null reason/error codes.
- Exact configured BlueZ device remains paired/bonded/trusted/connected and
  services-resolved; two other device identity fingerprints and bond/trust flags
  unchanged. Both owned rules match the pinned daemon's canonical contents;
  four unrelated audio files retain their hashes/modes. Config and enablement
  link exist without reading config contents. No cleanup has happened.
- Package remains **ancs-bridge 0.1.0-2**, binary/unit package-owned,
  **11 files / 0 altered**. Binary/unit/license hashes unchanged. Human-built
  artifact SHA-256 remains
  `4dffd0ec6fe1cf33f6646c6ae8d1d1d36ea9b47ff023a6541713021a90001df2`;
  daemon source baseline remains `c4544e0`, not upgraded.
- Bridge remains active/running/enabled, no drop-ins, PID **572102**,
  active-enter monotonic **26026556034**, NRestarts **0**. WirePlumber remains
  active/running, PID **571880**, active-enter monotonic **26023016326**,
  NRestarts **0**. All lifecycle values unchanged across plugin recreation.
  Original shell PID **2310** remains present; no shell restart was used.

These observations establish disk provenance and the supported plugin-only
recreation procedure, not a direct QObject-identity snapshot or visual/physical
acceptance. Existing IPC still lacks live model inspection. No new operator
result, root-cause proof or complete acceptance is inferred. No setup, teardown,
service/audio control, pairing, package transaction, diagnostic endpoint or
privileged action was performed. No new source implementation was needed.

### Next operator gate through Coordinator

The staged device-only sequence above is now ready on the corrected candidate;
the earlier correction-scoping pause is superseded. Coordinator should first
have the operator open the widget and confirm **READY**, then test confirmation
navigation and **Cancel** using Enter and Space in separate openings, plus
confirmation Escape and focus restoration. Do not activate either destructive
choice until these safe checks succeed; stop/report any discrepancy without
reset/re-pair/restart workarounds. No cleanup or terminal should occur on Cancel.

Then deliberately choose **Remove device**, not **Remove device & service**.
If progress is visible, close/reopen once to check truthful shared progress;
otherwise report completed-state reopen only. On completion inspect Linux bond,
package-retained, iPhone Forget “omarchy” and separate-plugin guidance; no package
terminal/instruction should appear. Report screens, keyboard/focus/reopen results
and post-cleanup AirPods playback/microphone; follow iPhone-side forgetting, but
do not start second setup or remove the package yet. On error, preserve state
and report fixed wording without ad hoc retries/deletion. A fresh Builder pass
must privately compare the refreshed baseline against exact bond absence, owned
rules removed, other bonds/files preserved, validated unconfigured/inactive/
disabled state, healthy WirePlumber and retained intact package.

Fresh automated checks: **50/50 Node tests**, `qmllint Panel.qml Service.qml`,
`git diff --check` and complete base-to-head whitespace check passed. These are
source checks, not physical Cancel/navigation/focus/reopen acceptance. Return
Coordinator / blocked for those operator results and device-only UI execution.
Both configured-removal modes, post-cleanup audio checks, visible-terminal/manual
package removal and independent final Reviewer PASS remain outstanding. No merge,
release approval or acceptance waiver is implied.

## Partial device-only removal / stale progress diagnosis — 2026-10-30

Coordinator comment `6519134675` records the operator's persistent **Removing
integration / Removing the bridge and its system changes…** screen after several
panel close/reopens, and authorizes a bounded read-only diagnosis only. It does
not report successful Cancel/navigation checks or cleanup completion. This pass
did not initiate/interrupt teardown, recreate/reload the plugin, restart anything,
change pairing/files/configuration, or run a package transaction.

### Observed backend state, not successful removal

At **09:10:14 UTC**, process metadata inspection found **no ancs-bridge process**
(daemon, setup or teardown), no bridge control PID/job, and no pending user-manager
jobs. A second argv-basename/process scan at approximately **09:12 UTC** confirmed
no bridge process or relevant systemctl cleanup process. Shell PID **2310** is
still present. Thus there is no observed teardown still running to wait for or
terminate; an earlier exit/interruption and its exit code were not captured.

Booted user-manager observations:

- Bridge: **loaded, inactive/dead, disabled**, MainPID/ControlPID **0**, Result
  success, NRestarts **0**, no pending job. Its configured stop timeout is **90s**,
  but that is a unit-stop bound, not a plugin teardown/verification deadline.
- WirePlumber: **active/running**, PID **1248268**, Result success, NRestarts **0**,
  no pending job. Metadata-only systemd journal classification places bridge stop
  at **09:06:24.516–.549 UTC** and WirePlumber stop/restart at
  **09:06:24.565–.639 UTC**. These timestamps establish lifecycle changes, not
  the exact teardown start/exit or proof of audio acceptance. More than five
  minutes had elapsed since those changes by the repeated comparison.

Read-only comparisons at **09:10:50** and **09:11:42 UTC** used the preserved
private post-establishment baseline
`/tmp/opencode/issue8-device-only-baseline-59xQQH/baseline.json`
(captured **2026-10-29 15:35:11 UTC**). No snapshot contents, device addresses,
names, address-bearing rule paths or raw status/configuration were published:

- Candidate `Contract.parseStatus` accepts **error**, stale **true**, configured
  **true**, reason **daemon-not-running**, null lastErrorCode; disconnected,
  unresolved, ANCS unavailable/unsubscribed. This is **not unconfigured**.
- Exactly one BlueZ device still matches the baseline's configured identity and
  object path. It remains **Paired/Bonded/Trusted true**, Connected true and
  ServicesResolved false. The Linux-side bond has **not** been removed.
- Both canonical owned audio rules are now absent. All **four unrelated audio
  files** retain their baseline hashes/modes; the directory contains only those
  four entries. Both other-device identity fingerprints and paired/bonded/trusted
  flags remain unchanged.
- Configuration still exists (contents not read); enablement link is absent.
  This is partial cleanup, not verified completion. Pinned daemon
  `src/teardown.rs:78–109` stops/disables, removes audio policy, attempts exact bond
  cleanup, then removes configuration only without failures. The observations
  are consistent with an incomplete/failed/interrupted later phase, but do not
  prove which failure occurred or why the process ended.
- Package **ancs-bridge 0.1.0-2** remains installed, integrity **11 files / 0
  altered**, with binary/unit/license hashes unchanged from baseline. Installed
  plugin remains clean/frozen **f42c576570af1602db99c881c178e44a37f897de**;
  shell.json hash is unchanged. Daemon pin remains **c4544e0**.

### Source findings and observability limits

`Service.qml:398–405,448–486,737–740,836–841` sets **cleaning** before launch,
and enters **verifying/error only through the exit handler**. The five-check
limit applies after successful exit enters verifying; the one-second removal
timer only requests refresh. There is **no cleaning-stage deadline or
process/state reconciliation fallback**. A hung process, failed launch or lost
exit transition is not bounded by the advertised verification attempt limit.
The precise cause of this live event is **not established** by that source gap.

An inert VM extraction of the actual installed begin/confirm/exit/reconcile
methods confirms: simulating absence of the process without delivering its exit
handler, then calling reconciliation **100 times**, leaves cleaning and zero
verification attempts. Explicit nonzero exit delivery instead produces the fixed
teardown-failed error. No real teardown/UI ran. Existing tests explicitly deliver
exit callbacks, so their passing result does not cover lost-exit/cleaning timeout.

Existing live IPC exposes panel lifecycle, not shared removal/process properties.
Therefore the operator's progress is stale relative to observed process/backend
state, but this pass cannot locate it in the actual Service versus Panel object,
prove an exit-signal failure, or recover a historical exit code. A bounded
metadata-only scan of the final 1000 shell log lines and the since-08:45 UTC
shell journal found no target-plugin exception/source location explaining the
event. Unrelated diagnostics were not treated as this plugin's failure. Raw
messages/stderr/notification content were neither emitted nor saved.

`lib/IntegrationRemoval.js:11` uses **Removing the bridge and its system
changes…** for both modes. This is ambiguous in device-only mode, which retains
the package. Proposed clarification for Coordinator scoping: describe removal of
pairing/configuration/audio policy, stopping/disabling the service and retaining
the installed package, without changing either mode's behavior. No copy or other
application implementation was changed in this diagnostic phase.

### Concrete next gate for Coordinator

1. Keep the partial state and frozen candidate; do **not** retry removal/setup,
   toggle/restart services, recreate the plugin or run a package command merely
   to clear the screen. No active teardown was found to terminate. Obtain the
   operator's **current** exact screen and post-interruption AirPods playback/
   microphone results; active WirePlumber alone proves neither audio path.
2. Scope a narrowly allowlisted live-model/process diagnostic if feasible without
   discarding the original instance: service presence, removal active/step/mode/
   fixed error/check count, process running/PID, refresh flags, sanitized status
   and inactive/disabled state. No raw stderr/status, identity, passkeys or
   notification data. If this host requires source reload/recreation to expose
   that information, disclose that it loses the original in-memory evidence;
   obtain explicit scope before doing so rather than claiming a read-only probe.
3. Scope the cleaning-stage lifecycle/deadline gap and mode-accurate progress copy
   for correction, with real QML Process success/failure/start-failure coverage,
   not only manually invoked exit callbacks. Preserve exclusion/no package launch
   during incomplete cleanup; a timeout must not enable a competing retry while
   a process may still run. Do not choose process-kill/recovery semantics silently.
4. Only through a scoped follow-up, arrange supported exact-device cleanup/retry
   and verification of the retained bond/configuration; no direct deletion or
   automatic package transaction. Final cleanup, both removal-mode acceptance,
   physical interaction/focus/reopen, post-cleanup AirPods and visible-terminal/
   manual package removal remain incomplete. Complete result still needs an
   independent Reviewer PASS; no acceptance waiver, merge or release approval.

Fresh validation: **50/50 Node tests passed**; `qmllint Panel.qml Service.qml`,
`git diff --check` and complete intended-base-to-working-tree whitespace check
passed. These source checks do not override the failed live acceptance. The only
repository change is this evidence; the private baseline is preserved unmodified.
Local comparison helper: `/tmp/opencode/issue8-removal-diagnosis.cjs` (read-only,
sanitized output; not a durable repository artifact). Return Coordinator /
blocked as requested by the diagnostic handoff.

## Eventual device-only failure reconciliation — 2026-10-30

Coordinator comment `6519373641` supersedes the earlier current-screen report:
the operator now sees **Removal failed**, **The integration could not be removed.
Nothing has been reported as removed.**, with Retry and Back. The operator also
confirms the corrected Cancel/Enter/Space/navigation/Escape checks passed and
AirPods work after partial cleanup. These are operator-reported results, not a
successful removal or complete focus/accessibility/audio matrix. The authorized
follow-up is read-only diagnosis and a proposed correction/recovery plan only.

### Failure classification and timing limits

In the exact installed `f42c576` source, that error text uniquely maps to
`teardown-failed`. `Service.qml:448–453` sets it when `handleRemovalExit` receives
a **nonzero** exit code through the removal Process's `onExited` handler. Failed
verification instead produces **Cleanup could not be verified. Check the current
integration before trying again.** Therefore the new observation supports an
eventual failed process-exit path, not verification timeout or a permanently
missing exit transition. This classification uses the operator's exact text and
installed source; it is **not a directly captured live property, numeric exit
code, exit status/signal, or daemon stderr**.

An inert VM probe extracted the actual installed exit/reconciliation methods.
Injected exits **1, 2 and -1** each produce that exact text, zero verification
attempts and no package launch. Injected exit **0** with the current incomplete
metadata produces `removal-verification-failed` after five checks, with different
text. Omitting exit delivery still leaves cleaning after 100 reconciliations.
Thus the old absent-signal probe establishes a separate robustness gap, **not
this incident's root cause**. No real process/UI action ran in the probe.

The **09:06:24 UTC** bridge stop/audio restart, first no-process observation at
**09:10:14 UTC**, prolonged-progress report at **09:08:21 UTC**, and eventual-error
report at **09:21:59 UTC** are different kinds of evidence. Operator-comment
timestamps are not exact screen-transition times. No recorded teardown start,
PID/exit timestamp or callback timestamp exists: do not claim a 15-minute
teardown, a particular elapsed timeout, or delayed/missing signal delivery.
The old progress/backend mismatch is historical, not the current failure screen.

### Fresh unchanged partial backend

Read-only comparison at **09:24:15 UTC** against the preserved private refreshed
baseline again validates **error/stale/configured**, reason
**daemon-not-running**, null lastErrorCode, disconnected/unresolved/unsubscribed
status. Exactly one configured BlueZ object still matches the baseline, with
**Paired/Bonded/Trusted/Connected true**, ServicesResolved false. Its parent
adapter is present/powered, not discovering. Current adapter presence does not
prove its historical availability or successful bond cleanup.

No bridge or relevant cleanup-systemctl process was present. Bridge remains
**loaded/inactive/dead/disabled**, MainPID/ControlPID 0, no job. WirePlumber remains
**active/running**, PID **1248268**, active-enter **09:06:24 UTC**, no job or
restart-count change. User-unit Result success describes that unit, **not the
separate teardown command's exit**.

Configuration remains; the enablement link and both owned rules are absent.
Both unrelated device fingerprints/bond flags and all four unrelated audio-file
hashes/modes match baseline. Package **ancs-bridge 0.1.0-2** remains intact,
**11 files / 0 altered**, with binary/unit/license hashes unchanged. Installed
candidate is clean/exact **f42c576570af1602db99c881c178e44a37f897de**; application
files match that revision, shell.json is unchanged and shell PID **2310** remains
present. Private baseline
`/tmp/opencode/issue8-device-only-baseline-59xQQH/baseline.json` remains preserved
(0600 inside 0700); no identity-bearing contents were published or rewritten.

Bounded in-memory fixed-pattern classification of **36** bluetooth.service journal
records and **4** shell-PID journal records between 09:05 and approximately 09:25
UTC found no matched teardown/bond-removal/DBus-no-reply failure or target-plugin
exception. No raw records were emitted/saved. Absence of those patterns does not
recover private Process stderr or rule out a daemon/BlueZ error.

### Why partial cleanup is possible at the pinned daemon revision

Inspected exact daemon **c4544e0**, without changing that checkout or the pin:

- `src/teardown.rs:78–109` loads configuration, attempts stop/disable, removes
  owned audio rules/reloads WirePlumber, then attempts exact-device bond cleanup.
  Service/audio/bond errors accumulate; later attempts are not skipped just
  because an earlier phase failed. Configuration is removed **only if no errors
  accumulated**. There is no global rollback of earlier successful phases.
- `src/audio.rs` rolls back audio files on its own reload failure, not on a
  subsequent bond failure. Removed audio files with a retained bond/configuration
  are therefore compatible with failed bond cleanup; this is not evidence that
  the plugin itself removed files or that all changes were undone.
- `BluezBondCleanup::remove_exact` can fail creating the session, resolving the
  configured adapter, enumerating/resolving the exact device, or awaiting
  `Adapter1.RemoveDevice`. `src/bluetooth/transport.rs:30–58` implements identity
  lookup. There is no overall teardown deadline in this path.
- Locked dependency **bluer 0.17.3** uses a **120-second per-proxy-call timeout**
  (`src/lib.rs:126`, `src/adapter.rs:68,353–356`). Cached crate checksum matches
  the pinned Cargo.lock. Multiple calls and synchronous systemctl operations
  mean this is **not a 120-second overall teardown bound**. A BlueZ timeout is a
  possible explanation, not a recovered error or demonstrated cause here.
- `src/main.rs:64–68,116–124` prints arbitrary anyhow context to stderr and exits
  1 on ordinary teardown error; the plugin collects stderr privately but exposes
  no historical numeric exit or allowlisted phase diagnosis through current IPC.
  Current state cannot distinguish bond failure from other accumulated failures,
  interruption or subsequent state changes. Successful-looking current unit
  metadata alone cannot prove each earlier command succeeded.

### Narrow proposed correction and separately scoped recovery

**Nothing below was implemented or executed.** Coordinator should scope:

1. A plugin-only truthful-copy correction. Suggested device-only progress:
   **Removing your iPhone pairing and integration settings… ancs-bridge will
   remain installed.** Package-mode progress should describe the same cleanup
   before the separate package-removal step, not claim the package is being
   removed already. Suggested failure copy: **Cleanup did not finish. Some
   integration settings may already have been removed. ancs-bridge has not been
   removed by this operation.** Preserve Retry/Back, selected mode, public daemon
   ownership and all existing verification/package gates. This clarifies partial
   effects rather than promising rollback or successful cleanup.
2. A separate bounded process-lifecycle hardening correction: handle launch
   errors explicitly, record only local elapsed time and fixed exit/error
   metadata, and detect overdue cleaning without killing a process or declaring
   success. While a child may still run, preserve busy/exclusion and disallow a
   competing retry/setup/Back that releases the workflow. Only confirmed process
   termination may release it to safe failure/retry; an unknown exit must never
   satisfy the zero-exit-plus-backend success gate. No automatic retry, bond
   removal workaround, raw-stderr retention/display, or persistent diagnostic
   API is proposed. Specify the overdue interval in that handoff; do not treat
   the five verification attempts as a cleaning deadline.
3. Validate with real QML Process **inert** commands for success, nonzero exit,
   failed start and overdue-but-running/late exit, alongside existing source
   method tests. Assert no package terminal before verified cleanup, no concurrent
   mutation, late-signal safety and truthful progress across panel reopen. Obtain
   independent complete-diff assessment before changing the frozen live instance.
   This hardening is not itself a demonstrated fix for a daemon bond failure.
4. For recovery/diagnosis, explicitly scope **one** monitored public
   `/usr/bin/ancs-bridge teardown --forget-device` retry as mk, only after fresh
   no-competing-process and exact package/baseline checks. Keep operator Retry/
   Back untouched until Coordinator schedules that operation; do not run both
   CLI and UI cleanup. Capture start/exit elapsed time, numeric result and only
   fixed in-memory allowlisted phase/error categories from stderr, discarding
   arbitrary text/identities immediately. If still running beyond the observation
   window, preserve busy state and report without kill/restart/another retry.
   This proposed recovery is **not authorized by this diagnostic pass**.
5. After any such recovery require validated unconfigured/inactive/disabled,
   exact bond/configuration/owned-rule absence, other-device/file preservation,
   package integrity and operator AirPods playback/microphone. Stop on failure;
   no direct deletion, forced disconnection, blanket BlueZ reset, package removal
   or pin upgrade. Any identified daemon correction belongs in a separately
   scoped daemon task/review, not a frontend-owned cleanup substitute. A CLI
   recovery does not establish successful plugin device-only acceptance. Resume
   operator UI state and remaining configured-mode/manual-package acceptance
   through Coordinator afterward, repeating failed acceptance on an explicitly
   established candidate as needed, not treating recovery as PASS.

Fresh validation: **50/50 Node tests passed**; `qmllint Panel.qml Service.qml`,
`git diff --check` and complete intended-base whitespace check passed. Only this
evidence file changed; no implementation, installed source/configuration, pairing,
teardown/retry, process termination, plugin/shell/service restart, audio control,
privileged/package operation or baseline modification occurred. Return
**Coordinator / blocked** for correction/recovery scoping. Removal acceptance
remains failed/incomplete, despite the newly recorded keyboard/AirPods results;
both fully verified modes, remaining physical focus/reopen checks, actual manual
package transaction and final independent Reviewer PASS are still required.

## Single monitored public recovery — 2026-10-30

Coordinator comment `6519508470` explicitly authorized **one** supported teardown
as mk after fresh preflight, separately from plugin corrections/acceptance. This
supersedes only the recovery authorization gate above; the proposed copy and
robustness changes were **not** implemented or installed in this pass.

### Preflight and exact execution

At **09:33:02–09:33:49 UTC**, read-only checks reconfirmed:

- User **mk**, installed plugin clean/exact
  **f42c576570af1602db99c881c178e44a37f897de**, no user changes overwritten.
- Private baseline `/tmp/opencode/issue8-device-only-baseline-59xQQH/baseline.json`
  remains preserved (0600 inside its private directory), captured
  **2026-10-29 15:35:11 UTC**. Current sanitized configured identity matches the
  baseline exactly. No identity or raw status/configuration was emitted/saved.
- Retained bond/configuration, absent owned rules/enablement link and unchanged
  unrelated device/audio fingerprints match the previously diagnosed partial
  state. Bridge is loaded/inactive/dead/disabled, MainPID/ControlPID 0, no job;
  no bridge or related systemctl process is present.
- Package **ancs-bridge 0.1.0-2** owns binary/unit; integrity **11 files / 0
  altered**. Binary/unit/license hashes and the actual human-built artifact match
  baseline (artifact SHA-256
  `4dffd0ec6fe1cf33f6646c6ae8d1d1d36ea9b47ff023a6541713021a90001df2`).
  Approved daemon source pin remains **c4544e0**.
- WirePlumber is active/running, PID **1248268**, active-enter monotonic
  **46108383500**, NRestarts 0, no job.

Ran exactly **`/usr/bin/ancs-bridge teardown --forget-device` once as mk**, without
sudo, from **09:33:49.152 UTC** to **09:33:51.020 UTC**. Child PID **1317010**,
numeric exit **0**, elapsed **1.867 seconds**, no terminating signal. Stdout was
discarded; stderr was streamed through fixed in-memory service/audio/bond/BlueZ/
DBus error-pattern classification and discarded, not retained as arbitrary text.
**No allowlisted error category matched**; this is not a claim that stderr was
empty or a recovered per-phase success trace. Only fixed sanitized outcome
metadata was saved. A private exclusive invocation marker prevents accidentally
rerunning the local monitor. No automatic retry, kill or restart was used.

### Independently checked backend outcome

At **09:34:08 UTC**, comparison with the preserved baseline established:

- `Contract.parseStatus` validates **unconfigured**, stale **false**, no configured
  identity, disconnected/unresolved/unsubscribed, null reason/error codes.
- Exact configured BlueZ device count **0** and baseline object path **absent**:
  the previously retained Linux bond is now absent.
- Configuration, enablement link and both owned audio rules are **absent**.
  Both other-device identity fingerprints and paired/bonded/trusted flags are
  unchanged. All **four unrelated audio files** retain their hashes/modes; there
  are exactly four remaining directory entries.
- Bridge remains **loaded/inactive/dead/disabled**, MainPID/ControlPID 0, no job,
  no competing bridge/related systemctl process. Unit Result success is not used
  as a substitute for the separately captured teardown exit.
- WirePlumber remains **active/running**, with the same PID, active-enter
  monotonic and restart count as preflight. This retry needed no observed
  WirePlumber restart; active state alone is **not audio acceptance**.
- Package remains **ancs-bridge 0.1.0-2**, **11 files / 0 altered**, with all three
  baseline package-file hashes unchanged. No package transaction occurred.
- Installed plugin stays clean/frozen **f42c576**; shell.json matches baseline
  and original shell PID **2310** remains present. No plugin/UI/source change,
  recreation or shell/daemon restart was performed. Baseline was not rewritten.

This establishes successful **public CLI recovery/backend cleanup**, not a pass
for the failed plugin device-only operation. It does **not** recover the original
failure cause, historical exit/timing or prove a particular BlueZ timeout. A
successful retry is not evidence that no daemon defect exists.

### Coordinator next gate and remaining scope

Obtain **post-recovery AirPods playback and microphone** results and the current
panel screen, with **no Retry/Back/setup/package action yet**. The previously
reported working AirPods result predates this recovery. The original plugin
error screen may remain because externally run cleanup does not deliver that
Process's success callback; its current screen is not observed by this pass.
Do not infer UI completion from backend cleanup or press Retry to clear it.

Then scope truthful progress/failure copy and bounded process-lifecycle hardening
separately, with inert real-QML Process checks and independent complete-diff
assessment before installing any correction. Arrange safe UI continuation and
repeat failed configured-mode acceptance on an explicitly established candidate;
both fully verified plugin modes, remaining focus/reopen checks, operator audio,
actual visible-terminal/manual package transaction and final independent Reviewer
PASS remain required. No package-removal step is requested by this handoff.
No acceptance waiver, merge or release approval is implied.

Fresh automated validation: **50/50 Node tests passed**;
`qmllint Panel.qml Service.qml`, `git diff --check` and complete intended-base
whitespace check passed. Repository changes are this metadata-only evidence file;
the explicitly authorized public recovery above is the only host mutation.
Return **Coordinator / blocked** for the operator check and next scoped work.

## Narrow copy and removal-process hardening — 2026-10-30

Coordinator comment `6519678016` authorizes this source-only correction, not a
live candidate update or another cleanup. Operator evidence in that comment and
`6519700094` confirms **post-recovery AirPods playback and microphone work**;
Back dismissed the prior failed operation to **SETUP REQUIRED / Start setup**,
toggle off, no configured-device row. These are Coordinator-recorded operator
observations, not a new Builder UI/audio test or successful plugin removal.

### Delivered correction

- Device-only progress describes iPhone pairing/integration-settings cleanup and
  stopping notification forwarding, explicitly retaining installed ancs-bridge.
  Package-mode progress says the package stays installed until verified cleanup
  and the separate manual package step. Failure warns of partial pairing/settings
  effects and says this operation has not removed ancs-bridge; no rollback claim.
- A removal-only one-second monitor handles Quickshell's failed-start path:
  `runningChanged` is deferred until `started`/`exited` handlers settle; no started
  event plus no Process running becomes fixed **teardown-start-failed**, never
  verification or success. The repeating timer also covers absence of a start
  notification. No daemon output is needed for this classification.
- After **30 seconds**, cleaning changes to **Cleanup taking longer**, with fixed
  partial-effects/wait/do-not-start-another-cleanup guidance and mode-specific
  package retention. This is a **progress-notice deadline**, not a claimed daemon
  timeout or a process termination deadline. Cleanup remains busy/exclusive, even
  if Process is absent without a recorded exit and backend metadata looks clean.
  A running or unknown-exit operation cannot expose competing Retry/Back/setup,
  infer success, auto-retry or kill a child. Panel close/reopen still uses the
  same shared cleaning state. There is intentionally no forced terminal deadline
  for a child that may still be running under the approved no-kill policy.
- A late normal zero exit clears overdue copy and enters the original bounded
  backend verification. Nonzero or abnormal exit is fixed failure; duplicate or
  out-of-stage exit callbacks cannot re-enter verification/launch a terminal.
  Retry resets the monitor/operational metadata while preserving package mode.
  Back additionally rejects a still-running child. Existing validated
  unconfigured/inactive/disabled package gates remain unchanged.
- Retained metadata is only local start/elapsed milliseconds, started flag,
  numeric exit code/status and existing fixed codes. Removal's unused stderr
  collector is removed: no stdout/stderr parser or raw output retention. No new
  diagnostic IPC, persistent schema, daemon API or pin change.

### Fresh inert validation and remaining gates

`node --test tests/*.test.js`: **64/64 passed, zero skipped**, including ten real
Quickshell Process cases (both modes × normal success, nonzero, missing executable,
overdue/late success and overdue/late failure). `qmllint Panel.qml Service.qml`,
`git diff --check` and complete intended-base (`b24ba36`) whitespace checks pass.

`tests/removal-process.test.js` extracts the actual removal properties/methods,
Process handlers and monitor into a separate offscreen QML harness, never the full
Service with Bluetooth/polling. Only fixed inert Node/missing-executable argv,
refresh/terminal spies and shortened timing constants replace external effects.
Real started/runningChanged/exited signals drive those methods. Its private
runtime/cache are isolated from the live shell. The test explicitly skips when
Quickshell is unavailable; it **ran here**, not a mocked signal pass. Actual
controller regressions separately cover missing-exit exclusivity with a clean
backend, close/reopen state retention, late/duplicate exits, abnormal exit,
failed-start retry selection and all operation/package gates. Neither kind of
test proves physical focus/visual layout or configured hardware teardown.

No live source installation/update, plugin recreation, pairing/setup/teardown,
package/privileged transaction, shell/service/audio restart, baseline edit or
other host mutation was performed. Installed candidate stays **f42c576**; private
comparison baseline stays preserved. The original daemon failure cause remains
**unknown**; this is robustness/copy hardening, not a demonstrated fix for it.

Route the **complete PR #15 diff**, not only this correction, to independent
Reviewer **before** any live correction installation. Both fully verified plugin
removal modes (repeat the failed device-only acceptance), remaining physical
focus/reopen checks and actual visible-terminal/manual package transaction remain
outstanding. CLI recovery and post-recovery audio do not substitute for these
checks. No final PASS, acceptance waiver, merge or release approval is claimed.

## Assessed process-hardening candidate established — 2026-10-30

Reviewer comment `6519930719` assessed the complete PR through exact
`462f9054f3058bf98b0bffe54513055121024e2d`, with no material implementation
finding but no final PASS. Coordinator comment `6519941643` authorized installing
only this revision with the prior pinned/plugin-only procedure, leaving the
recovered backend untouched. This pass read the complete issue/PR history,
repository instructions and relevant accepted decisions; native dependency #7
is closed/completed. The clean existing task branch was fetched, not merged with
the default branch.

### Establishment and fresh metadata

- Preflight at **09:57–09:58 UTC** found the clean installed clone at **f42c576**,
  one simple plugin entry at **right index 6**, no unknown user edits, and the
  recovered **unconfigured / inactive / disabled** backend with no bridge or
  related systemctl process/job. The configured bond from the historical private
  baseline remains absent, as do config, enablement link and both owned rules.
- Preserved shell.json privately at
  `/tmp/opencode/issue8-reviewed-candidate-oYurJo/shell.json.before` (0600).
  Fetched the exact assessed object from the installed clone's existing local
  origin and verified ancestry. Used supported **disable**, verified no target
  configuration reference, then **git merge --ff-only
  462f9054f3058bf98b0bffe54513055121024e2d**, plugin validation, and supported
  **enable --section right --index 6**. No moving-branch update or broad rescan.
  Host `_syncServices` removes disabled services even with `keepLoaded:true`;
  re-enable creates the service without a shell restart.
- At **09:58:45 UTC**, installed HEAD is exactly **462f905**, clean; shell.json
  is **byte-identical** to the preserved copy. Discovery reports enabled (its
  `active:false` field is not a visual or live-model identity observation).
  Original shell PID **2310** remains present. The installed candidate stays
  frozen at the assessed revision, not subsequent evidence-only branch heads.
- Validated status remains **unconfigured**, stale false, no configured identity,
  disconnected/unresolved/unsubscribed, null reason/error codes. Bridge remains
  loaded/inactive/dead/disabled, MainPID/ControlPID 0, no job, NRestarts 0.
  WirePlumber remains active/running, PID **1248268**, active-enter monotonic
  **46108383500**, NRestarts 0: unchanged across recreation.
- Exact historical configured bond/object remains absent. Both other-device
  fingerprints/bond flags and all **four unrelated audio files' hashes/modes**
  remain unchanged. Four audio directory entries remain; config/link/owned rules
  remain absent. This is a comparison against historical recovery evidence,
  **not a fresh configured baseline** for another removal.
- Package **ancs-bridge 0.1.0-2** remains owned/intact, **11 files / 0 altered**;
  binary/unit/license hashes and human-built artifact match the preserved baseline
  (artifact SHA-256
  `4dffd0ec6fe1cf33f6646c6ae8d1d1d36ea9b47ff023a6541713021a90001df2`).
  Approved daemon source remains **c4544e0**. Historical private baseline
  `/tmp/opencode/issue8-device-only-baseline-59xQQH/baseline.json` was hash-checked
  unchanged, never rewritten or published with identity-bearing contents.

Only the explicitly authorized plugin update/recreation changed desktop state.
No setup, teardown, pairing, direct state deletion, daemon/audio/shell restart,
package/privileged transaction or application implementation change occurred.
Fresh **64/64 Node tests passed, zero skipped**, including all ten real inert QML
Process cases. QML lint and working/complete intended-base whitespace checks pass.
These do not establish physical UI, QObject identity or hardware acceptance.

### Concrete next operator gate through Coordinator

1. Open the recreated widget and report **SETUP REQUIRED / Start setup**, toggle
   off/no configured-device row. Confirm AirPods playback and microphone before
   setup; the prior post-recovery report is recorded, not a new observation.
2. Use **Start setup** once. Checks should proceed to pairing preparation. On the
   iPhone, forget any remaining old **omarchy** entry, then Continue on desktop.
   Open iPhone **Settings → Bluetooth**, choose **omarchy**, compare codes without
   publishing them, tap iPhone **Pair first**, then desktop **Confirm pairing**.
   Tap iPhone **Allow**, then explicitly confirm permission on desktop. Expect
   **All set! / Your iPhone will connect shortly.** Return to dashboard and wait
   for **READY**; do not treat All set as READY. Stop/report any error, mismatch
   or persistent discrepancy; do not retry pairing, reset or restart components.
3. At READY, report current screen plus AirPods playback **and microphone**.
   **Stop before removal.** Route a fresh metadata-only configured baseline pass
   on exact **462f905**, capturing exact bond/canonical owned rules, unrelated
   device/file fingerprints, package and booted service/audio metadata privately.
   Preserve old baselines; do not reuse the recovered unconfigured state as one.
4. Only after that baseline, schedule confirmation Cancel/navigation/focus and
   progress close/reopen checks, then repeat **Remove device** through the plugin.
   Verify cleanup/package retention and audio before second guided setup and
   **Remove device & service**. The actual visible-terminal/user-reviewed manual
   `sudo pacman -R ancs-bridge` transaction remains a later separate operator step,
   never an agent transaction or a pre-cleanup action.

Return **Coordinator / blocked** for operator-led setup and the fresh READY
baseline gate. Original daemon failure remains unexplained; this installation
does not prove its cause fixed. Both fully verified plugin removal modes,
remaining physical focus/visual/reopen checks, actual manual package transaction
and independent final review remain required. No acceptance waiver, merge or
release approval is implied.

## November operator results and concise completion copy — 2026-11-06

This section supersedes earlier **current-state/next-step** statements, not their
historical observations. Primary handoff `6690168940` authorizes only completion
wording, focused tests and this evidence update. The installed plugin remains
frozen at **462f9054f3058bf98b0bffe54513055121024e2d**; the correction is not
installed or physically observed. No process, verification, command, privilege or
package-manager policy changes are part of this correction.

### Current evidence and limits

- Historical temporary configured snapshots, helper, candidate backup and original
  human-built artifact were unavailable at their documented locations. They were
  not reconstructed or claimed preserved. Replacement evidence `6687945776`
  corroborated clean exact **462f905**, package **0.1.0-2**, source **c4544e0**,
  fresh Contract-validated READY, configured bond and canonical owned audio rules.
  Installed binary SHA-256 still matched the durable human-build hash
  `073d96153dfcee775ded11ca24f02576b58511cef8139a471770b0fc0267600e`;
  unit/license matched pinned source and pacman mtree. This is prior-build
  corroboration, not a new reproducible-build or signed-source attestation.
- Operator `6688061572` confirms non-destructive confirmation navigation,
  Enter/Space Cancel, Escape/focus and return to READY on that installed candidate.
  Device-only completion/no terminal is reported in `6689266391`. Read-only
  comparison and follow-up `6689395869` establish fresh unconfigured/inactive/
  disabled, exact bond/config/link/both owned rules absent, retained intact package,
  preserved two unrelated devices and healthy WirePlumber.
- Device-only **unrelated-audio preservation is confounded**, not passed: between
  baseline and comparison the operator independently reset Bluetooth audio to
  Omarchy defaults (`6689387885`). The changed file exactly matched the installed
  default; its added dated backup matched original baseline bytes; the other three
  files were unchanged. This is consistent with the reported reset, not proof of
  daemon-caused alteration or strict preservation. Operator `6689411274` confirms
  playback **and microphone** after removal/reset; it does not isolate removal
  effects. Physical in-progress close/reopen remains unverified.
- Operator `6689545820` reports second wizard READY and working AirPods in response
  to playback/microphone checks. A **separate second configured baseline**
  (`6689584787`) derives the current identity anew and validates READY/bond/rules,
  active/enabled bridge and healthy WirePlumber. It fingerprints both unrelated
  devices and **five** audio files, including the reset file and backup. Baseline
  SHA-256: `bd720ad3aed35cef5ffec8948bcbad49ebb3b3fb6cbdf880d0a561d8f3d148ea`.
- The operator ran the displayed package command **before** the requested
  independent pre-command cleanup comparison (`6690093141`). That gate was
  **skipped**, not retrospectively performed. Operator `6690122089` explicitly
  confirms successful manual command completion and continued AirPods playback/
  microphone operation. Those results are supplied, not pending clarification.
- Post-command read-only evidence `6690158148`, **16:42:21 UTC**, corroborates
  package/database/binary/unit/license absence, exact bond/config/link/owned-rule
  absence, both unrelated device bond fingerprints preserved and all **five**
  unrelated audio-file fingerprints/inventory unchanged from the second baseline.
  Bridge is **not-found/inactive/dead**, PID/control PID 0, no fragment/job;
  UnitFileState is empty because the unit is absent, not an installed disabled
  unit. WirePlumber is active/running, Result success, NRestarts 0; PID changed
  **286748 → 319954**, compatible with cleanup restart, not proof of exact cause
  or count. No absent daemon CLI was invoked or treated as success. Current
  Contract-validated unconfigured status and independent pre-package ordering
  cannot be recovered after binary removal. BlueZ/dbus/WirePlumber remain installed,
  but no full host package-set diff or actual transaction argv/output was captured.
- Exact automatic/plain-terminal/transaction-confirmation observations and physical
  progress close/reopen remain unverified by the general “all fine” report.
  Shell-configuration fingerprint changed since the second baseline; cause remains
  uninvestigated/unattributed, with no raw configuration inspected or preservation
  claim. The original October daemon teardown failure cause remains **unknown**.

All available NEW baselines, provenance and follow-up reports were hash-checked
unchanged during the comparisons, private **0600** inside **0700** directories.
Post-command report SHA-256:
`00b9151135b46c978e7f11ccdf8431626e047ebbff90ab6aab6072dee991f64f`.
Private locations are in primary handoffs; no device identity, address-bearing
path, raw status/config/stderr, notification content or secrets are published here.
The historical missing-evidence gap remains distinct from preservation of these
NEW snapshots. Neither operator reports nor final-state checks waive missing
independent ordering, first-mode preservation or physical interaction evidence.

### Narrow user-requested text correction

Package-mode title remains **Integration removed**. Its normal body is now:

> Linux-side pairing and integration settings were removed. Run the command below
> to remove ancs-bridge. Package removal is not verified here. Forget “omarchy” in
> iPhone Settings → Bluetooth. The Omarchy plugin remains installed; remove it
> separately.

On terminal-launch failure, insert **The terminal could not be opened.** after the
first sentence. Redundant review/open-terminal prose is removed, not the manual
transaction or ordinary pacman confirmation. The separately rendered/copied
`sudo pacman -R ancs-bridge`, plain-terminal launch, verified-cleanup gate,
uncertainty about package results and device-only copy are unchanged. The plugin
still neither executes the transaction nor claims package removal succeeded.

Focused regressions assert exact normal/failure text, missing redundant prose,
retained uncertainty/iPhone/separate-plugin guidance, unchanged device-only text
and fixed command/terminal argv. Existing controller copy assertions track the
new wording without changing controller behavior. Before implementation the new
copy tests failed against the old prose; validation after correction is recorded
in the Builder handoff. Fresh `node --test tests/*.test.js`: **65/65 passed, zero
skipped**, including all ten real inert Quickshell Process cases, never the live
Service/Bluetooth model or real daemon. `qmllint Panel.qml Service.qml`,
`git diff --check` and complete intended-base (`b24ba36`) whitespace checks pass.
Installed clone read-only recheck remains clean/exact **462f905**; no new copy
rendering or hardware retest is claimed.

No installed-source update, host configuration edit, setup/teardown/retry,
restart, package transaction or private-baseline modification was performed by
this correction. Primary must route the **complete intended-base-to-new-head
PR #15 diff** to a fresh independent Reviewer, including the evidence gaps above,
before any acceptance decision. No task PASS, waiver, merge or release approval
is inferred; this copy edit is not a demonstrated fix for the original failure.
