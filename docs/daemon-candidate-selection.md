# Daemon candidate selection for issue #13

Research date: 2026-10-16. This is evidence for a pending decision, **not** an
accepted ADR, a changed dependency contract, or release approval.

## Result and recommendation

There is no newer stable upstream release than `v0.1.0`. GitHub's releases API
lists only that non-draft, non-prerelease release (published 2026-08-21), and the
tags API lists only `v0.1.0`, resolving to
`150e33fc5d0b18ed404ecc8245b8e5e8c6d2fb61`. Its `target_commitish: master`
is release metadata, not permission to build today's master.

That tag predates the temporary baseline
`c4544e07060245f939f0a2fc0dbe18de10be2ba4`. Selecting it would be a rollback,
not the requested update. Do not change any pin yet.

Recommended path: obtain an upstream stable release containing the current
daemon fixes, then repeat selection against its exact tagged commit and seek
human approval before updating the recipe/plugin. If an unreleased revision is
acceptable instead, that requires an explicit human decision changing the
stable-release requirement as well as approving the exact source revision.
The bounded alternative to assess is
`78285037ab743b3d0c596f0933bedeb9f81fb284`, the latest daemon-code commit in
the inspected history. It is **not** a stable release or approved candidate.

Observed upstream master was `12e94a536c7808dff90c8e3345ec37f4e204241b`.
Its changes after `78285037` are the reviewed temporary-baseline packaging
commit `9063449e9d0da31df9b5c4860308d8ffcbaebd85` and its merge. The public
recipe still builds `c4544e0`, not master or `78285037`.

## Compatibility comparison

| Area | Released tag versus temporary baseline | Unreleased `78285037` versus temporary baseline |
| --- | --- | --- |
| Version/API | Both report package `0.1.0`, API 1 | Still `0.1.0`, API 1; no new version identifier |
| Setup confirmation | Tag emits `requestId` and requires `confirm` with matching `requestId` and `accept`; baseline removes IDs and uses separate `confirm`/`reject` commands | Same simplified protocol as baseline; `src/machine.rs` and `src/setup/mod.rs` unchanged |
| Plugin protocol support | `Contract.parseSetupEvent` accepts either form; `Commands.setupResponse` selects the matching response form | Existing simplified response path applies unchanged |
| Runtime status | Same status fields/states; tag lacks later live-name behavior | Live BlueZ alias/name with configured-name fallback; display name no longer participates in stale identity matching; address remains identity |
| Recovery | Tag lacks post-baseline recovery fixes too | Passive BlueZ-session/registration refresh on bounded startup stalls and repeated subscription failures; explicit notification quiescence and advertisement-release checks during setup cleanup |
| Missing pairing | No later absent-device classification fix | Absent configured BlueZ identity becomes `configured-device-not-bonded`, enabling the plugin's existing narrowly gated reset path |
| Ownership/lifecycle | Daemon owns setup, audio policy, forwarding, config and teardown | Same ownership; no plugin-owned ANCS, config, audio or pairing implementation needed |

API version alone is not proof of identical behavior: the baseline commit
intentionally changed setup semantics without incrementing API 1. Although the
current plugin supports the older request-ID form, fixture acceptance is **not**
evidence that rolling back to the older stable tag meets the complete product
requirements. Neither rollback nor an unreleased-source substitution is selected.

The unreleased changes appear aligned with already-approved live metadata,
passive recovery, missing-pairing reset, and cleanup requirements. They still
change operational behavior and need exact-candidate review and hardware
validation. In particular, validate registration refresh/backoff, no generic
Connect attempts, cancellation/cleanup latency, production/setup exclusion,
and missing-bond eligibility. This research does not decide a new behavior,
security policy, architecture, or migration strategy.

All three revisions identify themselves as `0.1.0`/API 1. The plugin's current
version check cannot establish exact source identity. An eventual update must
record the reviewed recipe revision, source commit/checksum, package version,
and build/install evidence separately rather than treating version detection
as source attestation. Package-version selection remains pending.

## Checks performed

- Read the complete issue #13 history and native dependency #7: completed,
  independently reviewed and merged; the approved current step is selection
  analysis only, with pin/contract changes gated on human approval.
- Read upstream `AGENTS.md`, canonical machine API, setup command parser,
  status implementation, and the relevant source/history differences. Upstream
  was cloned for read-only inspection; no daemon repository change was made.
- Queried `gh api repos/mateuszkowalczyk/ancs-bridge/releases` and `/tags`.
  Resolved exact commits from Git history, not a moving source URL.
- For each of the three exact source revisions above, read all 11 upstream
  `tests/fixtures/machine-api-v1` files using `git show <sha>:<path>` and passed
  them through this plugin's version/status/doctor/setup parsers. All accepted;
  each revision contained 30 setup/error records and two confirmation variants.
  For both confirmation variants, checked that `Commands.setupResponse` emits
  the matching confirm/reject wire objects. This is fixture-level validation,
  not execution against a daemon or a complete protocol/hardware test.
- `node --test tests/*.test.js`: 43 passed, 0 failed.
- `git diff --check`: passed.

No package was built or installed for an unapproved replacement. No host
package, Bluetooth, pairing, systemd, or WirePlumber state was mutated. No
source/version pin, plugin contract, fixture, or test was changed.

## Required next decision and remaining gates

Coordinator should obtain and persist a human decision: wait for a newer stable
release (recommended), or explicitly allow and approve an exact unreleased
revision for subsequent implementation. Do not mark issue #13 delivered from
this analysis.

After approval, update the public PKGBUILD and matching metadata and the plugin's
reviewed recipe/contract/docs as required. Build and inspect that exact package
in disposable Arch, verify package/daemon version and machine API plus pacman
ownership, rerun automated/direct checks, and obtain independent complete-diff
review. Final hardware acceptance and security/privacy review must use that
resulting candidate; prior baseline validation is not a substitute.

## Evidence references

- [Issue #13](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/13)
- [Stable release](https://github.com/mateuszkowalczyk/ancs-bridge/releases/tag/v0.1.0)
- [Exact stable source](https://github.com/mateuszkowalczyk/ancs-bridge/tree/150e33fc5d0b18ed404ecc8245b8e5e8c6d2fb61)
- [Baseline setup change](https://github.com/mateuszkowalczyk/ancs-bridge/commit/c4544e07060245f939f0a2fc0dbe18de10be2ba4)
- [Live device name](https://github.com/mateuszkowalczyk/ancs-bridge/commit/0826e003ac14142fddf75e51db8ef357fab1673b)
- [Passive recovery and cleanup](https://github.com/mateuszkowalczyk/ancs-bridge/commit/c5b9df3e2d018d2d441071c5a3ad3190f806d987)
- [Missing-device classification](https://github.com/mateuszkowalczyk/ancs-bridge/commit/78285037ab743b3d0c596f0933bedeb9f81fb284)
- [Reviewed baseline recipe](https://github.com/mateuszkowalczyk/ancs-bridge/tree/9063449e9d0da31df9b5c4860308d8ffcbaebd85)
