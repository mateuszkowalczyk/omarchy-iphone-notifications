# Physical-iPhone acceptance evidence — 2026-12-23

## Result and provenance

The recorded operator batch is complete, **not the full #11 matrix or v1
acceptance**. This document consolidates [#11][issue] observations; it adds no
hardware runs. PASS below applies only to the stated observation. Missing
measurements remain NOT RUN or partial, not inferred successes.

A later [#12 follow-up](marketplace-security.md#follow-up--reviewed-fixes-and-live-privacy-checks)
records limited live privacy observations on candidate `2567e95`. It does not
retroactively pass the A/B rows below. The operator separately
[skipped a live setup-UI privacy retest](../decisions/20261223-PDR-skip-live-setup-privacy-retest.md);
that check remains NOT RUN, not a reason to repeat pairing.

- Evidence sessions: 2026-12-03/04 and 2026-12-18; metadata-only operator reports
  and the read-only verification recorded alongside them in GitHub.
- Evidence branch: `issue-11-physical-iphone-acceptance`; documentation HEAD/base:
  `45ab669c633736083e43b600b364cd3791dac139`, also `origin/master` when work began.
  This is not a newly hardware-tested candidate.
- Native dependencies #7, #8, #13 and #35 are closed as completed; their delivery
  comments confirm the [install workflow][dep7], [removal workflow][dep8],
  [0.2.0-2 pin][dep13] and [revised install guidance][dep35]. Those deliveries do
  not substitute for #11 hardware evidence.
- The [preview limitation PDR][pdr] accepts Never for the bounded hardware alpha
  only. No cause, universal device/app compatibility or release approval follows.

## Exact candidates and environment

| Item | Recorded value and limits |
| --- | --- |
| Candidate A | `86b394c1a7c4ec69c5b218209d973a1bf1f58dd3`; installed for December 3/4 observations ([authorization][authorization], [plan][plan]). |
| Candidate B | `48502e82550cbedb4be83e57230c9fd42f52726e`; installed and shell restarted after install/removal-copy changes, before December 18 observations ([candidate change][candidate-b]). Earlier A results are not B retests. |
| Daemon | Arch package `ancs-bridge 0.2.0-2` recorded on A and after B reinstall; B verification explicitly recorded CLI `0.2.0`, machine API `1` ([A][authorization], [B][install]). No physical-session binary hash recorded. |
| Recipe/source | Approved recipe `2eb58959d155f14677d49a656f5665a7ac3cebd0`, source `e19e2869441646d72f3a4090270e98e4cf368fc6`, per [package validation](local-package-0.2.0-2.md). These are package provenance, not a new inspection of the physical host's binary. |
| Phone | Operator-reported iPhone 15 Pro / iOS `27.0.1` ([record][phone]); version not separately re-recorded for B. |
| Omarchy / Quickshell / BlueZ | #11 names the Omarchy 4 / Quickshell 0.3 / BlueZ 5.87 target, but its physical-session comments do not pin exact installed package versions. Do not import versions from older package/feature QA or today's host. |
| Controller | Intel is the declared target; exact controller identity/revision is not recorded in #11's session evidence. No address or private device identifier is retained here. |
| Other environment metadata | Physical-session WirePlumber/PipeWire, kernel and systemd versions are not recorded in #11. Active WirePlumber checks below establish health snapshots, not version pins. |
| Plugin manifest | Repository manifest is source-only version `0.1.0`, `bar-widget` + `service`, `keepLoaded: true`. Manifest version alone does not identify a tested commit. |

## Result matrix

The action/expected column is the repeatable scenario boundary from the approved
matrix, not a claim that unrecorded steps occurred. Sources contain the recorded
outcomes without notification contents, passkeys, raw logs or device addresses.

### Install, pairing and permission safety

| Candidate | Action / expected | Observed result and status | Evidence |
| --- | --- | --- | --- |
| A | Use eligible **Set up again** for missing bond; return unconfigured/inactive/disabled. | PASS for reset and verified state; WirePlumber active. Old Linux bond absence not independently sampled. | [Reset][reset] |
| A | Reload installed widget and inspect pre-pairing audio notice. | PASS after shell restart: operator saw full notice. Earlier stale running UI lacked it; cache cause not isolated. | [Before reload][reset], [after reload][notice] |
| A | Fresh guided pairing; runtime reaches READY. | PASS: operator confirmed READY; metadata connected, ANCS available/subscribed, unit active/enabled, WirePlumber active. This does not separately prove each permission gate. | [Pairing][pairing] |
| A/B | Deny/delay each permission; no premature production startup. | NOT RUN as individual physical gate checks. Successful setup alone is not denial-path evidence. | [Pairing limitation][pairing] |
| A/B | Reuse a proven-safe existing pair; upgrade configured daemon and reconnect without re-pairing. | NOT RUN in #11 evidence. B reinstall followed fresh setup, not an existing-bond upgrade. | [Plan][plan], [reinstall setup][install-ready] |
| A/B | Wrong-device selection, passkey mismatch/rejection and setup timeout; safe cleanup/retry. | NOT RUN in recorded physical sessions. Do not substitute fixture coverage or cancellation for these paths. | [Required scope][issue], [plan][plan] |
| A → B | Remove package; follow missing-package manual review/build/install path, then pair and deliver. | A: package removal verified, original reinstall deferred. B: PASS for revised copied review command, operator-run makepkg, package/CLI/API detection, fresh pairing and first delivery. Unit inactive/disabled before setup, active/enabled afterward. | [Removal][package-removal], [deferral][install-deferred], [install][install], [setup][install-ready], [delivery][install-delivery] |
| B | From fresh setup, cancel at **Waiting for your iPhone**, then retry. | PASS: returned Setup required; fresh unconfigured/inactive/disabled, no setup process, WirePlumber active. Fresh retry reached READY and delivered a notification. | [Cancel][cancel], [retry][retry] |

### Notifications

| Candidate | Action / expected | Observed result and status | Evidence |
| --- | --- | --- | --- |
| A | Send separate notifications with phone locked/unlocked, Show Previews = When Unlocked. | PASS for delivery in both lock states at this setting. No preview content collected. | [Delivery][lock-states], [setting/model/iOS][phone] |
| A | Repeat locked/unlocked with Never. | FAIL — accepted alpha limitation: phone received notifications, desktop did not; fresh READY/subscribed persisted and delivery timestamp did not advance. Restoring When Unlocked restored forwarding. No iOS/daemon cause established. | [Failure][never], [comparison][never-comparison], [human acceptance][never-decision] |
| A | Deliver at Always in each lock state. | PASS for locked-phone delivery only; unlocked Always and exact preview-content behavior NOT RUN separately. | [Always][always] |
| A; daily use not candidate-pinned | Cover Added/Modified/Removed, including live desktop close on removal. | Delivery above is observed, not an exhaustive event test. Clearing on iPhone left desktop history; that does not prove receipt of Removed or live-notification closure. Exhaustive updates replaced by daily-use coverage, not controlled PASS. | [Removal observation][removed], [scope decision][daily-use] |
| B | After reinstall and cancellation/retry, deliver next notification. | PASS for these two first-delivery observations; no new preview/event matrix performed. | [Reinstall delivery][install-delivery], [retry][retry] |

### Recovery and endurance

| Candidate | Action / expected | Observed result and status | Evidence |
| --- | --- | --- | --- |
| A | Stop/start using widget; recover fresh READY. | PASS for operator stop/start and read-only READY checks; unit active/enabled before/after. | [Toggle][initial] |
| A | Restart configured shell; daemon continues and next notification forwards. | PASS: operator forwarding and advanced delivery timestamp; daemon not disconnected by shell restart. | [Restarts][restarts] |
| A | Restart daemon; recover and deliver without manual connection. | PASS: PID changed, stale → advertising → fresh READY/subscribed; operator confirmed passive reconnect and delivery. | [Restarts][restarts] |
| A | Switch iPhone Bluetooth off/on; recover and forward. | PASS for one cycle and next delivery; not twenty cycles. | [Initial recovery][initial] |
| A | Suspend/resume; recover and deliver. | PASS for suspend/resume and next notification; lid-specific cycle NOT RUN separately. | [Suspend][suspend] |
| A | Reboot/login; recover and deliver. | PASS for operator response to the reboot/login/READY/test-notification prompt; read-only bridge check recorded afterward. No further measurements recorded. | [Reboot][reboot] |
| A | Restart BlueZ; recover and forward. | PASS: Bluetooth service PID changed, brief backoff, operator reported passive recovery/delivery. | [BlueZ][bluez] |
| A | Cycle adapter power; recover and remain powered. | Partial: operator reported recovery/delivery, then a later unexpected power-off. Read-only snapshot found powered/unblocked and fresh READY. Not a clean sustained-power PASS; cause unknown. | [Adapter][adapter] |
| Daily use; not candidate-pinned | Range loss and twenty reconnect/delivery cycles; no dead session, duplicates, storms or unbounded growth. | OPERATOR-REPORTED DAILY USE, not controlled PASS. Dedicated range/endurance tests were skipped by approval; count, individual scenarios, duration and resource/command-rate measurements were not recorded. | [Initial range skip][pause], [scope decision][daily-use] |

### Audio, cleanup, interaction and privacy

| Candidate | Action / expected | Observed result and status | Evidence |
| --- | --- | --- | --- |
| A | While READY, configured phone absent as PipeWire Bluetooth audio device. | PASS for snapshot: no matching audio objects; output-only rule present; WirePlumber active; ANCS READY/subscribed. Phone-side absence of Omarchy as an audio destination was not separately tested. | [Audio metadata][initial] |
| A/B | AirPods playback and microphone remain usable. | PASS only for operator-reported AirPods use while configured on A and dedicated microphone success on B. No recording collected. Before/during/after setup/reconnect lifecycle matrix NOT RUN separately. | [A AirPods][restarts], [B mic][microphone] |
| A | **Remove device**; verify cleanup and correct retention/guidance. | PASS for observed completion, unconfigured/inactive/disabled, retained `0.2.0-2` package/widget, iPhone-forgetting guidance, active WirePlumber and no ancs-bridge-named user rule files. Linux bond absence and reversal of both exact policies were not independently proved. | [Device removal][device-removal] |
| A | **Remove device & service**; verify teardown before manual package transaction. | Recorded pre-uninstall cleanup PASS; package absence and unit not-found/inactive verified, widget retained. Evidence does not individually establish Linux bond absence or both exact audio-policy reversals. No inference from post-removal package absence to every pre-command check. | [Package removal][package-removal], [cleanup summary][install-deferred] |
| B | Remove device / forget host to prepare cancellation test. | Recorded preparation, not a second complete cleanup/audio/bond matrix. | [Cancellation baseline][cancel] |
| Host limitation | Disable plugin; record daemon lifecycle boundary. | KNOWN LIMITATION, not a new physical pass: #9's source verification on Omarchy `4.0.4-1` found no disable-specific callback; unloading plugin service does not stop/disable daemon. That host version is not a #11 environment pin. | [Recorded scope][disable], [current requirements][issue] |
| B; daily use not candidate-pinned | Keyboard/focus across dashboard, wizard, reset and removal. | PASS for dashboard Tab/Shift+Tab, Escape and prior-app focus restoration; no removal activated. Exhaustive keyboard coverage replaced by daily use; accessibility/all-state activation not independently established. | [Dashboard][keyboard], [scope decision][daily-use] |
| A/B | Inject content canaries; inspect journal, status, retained plugin state, setup UI and diagnostics, including additive fields. | NOT RUN as a complete physical-session canary check. Metadata-only reporting is not evidence that these surfaces were searched or content-free. No canary text or notification payload is published here. | [Privacy requirement][issue], [outstanding privacy][daily-use] |

## Approved scope reductions and remaining decisions

The [operator's explicit scope decision][daily-use] applies to dedicated range
loss, the twenty-cycle endurance run, exhaustive notification updates and
keyboard checks:

> These areas were covered through daily use over time, as reported by the
> operator. Dedicated controlled tests were not performed; the exact cycle count
> and individual scenarios were not recorded.

Do not request those same controlled runs merely to complete this evidence
batch, or turn the daily-use report into independently verified passes. The
separate [Never decision][never-decision] accepts a failed observation for the
hardware alpha, not all preview settings or full v1 acceptance.

**Recommended handoff: accept this bounded evidence consolidation for review,
keep #11's full outcome incomplete.** No new live test is authorized by this
document. Primary coordination must decide whether to retain #11 for remaining
acceptance or obtain an explicit human-approved split/rescope for an alpha:

- Hardware privacy canaries remain unperformed; complete the required checks
  before claiming the privacy gate, or explicitly leave that gate and release
  readiness open. A source/fixture review cannot retroactively pass hardware.
- Wrong-device/passkey rejection, timeout, individual permission denial/gating,
  safe existing-pair reuse and existing-bond upgrade have no physical evidence.
  Decide which focused checks remain in #11 or an approved successor; current
  decisions do not waive them.
- Exact session environment/controller pins, unlocked Always, lid-specific
  recovery, sustained adapter power, the full AirPods lifecycle, independently
  sampled bond cleanup and exact audio-policy reversal remain incomplete.
  Record missing data or explicitly approve a narrower alpha claim; do not
  silently pass these cells or reuse A results as B retests.
- This is the final consolidated record of the available batch, not a final
  passing full matrix. An exact release candidate, remaining hardware evidence,
  independent review and the separate marketplace/privacy/security gates still
  govern release. No action on other triaged issues is part of this handoff.

## Documentation validation

- `node --test tests/*.test.js` ran once: **93/94 passed**, no skips. The existing
  native-panel test at `tests/panel-layout.test.js:303` failed at line 329
  (`null !== 0`); output included delayed QML **Insufficient arguments**.
  The same failure was recorded in the [previous documentation handoff][prior-checks].
  No cause was investigated, fix attempted or test rerun in this evidence slice.
- The final whitespace check is recorded in the signed #11 handoff; it includes
  this untracked file as well as `git diff --check`.

No new tests, implementation changes, live shell reload, Bluetooth, pairing,
package, systemd or WirePlumber actions. Native QML fixtures invoked by the
required Node command are automated checks, not physical-device acceptance.
Historical automated/feature QA above is provenance, not a new hardware run.

[issue]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11
[pdr]: ../decisions/20261218-PDR-notification-preview-limitation.md
[dep7]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/7#issuecomment-6222746037
[dep8]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/8#issuecomment-6690411058
[dep13]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/13#issuecomment-7105119763
[dep35]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/35#issuecomment-7411151574
[authorization]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7382755069
[plan]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7382812216
[candidate-b]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7411291440
[reset]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7382913473
[notice]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7382998871
[pairing]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7383180661
[initial]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7383390751
[restarts]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7383537719
[pause]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7383589826
[lock-states]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7408586268
[phone]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7408644625
[never]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7408773886
[never-comparison]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7408875321
[always]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7408968593
[removed]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7409054307
[suspend]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7409468482
[reboot]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7409593700
[bluez]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7409662010
[adapter]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7409768484
[device-removal]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7409868627
[package-removal]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7410666679
[install-deferred]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7410723301
[install]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843053985
[install-ready]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843091026
[install-delivery]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843270087
[keyboard]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843295306
[daily-use]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843384758
[microphone]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843493785
[cancel]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843545700
[retry]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843687797
[never-decision]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843739913
[disable]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-6218668704
[prior-checks]: https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843809277
