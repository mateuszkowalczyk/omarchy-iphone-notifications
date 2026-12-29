# Architecture

## System boundaries

`omarchy-iphone-notifications` is a source-only Omarchy shell plugin, not an ANCS
implementation. Plugin ID: `mateuszkowalczyk.iphone-notifications`; manifest
version: `1.0.0`; [MIT licensed](../LICENSE).

The plugin owns UI, validated operational state, process coordination, and
read-only Bluetooth observation. Bluetooth power belongs to the user and
Omarchy, not the plugin. The installed daemon owns GATT/ANCS, HID and
ANCS-soliciting advertisements, temporary pairing agent, trust/configuration,
notification delivery, both Bluetooth audio rules, and lifecycle cleanup.
Quickshell Bluetooth is used for adapter/device observation, not GATT/ANCS or
generic `Device1.Connect()`.

Initial integration target: Omarchy 4, Quickshell 0.3, BlueZ 5.87, tested Intel
controller, and a physical iPhone. The dashboard and setup require exactly
`ancs-bridge` 0.2.0 and
[machine API 1](https://github.com/mateuszkowalczyk/ancs-bridge/blob/e19e2869441646d72f3a4090270e98e4cf368fc6/docs/prd/02-machine-api.md).
The [daemon README](https://github.com/mateuszkowalczyk/ancs-bridge/blob/e19e2869441646d72f3a4090270e98e4cf368fc6/README.md)
is the CLI reference. Do not copy the daemon JSON schemas into this repository.
Fixtures are reviewed examples, not a competing contract.

## Major components

| Component | Responsibility |
| --- | --- |
| `manifest.json` | Source-only `bar-widget` and `service` kinds; `keepLoaded: true`; one widget instance |
| `Panel.qml` | Combined bar widget and anchored `KeyboardPanel`, dashboard, setup/reset/removal modes, routing, keyboard/focus/accessibility |
| `Service.qml` | Shared model/controller; read-only adapter observation; daemon/version/status/service refresh; process coordination; lifecycle verification |
| `lib/Contract.js` | API v1 JSON/JSONL validation, safe status projection, top-level state mapping |
| `lib/Commands.js` | Fixed argv and setup-stdin messages |
| `lib/Dashboard.js` | Fixed status/guidance, glyphs, compact and metadata view models |
| `lib/Setup.js` | Plain-language wizard step/error mapping |
| `lib/PairingReset.js` | Strict reset eligibility, cleanup verification, safe copy |
| `lib/IntegrationRemoval.js` | Removal eligibility, cleanup verification, package-mode copy |
| `tests/` | Node tests, metadata-only daemon fixtures, source-boundary assertions |

The current manifest loads `Panel.qml` as `barWidget` and `Service.qml` as
`service`. A September Omarchy compatibility update combined the earlier
separate widget/panel entry points; there is no separate manifest `panel` kind
or `BarWidget.qml` now. The bar/panel resolves the shared service through
`shell.serviceFor(manifest.id)` and tolerates temporary absence during startup.
The panel uses Omarchy's `Panel`/`KeyboardPanel` primitives and shell toggle path.

## State and data flow

1. Service observes `Quickshell.Bluetooth.defaultAdapter` and its power state.
2. Approximately every ten seconds, and on explicit refresh/operation completion,
   check daemon `version`, then `status` plus user-unit active/enabled state.
3. Contract validators reject unsupported versions, malformed required fields,
   unsafe unknown states, invalid addresses, and invalid timestamps before
   downstream state-changing workflows. Unknown additive fields are ignored;
   retained status is an allowlisted metadata projection, never the raw object.
4. Shared service publishes availability/compatibility, adapter/phone state,
   systemd state, ANCS/subscription readiness, timestamps, stable errors, and
   operation progress. UI reads that model and renders fixed user-facing copy.
5. Refreshes arriving during an active refresh coalesce into one immediate
   follow-up, rather than waiting another polling interval.

The daemon publishes `$XDG_RUNTIME_DIR/ancs-bridge/status.json`; the current
plugin reads through `ancs-bridge status`, not a direct file watcher. CLI
reconciliation handles absent/stale daemon status. File watching was an earlier
design goal, not a delivered mechanism; retain polling/freshness safety rather
than claiming an event-driven implementation exists.

Status mapping:

- Valid `unconfigured` → `setup-required`.
- Fresh active `waiting-for-bluez`, `waiting-for-adapter`, `advertising`,
  `waiting-for-phone`, `waiting-for-services`, `subscribing`, `backoff` → `waiting`.
- Fresh active `ready` → `ready`.
  `servicesResolved` is diagnostic metadata, not a separate readiness gate.
- Missing/incompatible daemon, command errors, absent/stale status, inactive or
  unknown service state, or `error` → `attention`, with specific compact
  guidance. Only a definitive inactive probe can produce `STOPPED`; an unknown
  probe disables the toggle. `waiting-for-authorization` gets permission
  guidance rather than a destructive reset.

The shared model may contain richer operational metadata than the compact panel
renders. Detailed daemon codes never become arbitrary user-facing diagnostics.

## Machine-interface safety

- Daemon command stdout is JSON/JSONL without a format flag; stderr is separate
  diagnostic text, never shell source or panel content.
- Require daemon version `0.2.0` and machine API `1`. Validate runtime/setup
  states/events, required field types, reason/error code shape, RFC 3339
  timestamps, Bluetooth addresses, and doctor check completeness. Unknown safe
  codes map to fixed generic guidance.
- Status output is parsed line-by-line into sanitized state and must contain one
  non-empty valid JSON record. Do not retain raw status JSON in QML properties;
  injected unknown notification fields must not survive projection.
- Setup accepts `state`, `confirmation-request`, `complete`, and `error` events.
  The same newline-delimited `{ "v": 1, "command": "confirm" }` is written
  with `Process.write()` and `stdinEnabled: true` for fresh pairing and
  existing-bond confirmation. `reject` and `cancel` use the same shape.

## Process and lifecycle coordination

All launches are argv arrays from the command boundary; no shell interpolation
of daemon output, phone names, addresses, or diagnostics is allowed.

| Action | Fixed command |
| --- | --- |
| Version / diagnostics / status | `ancs-bridge version`, `ancs-bridge doctor`, `ancs-bridge status` |
| Setup | `ancs-bridge setup` (UI never requests `--repair`) |
| Runtime toggle | `systemctl --user start/stop ancs-bridge.service` |
| Setup handoff | `systemctl --user enable --now ancs-bridge.service` |
| Reconciliation | `systemctl --user is-active/is-enabled ancs-bridge.service` |
| Reset / confirmed removal | `ancs-bridge teardown --forget-device` |
| Package build/install | User-invoked, visible-terminal workflow to review the public `ancs-bridge` repository's PKGBUILD and build/install locally with `makepkg` |
| Optional package removal | Open a plain terminal; offer user-run `sudo pacman -R ancs-bridge` only after verified cleanup |

The slash-separated command names above denote separate fixed invocations, not
literal arguments. For installation, the wizard copies a review-only command
and shows a separate build/install command for the user to run. The plugin does
not execute the PKGBUILD, supervise the build, acquire privileges, or parse the
package-manager session. The reviewed public recipe at
`2eb58959d155f14677d49a656f5665a7ac3cebd0` builds pacman package `0.2.0-2`
from exact source `e19e2869441646d72f3a4090270e98e4cf368fc6`, including the
rolling-Arch build fix. The source-only plugin does not contain the daemon binary
and does not depend on AUR or a prebuilt repository.

Setup uses the dashboard's read-only version/status refresh. Missing or
incompatible daemons reach the manual recipe instructions and cannot enter
daemon-mutating workflows. For a configured integration, a compatible
version/status refresh skips pairing. Upgrading preserves the saved bond and
configuration. If the service is running, the wizard keeps the manual restart
instruction available until dismissed. The widget does not claim package-manager
success from terminal launch or manage the restart itself.

Setup, service control, reset, and removal are mutually exclusive. Always stop
the production unit before setup, even when cached active state says inactive:
an enabled unit may be restarting. Setup starts only after the asynchronous
stop succeeds and a new refresh rechecks compatibility and unit inactivity.
Pairing Continue and confirmed service handoff each require a refresh started
after the request. Successful setup plus explicit permission confirmation gates
enable/start. The wizard retains confirmation across compatibility recovery.
The immediate completion screen does not assert ANCS readiness; Done is
available after the handoff settles. Retry checks compatibility again and
repeats only enable/start, not setup. Cancellation
sends the explicit cancel command, stops setup processes, and waits for exit/
cleanup before freeing the workflow for another operation.

Service toggle, integration removal, and missing-bond reset require a read-only
refresh started after the user action. Check compatibility, validated daemon
status, and the relevant unit state or selected phone identity before making
changes. A valid configuration-backed stopped status can authorize a start.
A failed active probe after successful start/stop keeps the outcome unknown
until a definitive probe can reconcile it.

Reset and removal share the public teardown boundary but retain separate UI
state. A zero exit alone is not success: reconcile validated `unconfigured`
status and inactive/disabled user-unit state from a post-exit refresh. Bounded
verification failure or timeout gives fixed Retry/Back guidance. Retry can
recheck an already successful teardown, or continue a partial teardown when
the pinned CLI reports configuration-backed, stale `daemon-not-running`
status for the original address and the unit is inactive. This does not
change initial eligibility or verify cleanup. Teardown progress lives in the shared
service and survives panel close/reopen; running teardown is not cancellable
from the panel. Never delete daemon configuration, bonds, service state, or
WirePlumber/audio rules directly. Linux cleanup cannot remove the iPhone bond.
A refresh child that cannot start produces an invalid status or unknown unit
state. Neither authorizes pairing nor verifies cleanup.

## Persistence, Bluetooth, and audio

- Plugin operation/view state is in memory; there is no notification store or
  plugin-owned persistent device/configuration database. Shell restart rebuilds
  the model from daemon, Bluetooth, and systemd state. Panel persistence means
  close/reopen within the running service, not durable unfinished wizard state.
- The daemon owns configuration, pairing, user-service lifecycle, status file,
  and both WirePlumber rules. Setup disables the configured iPhone’s audio
  endpoint with an exact-address rule. A separate per-user output-only policy
  stops the desktop from advertising itself as a Bluetooth audio destination
  to any phone while retaining headset playback and microphone support. Setup
  may restart WirePlumber; teardown removes both rules. The plugin discloses
  the changes but never writes the rules.
- Bluetooth power and rfkill recovery belong to the user and Omarchy. The plugin
  observes adapter availability/power but issues no power commands or retries.
  Powered-off guidance asks the user to turn Bluetooth on in Omarchy; observation
  and ordinary daemon status continue when power returns.
- Incoming iPhone reconnection belongs to the daemon. It recreates stale
  advertisements/handles after disconnect, BlueZ restart, adapter loss, or
  resume, with its documented backoff/reconciliation. The plugin does not add
  generic Connect loops, proactive reconnect/reset, or in-place bond repair.

## Security and distribution

Source delivery contains QML/JavaScript, manifest, documentation, fixtures, and
static assets only. No bundled executable/native library/binary archive,
plugin-executed `sudo`/`pkexec`, hidden privilege escalation, install hook, analytics, or
telemetry. Manage only the documented daemon and its per-user unit.

Displayed/copyable user-run `sudo pacman -R ancs-bridge` instructions are
explicitly permitted by the 2026-10-17 removal decision. The plugin opens only
a plain terminal and never executes the package transaction or acquires
privileges. Do not use recursive removal flags or `--noconfirm` in that instruction.

Retain operational metadata only. Notification title/body/app/payload must never
enter plugin logs, retained state, files, setup/test UI, or rendered diagnostics.
The ordinary desktop notification belongs to the daemon. Keep the owner-approved
README's dependency, user guidance, recovery and cleanup warnings. Detail
package/service capabilities, Bluetooth power, audio policy and evidence limits
in technical documentation and submission notes rather than restoring removed
implementation details to README. Package/service capabilities require
marketplace review; the plugin must not claim a bundled-binary capability.

## Validation and release gates

Routine automated checks:

```bash
node --test tests/*.test.js
git diff --check
```

Cover source-only manifest/entry-point loading and service resolution, state
mapping/stale fallback, unknown additive fields, malformed/incompatible data,
invalid addresses/states, exact argv/stdin responses, wizard transitions,
rejection/cancel/retry/unexpected exit, service-handoff races, no auto-open or
polling/power loops, reset/removal eligibility and exclusion, verified cleanup,
retry mode preservation, and package launch only after cleanup. Fixture-driven
tests must not mutate real Bluetooth, systemd, WirePlumber, or pairing state.

QML lint and Quickshell smoke loading complement live-shell visual/keyboard QA;
static lint missed real panel-instantiation and icon-hover errors during removal
validation. Check every dashboard/wizard/reset/removal state with active theme,
native padding/underline, focus movement/restoration, keyboard activation,
accessible labels, cancellation, and truthful progress across panel reopen.

Before a fresh-setup hardware test, use only public lifecycle commands:

```text
ancs-bridge teardown --forget-device
ancs-bridge status
systemctl --user is-active ancs-bridge.service
systemctl --user is-enabled ancs-bridge.service
```

Verify `unconfigured`, inactive, and disabled, then forget the Linux host on the
iPhone. No direct deletion of daemon-owned configuration, bonds, or audio rules.
Use a disposable test configuration and compatible installed daemon; run
package removal after teardown-dependent cases.

The full controlled Omarchy 4/Quickshell 0.3/BlueZ 5.87/Intel/physical-iPhone
matrix comprises the cases below. The owner accepted a
[stable release with documented unperformed cells](decisions/20261229-PDR-stable-release-scope.md);
this list is not a claim that every case passed:

- Fresh guided pairing and existing-pair reuse only with proven ANCS readiness.
- In-place upgrade with an existing bond, restarting a running service and
  reconnecting without re-pairing or migrating configuration.
- Confirmed missing-bond reset to verified unconfigured/inactive/disabled state.
- Wrong-device/passkey rejection, cancellation, timeout, and retry.
- Representative notifications locked/unlocked with different preview settings,
  including Added, Modified, and Removed behavior.
- Recovery after daemon, shell, and BlueZ restart, adapter cycle, suspend/lid
  cycle, iPhone Bluetooth off/on, range loss, and reboot/login.
- Twenty disconnect/reconnect cycles without dead session, unbounded growth, or
  unintended duplicates. After ready, the next notification forwards without
  desktop intervention or repeated iPhone Settings visits.
- No content in journal, status, plugin state, setup UI, or diagnostics; search
  using injected canaries, including unknown additive fields.
- Configured iPhone absent as a PipeWire audio device, Omarchy not offered as a
  Bluetooth audio destination to phones, and ANCS stays ready. Check AirPods
  playback and microphone before, during, and after setup and reconnect; a
  WirePlumber restart may briefly interrupt audio.
- Both removal options forgetting the Linux bond, service stopped/disabled,
  both audio rules removed, WirePlumber healthy, correct iPhone-side guidance, and
  separate visible package removal.

The [accepted preview-setting limitation](decisions/20261218-PDR-notification-preview-limitation.md)
records **Show Previews → Never** as a known delivery limitation, not a passing
matrix case. Recommend the tested **When Unlocked** or **Always** settings. The
[stable-release decision](decisions/20261229-PDR-stable-release-scope.md) accepts
the documented evidence limits without establishing a root cause, passing
unperformed cases or guaranteeing other apps/devices.

The [live setup-UI privacy retest decision](decisions/20261223-PDR-skip-live-setup-privacy-retest.md)
records that check as not performed rather than repeating removal/pairing solely
for it. Isolated setup privacy checks remain evidence; this is not a full live
privacy PASS or a waiver of other release gates. The
[security follow-up](validation/marketplace-security.md#follow-up--reviewed-fixes-and-live-privacy-checks)
separates the later live observations from historical fixture and hardware runs.

Before release, run the current
[marketplace security scanner](https://github.com/HANCORE-linux/omarchy-plugin-marketplace/blob/main/SECURITY.md)
with no bundled-binary finding, review package/service capabilities, audit fixed
argv and privilege boundaries, and record available content-canary evidence and
unverified surfaces under the accepted stable-release scope. Verify
Bluetooth/audio/WirePlumber disclosure; documentation describes the policy but
this migration does not assert that every wizard disclosure has been tested.

Block release for unreliable pairing/readiness, reconnect spam/manual dependence,
broken ANCS/AirPods audio policy, content leakage, permanently dead restart/resume
states, incompatible-API mutation, competing setup/production processes or
unresolved cancel cleanup, or missing plugin-deletion warnings. Previously
completed feature QA is not evidence that this full matrix or marketplace
submission passed. [#13's disposable rolling Arch validation](validation/local-package-0.2.0-2.md)
covers the reviewed package, not those release gates. Pin submission to an
exact reviewed plugin commit and declared daemon version/API.

## Development workflow

Zen Handoff uses one human-facing primary agent in this clone, with bounded
Builder assignments and a fresh independent Reviewer for each complete-diff
review. Model preferences live in `.agents/models.md`; current instructions are
in [`AGENTS.md`](../AGENTS.md). The single-primary workflow prospectively
supersedes the historical four-role/four-clone workflow. Installation or updates
alone do not activate queues: an explicit human start request is required.
Application behavior and daemon ownership are unchanged.

## Related decisions

- [User-controlled Bluetooth power and MIT licensing](decisions/20261223-PDR-bluetooth-power-and-license.md)
- [Accepted notification preview limitation](decisions/20261218-PDR-notification-preview-limitation.md)
- [Source-only daemon and API boundary](decisions/20260822-ADR-daemon-boundary.md)
- [Verified daemon-owned cleanup](decisions/20260829-ADR-verified-teardown.md)
- [User-run narrow package removal](decisions/20261017-PDR-manual-package-removal.md)
- [Zen Handoff migration](decisions/20260930-ADR-zen-handoff.md)
- [Zen Handoff workflow update](decisions/20261009-ADR-zen-handoff-update.md)
- [Single-primary Zen Handoff workflow](decisions/20261106-ADR-zen-handoff-single-primary.md)
- [Build the daemon from a reviewed local PKGBUILD](decisions/20261016-ADR-local-pkgbld-install.md)
