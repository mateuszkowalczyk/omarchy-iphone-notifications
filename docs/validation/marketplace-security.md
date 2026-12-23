# Marketplace security/privacy revalidation — 2026-12-23

**Bounded evidence, not release approval.** The offline scanner returned
`review-required` with zero deterministic findings. The four earlier findings
were rechecked, but a residual local diagnostic collector, missing hardware
privacy evidence and incomplete native-panel validation prevent a full privacy
or release PASS. No submission, visibility change or host mutation occurred.

## Exact inputs and authority

- Branch: `issue-12-final-revalidation`; candidate/base:
  `3bc505e0851d0e72bde42fd5aace03a9e429eafe`, tree
  `9e800abec79249a31c29e8301edb068ac352e42d`.
- Git archive SHA-256:
  `7b9a30ad91a832d5bf4c94971f01d3c6322139c45f2b211deeb2c0affb3dafa1`.
  The three new audit files are outside that export. Any later submission commit
  needs its own exact-SHA scan, even if runtime code has not changed.
- [#12][issue] was open, `status:in-progress`, without triage; all six native
  dependencies (#7/#8/#10/#13/#34/#35) were closed as completed when checked.
  No action was taken on triaged #22/#33.
- Read full #12/#11 histories and current requirements/decisions. Historical
  audit artifacts were read with `git show bcb9040:<path>` on
  `issue-12-marketplace-security-review`, without switching branches or adopting
  their old assertions. Historical candidate `dc8ceb7` is not this candidate.
- Required daemon remains `ancs-bridge 0.2.0`, API `1`, reviewed package
  `0.2.0-2`; no daemon executable, live status or journal was inspected here.
- Accepted [Bluetooth/MIT decision][policy]: the user and Omarchy own power;
  leave the repository private until just before an explicitly approved
  submission. GitHub still reported `private: true`.

## Current marketplace requirements and scan

The issue's [SECURITY.md link][security-link] resolves to
`omacom/omarchy-plugin-marketplace`. Current `main`, pinned before execution:
`8c2c8e6273d33b481e4c53d6829effefd129d67b`. Read its
[security policy][security], [submission guide][submission] and scanner modules.
Eight scanner modules were fetched as Git blobs and verified against their tree
IDs; no upstream code was modified or installed. Scanner entry SHA-256:
`8f608899689df9dfc9617a9c759f0633901fb84299d81c01f8f84cb9a9c3e3ab`.

[marketplace-scan.mjs](marketplace-scan.mjs) supplies only hash/size-verified
local export bytes to upstream `runSecurityBaseline`. Its synthetic public
metadata response exists **only to exercise the resolver offline**; it is not
actual repository metadata, live intake, public eligibility or marketplace
approval. There is no network fallback, credential or upload in the execution
namespace. The real private repository does not satisfy live intake.

Observed scan at `2026-12-23T12:18:50.981Z`, exit **0**, schema **1**, baseline
**3**, enforcement **selective**, outcome/disposition **review-required**,
`blocksApproval: false`, **zero findings**, **no bundled-executable capability**.
All 60 candidate blobs were verified; upstream read 12 paths: manifest, LICENSE,
README, Panel, Service, six runtime JS files and the non-runtime agent polling
script. Documentation/tests are otherwise excluded by upstream policy.

| Capability | Exact scanner locations | Manual disposition |
| --- | --- | --- |
| `service-management` | `README.md:47,1`; `lib/Commands.js:25,29` | Fixed user-unit control and user-run restart guidance; legitimate but maintainer review required. |
| `privilege` | `README.md:84`; `lib/Commands.js:15` | Display/copy-only `sudo pacman -R ancs-bridge`, not plugin execution. |
| `package-manager` | Same two removal locations | User controls the separate transaction and normal pacman confirmation. |
| `installer` | `lib/Setup.js:1` | Filename heuristic; this module maps wizard copy, not an install hook. |

These are capabilities, not scanner findings or locally accepted attestations.
An authorized marketplace maintainer must review the exact final capability set
and matching rescan. The documented limits are 1,000 relevant files, 8 MiB total
text and 512 KiB per text file; static scanning does not execute the plugin,
prove data flow/consent, audit the daemon/build dependencies or test hardware.
Omarchy's mutable-HEAD installation is not an exact-SHA installation guarantee.

Current submission prerequisites also include a public GitHub root, root
manifest/README/license/dependency instructions, unique non-`omarchy.*` ID and a
root preview image. **Unlike the earlier audit's optional-preview statement,
the pinned current guide requires a preview. None exists in this candidate.**
MIT LICENSE now matches manifest authorship (Mateusz Kowalczyk). Public visibility,
preview ownership, global ID uniqueness, listing category/tags and checklist
approval remain separate publication work; no live eligibility check or ID
reservation is claimed.

## Source-only delivery and trust boundaries

Archive: **60 regular files, 12 directories**, all Git blob modes `100644`, no
symlink/submodule/executable mode. MIME inspection: 49 plain text, 10 JSON, one
shell source (agent polling, not a plugin hook). No native executable/library,
binary archive, package recipe, service unit or install hook is bundled.
Manifest: schema `1`, version `0.1.0`, MIT, ID
`mateuszkowalczyk.iphone-notifications`, `bar-widget`/`service`, `keepLoaded: true`,
`allowMultiple: false`, `Panel.qml`/`Service.qml` entry points. No bundled-binary
claim. Panel resolves the service through Omarchy.

Source inspection of Commands, Service, Panel and contract/UI helpers confirms:

- Fixed argv: daemon `version/status/doctor/setup` and
  `teardown --forget-device`; user-systemd `is-active/is-enabled/start/stop` for
  `ancs-bridge.service`, plus `enable --now` after permission/setup success.
  The production setup call never requests `--repair`.
- Setup stdin is only fixed JSONL `{v:1, command:confirm|reject|cancel}`. Daemon
  output, phone identity and diagnostics never become shell source or argv.
  Binaries resolve from the user's PATH; trusted local tools remain a boundary.
- Install copies a fixed `git clone --no-checkout ... && cd ... && git checkout
  --detach 2eb58959d155f14677d49a656f5665a7ac3cebd0 && less PKGBUILD` command.
  It opens only `omarchy launch terminal`. The user reviews the recipe and then
  separately runs `makepkg --syncdeps --install`; the plugin neither executes
  the recipe nor controls the package manager. Recipe/source trust remains the
  approved [package workflow][package], not a new supply-chain audit here.
- Optional removal opens the same plain terminal only after validated
  unconfigured/inactive/disabled cleanup; `wl-copy` receives a fixed literal
  removal command. No recursive removal flags, skipped confirmation, plugin-run
  sudo/pkexec, hidden installer, telemetry client or notification store was found.
- Setup and general removal require explicit actions. Reset remains narrowly
  eligible for a fresh validated missing-bond state. Teardown owns Linux bond,
  service/configuration and audio cleanup; the plugin never deletes those files.
  Existing lifecycle regressions, not physical cleanup, cover these routes.

## Synthetic canaries and finding dispositions

[marketplace-fixtures.cjs](marketplace-fixtures.cjs) ran **12 real-Service QML
cases plus one isolated identity Text sink**, exit **0**. Runtime: `/usr/bin/node`
**26.13.1**, Quickshell **0.3.2**, revision
`2b4501a282689792b62e94f3fb30d8f512324fe6`, Bubblewrap **0.13.1**. The host's
unqualified `node` was 24.24.0; the isolated invocation explicitly uses the
former. No downloaded dependencies.

The fixture copies exact Service/JS into disposable scratch, substitutes only
an in-memory Bluetooth adapter and adds an observer/driver. Native Process,
parsers, lifecycle handlers and normal poll timer remain. PATH contains only
inert recorder commands. Host buses, credentials, devices, display/session and
network are inaccessible. Only harmless synthetic additions/formatting-shaped
phone identity are used; evidence reports booleans/counts, not payloads.

| Prior finding / check | Current evidence and disposition |
| --- | --- |
| R1 — malformed-status mutation gate | **Original finding revalidated fixed.** Post-click malformed or empty status, incompatible API and unavailable active probe each dispatch **0 mutations** and disable the toggle. Invalid status is rejected even when the unit still reports active. |
| R2 — daemon diagnostic retention | **Original daemon paths revalidated fixed.** Version/status/setup projections discard additive title/body/app/payload fields; doctor now returns only `{ok}`. Native version/doctor collectors release after success, invalid output, nonzero exit and cancellation; sampled retained fields/attached collectors are marker-free afterward. This is not a heap-forensics claim. See residual below. |
| R3 — AutoText identity | **Sink revalidated fixed.** Exact candidate `deviceValue` Text block uses PlainText and lays out harmless formatting-shaped identity identically to a PlainText reference. Style/geometry surroundings are inert. This is not a passing full native-panel test. |
| R4 — disclosure/power mismatch | **Source/isolated portion resolved under accepted policy.** No power helper/process/argv/backoff remains; three off-state refreshes then adapter restoration issue observation commands only and return READY. Setup preparation warns of brief audio interruption before Continue; README details exact-phone suppression, output-only policy, WirePlumber interruption and retained package/service/pairing/config/audio state after direct deletion. The short warning is the accepted current copy, not the older full wizard wording. No new physical audio/power pass. |
| Explicit setup/permission | Only explicit Continue launches fake unit stop/setup; explicit confirmation writes exactly one `confirm` JSONL record. A subsequent incompatible setup event produces fixed error guidance and **0 enable/start** calls. Permission stays unconfirmed. Cancel during synthetic doctor output returns idle without retained marker. |
| Output/files | **0 marker matches** in captured Quickshell stdout/stderr and generated scratch home/runtime/cache/config/data/state files in all 12 Service cases. Input fixture files are intentionally excluded. No journal was mounted/searched; scratch results are not physical journal/notification evidence. |

### Residual R2a — local unit-probe stdout (low severity)

An extra diagnostic probe supplied synthetic unexpected stdout from the **local
`systemctl --user is-enabled ancs-bridge.service` process**, not a
notification-bearing daemon stream. The validated `serviceEnabledState` became
`unknown`, but the marker remained in persistent `serviceEnabledStdout.text`
(`Service.qml:985-987`) after processing. The native collector is not released
like version/doctor collectors. This run made **0 mutations**; status/model,
fixed guidance, captured logs and generated files contained no marker.

This demonstrates retained uninterpreted local diagnostic text, **not actual
notification exposure**, a daemon-content leak, persistent storage or code
execution. Severity is low because the producer is an already trusted local
tool and no outward sink was observed. It remains a data-minimization gap
against the operational-metadata-only boundary, so an unqualified raw-buffer
privacy PASS is unsupported. Primary should separately scope discard/release of
that collector and an affected inert canary, or obtain an explicit documented
policy disposition; this audit changes no behavior and silently waives nothing.

## Disclosures, hardware and remaining gates

README correctly discloses that disabling/unloading the plugin **does not stop
or disable `ancs-bridge.service`**: Omarchy lacks an explicit-disable callback.
No destructor cleanup or new host-version verification is claimed. Removal
completion tells the user to forget the iPhone-side entry and remove the plugin
separately. Direct deletion cannot clean daemon state or uninstall its package.

[#11's consolidated evidence][hardware] is historical, candidate-specific
`86b394c`/`48502e8` operator evidence, not a hardware run on this candidate.
Although GitHub now marks #11 closed/completed, its document explicitly leaves
hardware privacy canaries and other matrix cells unperformed. Closure alone
does not turn those gaps into passes. Preserve accepted daily-use substitutions
and the Never preview limitation; do not request new controlled endurance/range
runs or assert full hardware acceptance from them.

**Remaining actionable gates:** dispose R2a; complete authorized synthetic
hardware privacy checks across daemon status/files, journal, retained live
plugin state, setup UI and diagnostics; resolve the other unperformed pairing,
audio/cleanup/environment cases or obtain an explicit alpha rescope; restore
passing full native-panel validation; review exact final evidence independently;
then separately satisfy submission prerequisites and marketplace review. No
release, complete hardware/privacy matrix, marketplace approval or certification
is claimed. No work on other triaged issues was authorized.

The existing native-panel test `tests/panel-layout.test.js:303` (assertion 329)
has a recorded **Insufficient arguments** failure (`null !== 0`). It is outside
this audit's fix scope. The small identity-sink check above does not conceal or
replace it. The single final required Node/whitespace run, including any actual
failure or skips, is recorded in the signed #12 handoff after these edits; no
routine-test PASS is implied by the scanner/fixture exits.

## Reproduction

Run from this repository on Arch with GitHub CLI (read access), Bubblewrap, Node,
Quickshell and system fonts. Fetch only public scanner source before isolation;
never mount a real runtime/session, bus socket, device tree or home. Abort if
namespace isolation fails. The candidate itself stays a read-only exact export.

```bash
set -eu
c=3bc505e0851d0e72bde42fd5aace03a9e429eafe
s=8c2c8e6273d33b481e4c53d6829effefd129d67b
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
mkdir "$d/candidate" "$d/scanner"
git archive "$c" > "$d/candidate.tar"
sha256sum "$d/candidate.tar"
tar -xf "$d/candidate.tar" -C "$d/candidate"
git ls-tree -rlz "$c" > "$d/tree"
gh api "repos/omacom/omarchy-plugin-marketplace/git/trees/$s?recursive=1" > "$d/upstream.json"
jq -r '.tree[] | select(.path | test("^scripts/(github-repository|security-baseline-(analysis|error|limits|policy|scanner|scope)|security-github-snapshot)\\.mjs$")) | [.sha,.path] | @tsv' "$d/upstream.json" > "$d/modules"
test "$(wc -l < "$d/modules")" -eq 8
while read -r sha file; do
  gh api "repos/omacom/omarchy-plugin-marketplace/git/blobs/$sha" --jq .content |
    base64 -d > "$d/scanner/${file##*/}"
  test "$(git hash-object "$d/scanner/${file##*/}")" = "$sha"
done < "$d/modules"
# Inspect pinned modules before execution. No workflow/approval CLI is loaded.
sandbox=(bwrap --unshare-all --unshare-user --disable-userns --die-with-parent
  --new-session --cap-drop ALL --clearenv --ro-bind /usr /usr
  --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib /lib64
  --proc /proc --dev /dev --tmpfs /tmp --dir /run --dir /home
  --setenv PATH /usr/bin --setenv HOME /tmp --ro-bind "$d/candidate" /candidate)
"${sandbox[@]}" --ro-bind "$d/scanner" /upstream --ro-bind "$d/tree" /tree \
  --ro-bind "$PWD/docs/validation/marketplace-scan.mjs" /audit.mjs -- \
  /usr/bin/node /audit.mjs /candidate /tree "$c" "$(git rev-parse "$c^{tree}")"
"${sandbox[@]}" --ro-bind /etc/fonts /etc/fonts \
  --ro-bind "$PWD/docs/validation/marketplace-fixtures.cjs" /audit.cjs -- \
  /usr/bin/node /audit.cjs /candidate
# Required suite, once after evidence edits, with no live host state available:
"${sandbox[@]}" --ro-bind /etc/fonts /etc/fonts --chdir /candidate -- \
  /bin/sh -c 'node --test tests/*.test.js'
git diff --check
for file in docs/validation/marketplace-{security.md,scan.mjs,fixtures.cjs}; do
  # For new files, exit 1 denotes differences; whitespace errors exit 2.
  git diff --no-index --check /dev/null "$file" || test "$?" -eq 1
done
```

The first canary-runner draft timed out waiting for live text from a
`waitForEnd` doctor collector. Its readiness observer was corrected to use an
inert fixture file; the corrected complete run produced the results above. This
was fixture development, not a candidate cancellation failure or a hardware run.

[issue]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/12
[policy]: ../decisions/20261223-PDR-bluetooth-power-and-license.md
[package]: ../daemon-package.md
[hardware]: physical-iphone-acceptance.md
[security-link]: https://github.com/HANCORE-linux/omarchy-plugin-marketplace/blob/main/SECURITY.md
[security]: https://github.com/omacom/omarchy-plugin-marketplace/blob/8c2c8e6273d33b481e4c53d6829effefd129d67b/SECURITY.md
[submission]: https://github.com/omacom/omarchy-plugin-marketplace/blob/8c2c8e6273d33b481e4c53d6829effefd129d67b/SUBMISSION.md
