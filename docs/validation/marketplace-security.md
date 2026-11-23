# v1 marketplace security and privacy review — #12

**Do not release this candidate.** The local marketplace scanner returned
`review-required`; isolated tests found a mutation gate and data retention gaps.
This is Builder evidence for independent review, not marketplace approval or
physical-device acceptance. No marketplace submission or publication was made.

- Branch: `issue-12-marketplace-security-review`. Base and candidate:
  `dc8ceb7b57f7b882380bd2af50c2805bd0870d92` (tree
  `3668d1c3f24b6caf2c6f8222aa7c262c5fa49e19`). The audit files aren't part of
  that snapshot. The final submission candidate must be scanned again.
- Daemon: `ancs-bridge` `0.2.0`, machine API `1`, reviewed Arch package
  `0.2.0-2`. No live package changes, Bluetooth, pairing, systemd, or
  WirePlumber operations were run for this review.
- On 2026-11-23 #12 was open and `status:in-progress` with no `status:triage`;
  native blockers #7, #8, #10 and #13 were all closed as completed. #11 is a
  separate physical hardware gate.

## Marketplace requirements and result

The issue's [security link] redirects to `omacom/omarchy-plugin-marketplace`.
The resolved `main` tip was `070791fc1c1091fe5dcbfb1f460f071706278a17`.
Read its [SECURITY.md][security], [SUBMISSION.md][submission], and
[static scanner][scanner]. Submission calls for a public GitHub root URL,
root `manifest.json`, root README with install/removal and dependency guidance,
root license file, and unique ID outside `omarchy.*`. A preview is optional.
Submission metadata (a supported category and 1–3 allowed tags), ownership and
consent checklist, and explicit owner/maintainer approval are separate from this
review. The exact ID was not found in the registry at the pinned marketplace
revision; this is not a reservation or confirmation against subsequent changes.
GitHub reported the plugin repo **private**. The candidate has no root license
file; manifest `MIT` metadata does not satisfy that file requirement.

[security link]: https://github.com/HANCORE-linux/omarchy-plugin-marketplace/blob/main/SECURITY.md
[security]: https://github.com/omacom/omarchy-plugin-marketplace/blob/070791fc1c1091fe5dcbfb1f460f071706278a17/SECURITY.md
[submission]: https://github.com/omacom/omarchy-plugin-marketplace/blob/070791fc1c1091fe5dcbfb1f460f071706278a17/SUBMISSION.md
[scanner]: https://github.com/omacom/omarchy-plugin-marketplace/blob/070791fc1c1091fe5dcbfb1f460f071706278a17/scripts/security-baseline-scanner.mjs

Ran the unmodified upstream `runSecurityBaseline` parser and detector with the
[local transport adapter](marketplace-scan.mjs) and no network. It served the
complete blob inventory and exact exported file bytes and explicitly supplied
both manifest entry points. The adapter answers the repository metadata query
as if it were eligible **for offline analysis only**; the upstream live resolver
rejects private repos. This was not GitHub workflow intake, compatibility
validation, approval, or an attestation. No scanner or plugin files were uploaded.

Observed at `2026-11-23T15:15:13.303Z`, process exit 0, schema `1`, baseline `3`,
`selective`, outcome and disposition both `review-required`, `blocksApproval:
false`, **zero findings**. The scanner read 11 paths: the manifest, two QML
entry points, root README, all six runtime JS files, and the agent polling
script. No `bundled-executable-binary` capability or remote-execution finding.

| Scanner capability | Evidence and manual disposition |
| --- | --- |
| `service-management` | `README.md:36`, `lib/Commands.js:17,33,37`: manual restart instructions and fixed runtime user-unit commands. Legitimate capability; review the controller's separate gating defect below. |
| `privilege` | `README.md:68`, `lib/Commands.js:23`: literal user-run removal instruction; no plugin privilege launch. `makepkg` dependency/package installation may also prompt the user separately. |
| `package-manager` | Same removal instruction; no package transaction dispatched by the plugin. Inspect the separate human-run install path even though it did not add a distinct remote-build capability. |
| `installer` | `lib/Setup.js:1`: detected by setup filename; this file maps UI strings and is not an install hook or executable installer. |

The baseline only checks documented static patterns on selected files (upstream
limits: 1,000 relevant files, 8 MiB total relevant text, 512 KiB per text file).
It does not execute plugins, prove data-flow safety or consent, review the daemon
or Cargo dependencies, or observe physical notifications. Under selective policy
an authorized marketplace maintainer must review and accept the exact eligible
capability set on a matching rescan before listing with `approved-and-verified`.
A later head change is outside exact-SHA evidence; current Omarchy installation
from upstream HEAD also isn't bound to the marketplace's verified SHA.

## Contents and launch boundaries (source audit)

The Git archive SHA-256 was
`ddf0672ea722be79a11402594ebd63dcdc405402d7b1ae574b280a14bf440511`.
All 54 blobs had mode `100644`; archive inspection found 54 regular files and
12 directories, no symlink or submodule. Full inventory is available via
`git ls-tree -rl <candidate>`. MIME inspection: 29 plain text, 14 JavaScript,
8 JSON, 2 NDJSON, and 1 shell source (the non-runtime `.agents` polling script,
not executable in the archive). No native executable/library, binary archive,
packaging recipe, service unit, or install hook is bundled. The source-only
manifest has schema `1`, plugin version `0.1.0`, ID
`mateuszkowalczyk.iphone-notifications`, MIT metadata, `bar-widget` / `service`,
`keepLoaded: true`, `allowMultiple: false`, and `Panel.qml` / `Service.qml`
entry points. There is no bundled-binary claim. The panel resolves the
service through Omarchy; live full-shell load was not part of this audit.

[`lib/Commands.js`](../../lib/Commands.js), [`Service.qml`](../../Service.qml)
and [`Panel.qml`](../../Panel.qml) use arrays, not a shell or interpolated
commands. These are the complete production launch surfaces:

| Boundary | Fixed argv or direct data |
| --- | --- |
| Daemon probes | `ancs-bridge version`, `ancs-bridge status`, `ancs-bridge doctor` |
| Pairing and cleanup | `ancs-bridge setup` (no `--repair` at the call site), `ancs-bridge teardown --forget-device` (reset/removal) |
| User-unit probes and toggle | `systemctl --user` with `is-active`, `is-enabled`, `start`, or `stop`, always for `ancs-bridge.service`. The toggle action is selected internally, not from output. |
| Setup handoff | `systemctl --user enable --now ancs-bridge.service` |
| Bluetooth request code | `omarchy bluetooth power on`, a fixed backoff path with no caller in the candidate's production source; see disposition below. |
| Install/removal UX | `omarchy launch terminal` without a command payload; action-driven `wl-copy` receives the fixed install text or fixed removal instruction as one argument. |
| Setup stdin | One JSON record and newline: `{ "v": 1, "command": "confirm" }`, or `reject` / `cancel`. Fixed vocabulary; no phone/address/passkey/diagnostic fields. |

Trusted local executables are resolved using the shell's PATH. No daemon output,
phone identity, or diagnostics feed argv or shell source. The literal GitHub
snippet clones without checkout in a fresh directory, detaches at the immutable
[approved recipe][recipe], and ends its executable portion at `less PKGBUILD`.
The `makepkg --syncdeps --install` and manual user-service restart lines are
comments in the clipboard text; the user reviews the recipe and types any
approved next step separately. Cloning and following the recipe requires trusting
GitHub, the pinned repository content, local tooling, and the documented build
supply chain. `PKGBUILD` is shell code; the reviewed one pins the daemon source
at `e19e2869441646d72f3a4090270e98e4cf368fc6`, checksums its archive, locks Cargo
fetch/build, and packages the executable, license, and user unit with no install
hook. This audit read the public recipe as text, not as shell. Package build and
install evidence comes from the earlier [#13 record](local-package-0.2.0-2.md).

Optional package removal follows confirmed and verified daemon cleanup;
`sudo pacman -R ancs-bridge` is display/copy only, is neither recursive nor
`--noconfirm`, and leaves privilege and transaction confirmation to the visible
user-run terminal. It is not plugin removal, and terminal launch does not prove
package removal. The only privilege-looking literal in production QML/JS is
the fixed removal instruction. Omarchy 4.5.0-3 terminal wrapper, inspected as
source, runs a plain terminal via `xdg-terminal-exec` without `sudo`/`pkexec`.
The Omarchy Bluetooth wrapper's `on` path uses `rfkill unblock bluetooth`
(which can affect all Bluetooth controllers) and a `bluetoothctl power on`
fallback, not explicit `sudo`/`pkexec`. It was not called. The static plugin
inventory contains no analytics, telemetry, network-fetch client, or persistent
notification store. Daemon network behavior, live terminal privilege prompts, and
third-party shell startup files were not exercised. The already approved local
install and manual removal policy needs no change to execute this audit;
changes to these trust assumptions or to repo visibility require human approval.

[recipe]: https://github.com/mateuszkowalczyk/ancs-bridge/blob/2eb58959d155f14677d49a656f5665a7ac3cebd0/PKGBUILD

## Fixture and disclosure results

[The fixture runner](marketplace-fixtures.cjs) uses Node 24.22.3 and real
Quickshell 0.3.2 (`2b4501a282689792b62e94f3fb30d8f512324fe6`, Omarchy package
`0.3.2.r7.g2b4501a-1`), offscreen. It appends an observation/driver timer to
an isolated copy of the exact service; QML/JS behavior and its Process bindings
are otherwise unchanged. A fixture-only PATH emits inert data and records
literal commands; it cannot reach the real daemon, systemctl, Omarchy CLI, or
clipboard. Candidate Panel source bindings were inspected, not visually rendered.
All content markers were synthetic and results are counts/booleans only.

| Check | Observed or inspected outcome |
| --- | --- |
| Metadata retention | Runtime `status` discards injected additive title/body/app/payload fields and retains the valid last-notification timestamp; setup confirmation events retain only their defined metadata. The version helper's projection also drops additions. Checked in the candidate parser and observed on real QML streams where applicable. |
| Raw process buffers | The live Service's `_versionOutput`, status stderr collector and doctor stdout collector still contained markers after consumption. These are in-process buffers, not the displayed/model `status` object, journal, or persisted files. `_versionOutput` stays until the next refresh. Doctor's parser also returns each raw check object (including injected fields), although the current handler only consumes `.ok` and does not save the parsed object. |
| Logs, files and guidance | Zero marker matches in each of four Quickshell stdout/stderr captures and scratch home/runtime/cache/config/data regular files; synthetic input files are excluded from the search. The setup preparation, confirmation metadata and malformed-event error model showed no markers. The candidate has no separate notification test UI; delivery evidence is timestamp-only. Static inspection shows dashboard copy is selected through fixed mappings and does not present raw stderr, JSON, or arbitrary diagnostic text. No system/user journal, real daemon files, Omarchy full-shell UI or desktop notifications were observed. |
| Malformed status | An initially ready service received a wrong-type required status field on the post-click refresh. The parser rejected the status and set `invalid-status-output`. The unit probe was still `active`; `serviceToggleAvailable` stayed true (the actual panel `enabled` and keyboard action bind to it) and **one fixed stop was dispatched to the inert recorder**. The fake stop returned failure. No real stop happened. |
| Incompatible version and unavailable unit probe | Changing API `1` to `2` on the post-click refresh, or having the refresh report unknown unit state, disabled the toggle and dispatched **zero** mutations in either scenario. The unavailable unit probe was tested with valid daemon status; it is not the malformed-status case. |
| Setup consent and malformed/incompatible event | The isolated wizard ran doctor, then required explicit Continue to produce the fake stop/setup launches. It recorded only the fixed JSONL `confirm` after explicit confirmation. The child then emitted a schema-incompatible event; the model returned fixed error guidance and never enabled/started the service. It also had no iPhone permission confirmation. Existing fixture tests additionally cover rejection, cancellation, compatibility loss at other stages, and permission-gated enable/start. |
| Removal and reset | Static routes: opening confirmation performs no teardown; confirm or narrowly eligible `Set up again` makes a new version/status/target check before fixed teardown. Removal cancel, selected-identity revalidation, operation exclusion, invalid verification, optional terminal handoff only after `unconfigured` + inactive + disabled, and retry are covered by repository fixtures. The actual cleanup of daemon settings, Linux bond, audio rules and unit state is delegated to the daemon, not reproduced here. |
| Disclosure | README discloses Bluetooth power, exact-device audio suppression/output-only behavior and possible WirePlumber restart, and gives public daemon cleanup after direct plugin deletion. Removal UI distinguishes daemon/integration, iPhone-side forgetting and separate plugin/package removal. Setup UI asks for Pair and Allow, but preparation does not disclose the mandatory audio change or possible WirePlumber restart, and in-panel copy is not an accurate explanation of Bluetooth policy. The direct-deletion warning is in README, not a pre-deletion UI hook; README residual-state list omits the installed package, which the cleanup command does not uninstall (separate package guide/removal section explains this boundary). |
| Disable boundary | #9's prior verified Omarchy 4.0.4-1 behavior matches static inspection of packaged Omarchy 4.5.0-3: disable changes registry state and destroys disabled plugin service instances without a plugin-specific explicit-disable callback. The candidate has no destructor teardown; the independent `ancs-bridge.service` is not stopped or disabled by this path. README correctly tells users to stop it first if desired. No disable/delete command was executed. |

A validated phone name is separately intentional metadata, not an additive
field. The dashboard propagates it from the daemon as a string into a QML
`Text` with default AutoText. Unlike the fixed package-command display, this
sink is not PlainText; UI rich-text interpretation is possible. This is a
source finding, not an observed rendering, network request, or content leak.

## Dispositions

| ID | Disposition before release |
| --- | --- |
| R1 — mutation gate | **Block.** Scope a fix to deny the toggle and its post-click dispatch on invalid/missing daemon status, preserving the tested incompatibility and unknown-unit outcomes. Re-run the inert fixture and validate relevant lifecycle regressions on the new candidate. |
| R2 — diagnostic retention | **Block.** Scope a fix to avoid retained raw version/doctor stdout or uninterpreted stderr and project doctor checks to required fields; repeat additive/stdout/stderr canaries after processing and through cancellation/error paths. Buffers are not proof of durable exposure. |
| R3 — untrusted identity in AutoText | **Block.** Scope plain-text treatment of daemon-derived identity and verify the real panel renders identity literally using harmless formatting-shaped text. Do not turn identity into guidance or command input. |
| R4 — disclosure and Bluetooth policy mismatch | **Block.** Disclose mandatory audio effects and possible WirePlumber restart before setup proceeds and clarify residual package state after direct deletion. Resolve actual versus advertised Bluetooth keep-alive: `Service.qml` defines a debounced power helper, but no production caller invokes it; `lib/Dashboard.js` and README claim power restoration/keep-on. Review with the primary/human before changing policy or behavior; validate the approved behavior on hardware. |
| M1 — scanner capabilities | Not scanner findings. Preserve explicit human-run package boundaries; rerun on the final commit and route the exact eligible capability set to marketplace maintainer review. No local acceptance or suppression. |
| P1 — publication prerequisites | Private repository and absent root license are separate submission blockers. Refer visibility and authoritative license/copyright to the owner. Do not publish, change visibility, add a license without authorization, or claim live intake passed. |
| H1 — physical and interactive acceptance | **Block until #11 delivers the matrix.** Ordinary locked/unlocked ANCS content, daemon log/journal/status files, live shell UI and diagnostics, physical cancellation/recovery/reconnect, AirPods and WirePlumber effects, direct removal/reset verification and upgrade remain outside the isolated exercise. Inject only synthetic canaries on authorized hardware; report metadata/counts, not content. |

No candidate defect was fixed by this audit. Route material fixes through the
primary and repeat affected checks and independent review on the final code.

## Reproduce offline

From the plugin repo with Bubblewrap (observed 0.13.1), Node and Quickshell on
Arch, prepare only the exact export and public scanner modules. Fetch and verify
upstream source **outside** the namespace; the execution step has no network,
credentials, package database, real bus sockets, display server, or physical
device nodes. `/usr` is read-only for the local runtime; `/dev` is Bubblewrap's
minimal device tree, `/proc` is PID-isolated, and `/tmp` is fresh tmpfs. Do not
substitute privileged container mode, a live session/runtime mount, or the plugin
checkout as the candidate. Abort if the sandbox flags don't work.

```bash
set -eu
c=dc8ceb7b57f7b882380bd2af50c2805bd0870d92
s=070791fc1c1091fe5dcbfb1f460f071706278a17
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
mkdir "$d/candidate" "$d/scanner"
git archive "$c" > "$d/candidate.tar"
sha256sum "$d/candidate.tar"
tar -xf "$d/candidate.tar" -C "$d/candidate"
git ls-tree -rlz "$c" > "$d/tree"
git ls-tree -r "$c" | awk '{ print $1 }' | sort | uniq -c
find "$d/candidate" -type f -exec file -b --mime-type {} + | sort | uniq -c

upstream=omacom/omarchy-plugin-marketplace
curl -qfsSL "https://api.github.com/repos/$upstream/git/trees/$s?recursive=1" |
  jq -r '.tree[] | select(.path | test("^scripts/(github-repository|security-baseline-(analysis|error|limits|policy|scanner|scope)|security-github-snapshot)\\.mjs$")) | [.sha,.path] | @tsv' > "$d/upstream-tree"
test "$(wc -l < "$d/upstream-tree")" -eq 8
while read -r sha file; do
  curl -qfsSL "https://raw.githubusercontent.com/$upstream/$s/$file" \
    -o "$d/scanner/${file##*/}"
  test "$(git hash-object "$d/scanner/${file##*/}")" = "$sha"
done < "$d/upstream-tree"
(cd "$d/scanner" && sha256sum *.mjs)
# Inspect the eight modules before executing them. The scanner entry imports
# only the pinned dependency-free scope, analysis and policy stack. The
# GitHub snapshot adapter fetches only through our local transport; no CLI
# approval, workflow, dependency installation or publication module is loaded.

sandbox=(bwrap --unshare-all --unshare-user --disable-userns --die-with-parent
  --new-session --cap-drop ALL --clearenv --ro-bind /usr /usr
  --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib /lib64
  --proc /proc --dev /dev --tmpfs /tmp --dir /run --dir /home
  --setenv PATH /usr/bin --setenv HOME /tmp --ro-bind "$d/candidate" /candidate)
"${sandbox[@]}" --ro-bind "$d/scanner" /upstream --ro-bind "$d/tree" /tree \
  --ro-bind "$PWD/docs/validation/marketplace-scan.mjs" /audit.mjs -- \
  /usr/bin/node /audit.mjs /candidate /tree "$c" "$(git rev-parse "$c^{tree}")"
"${sandbox[@]}" \
  --ro-bind "$PWD/docs/validation/marketplace-fixtures.cjs" /audit.cjs -- \
  /usr/bin/node /audit.cjs /candidate
```

The scanner adapter verifies all exported blob sizes and Git object hashes before
handing bytes to upstream. The pinned scanner entry's SHA-256 was
`8f608899689df9dfc9617a9c759f0633901fb84299d81c01f8f84cb9a9c3e3ab`; all eight
modules matched their GitHub tree blob IDs. Reproduction should match the
finding/capability sets, not the scanner clock. In the fixture output an expected
recorded command or a `true` raw-buffer flag documents the candidate defect, not
a passing release assertion. Both scripts keep outputs to metadata; fixtures
and their scratch outputs are disposable and not release artifacts.
