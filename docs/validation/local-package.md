# Public local-package validation — 2026-10-16

## Exact candidate

- Public repository: `mateuszkowalczyk/ancs-bridge`.
- Recipe branch: `issue-7-pinned-pkgbuild`, commit
  `9063449e9d0da31df9b5c4860308d8ffcbaebd85`.
- Package: **ancs-bridge 0.1.0-2**, x86_64, machine API v1.
- Daemon source: `c4544e07060245f939f0a2fc0dbe18de10be2ba4`.
- Source SHA-256:
  `df3361c020b40c9650f2f3b3d24afc7df79b95a5da5963cc1c258dfa47150183`.
- Built package SHA-256:
  `65ecd919620b3fefe2bea3ac822f03c36fdc19e24ba6a6032cd68076275c5624`.

The recipe and daemon source are separate immutable inputs. `pkgrel=2` allows
pacman to distinguish this source-pin correction from the older 0.1.0-1 recipe;
the daemon version remains 0.1.0. No daemon source, release tag, or default branch
was changed. Upstream changes are limited to PKGBUILD, matching .SRCINFO, and
their packaging regression test. No duplicate recipe is maintained here.
This is implementation evidence, not independent review or release approval;
issue #13 still owns the pre-release daemon revision update.

## Anonymous download, build and installation

Used the official Arch bootstrap from
`https://geo.mirror.pkgbuild.com/iso/latest/archlinux-bootstrap-x86_64.tar.zst`,
under `/tmp/opencode/issue7-sandbox/`. All package operations ran in Bubblewrap
user/PID/IPC namespaces rooted in that disposable filesystem with private
`/dev`/`/proc`, no host D-Bus or systemd sockets. Network/DNS access was allowed
only for downloads; no host credentials were copied. Host package, Bluetooth,
pairing, service and WirePlumber state were not changed.

The root had `base-devel`, `git`, `rust`, `pkgconf`, `bluez`, `dbus` and
`wireplumber`; Rust was 1.99.0 (`1:1.99.0-3`), pacman 7.1.0/libalpm 16.0.1.

1. Extracted the actual `Commands.INSTALL_INSTRUCTIONS` and ran it as namespace
   UID 1000, replacing only interactive `less PKGBUILD` with `cat PKGBUILD` for
   automated inspection. Anonymous HTTPS clone and detached checkout of the
   **exact public recipe commit** passed with `GIT_TERMINAL_PROMPT=0` and an
   empty HOME. The former private-plugin-repository access blocker is resolved.
   This test uses no authenticated clone and no private plugin download.
2. Confirmed `git rev-parse HEAD` equals the recipe commit, and generated
   `makepkg --printsrcinfo` exactly matches committed `.SRCINFO`.
3. Explicitly ran `makepkg --cleanbuild --syncdeps --noconfirm` after inspection.
   Source checksum, locked dependency fetch, offline release build/tests,
   fakeroot staging and package creation passed. Upstream source tests: **93
   passed, two hardware tests ignored**. `bluer 0.17.3` emits a future-Rust
   compatibility warning. This is a fresh checkout/build, not a copied recipe.
4. Removed the prior test package inside the namespace, then installed the new
   artifact with namespace-root `pacman -U --noconfirm`. Integrity, dependency,
   file-conflict and installation checks passed. Splitting makepkg's build and
   privilege phases accommodates rootless testing; a real password prompt and
   interactive `--install` flow remain unverified.
5. `pacman -Qo /usr/bin/ancs-bridge
   /usr/lib/systemd/user/ancs-bridge.service` reports ownership by
   **ancs-bridge 0.1.0-2**. Package contents are only package metadata, the daemon
   binary, MIT license and user unit, with no `.INSTALL` hook.
6. Installed `ancs-bridge version` returns
   `{"apiVersion":1,"version":"0.1.0"}`; `status` returns valid `unconfigured`
   metadata. Global user-unit enablement remains `disabled`; no service was run
   and no configuration/enablement link was created. Standard pacman systemd
   reload hooks correctly skipped the unbooted disposable root.

The upstream repository's changed packaging tests also ran against its current
branch, not merely the older pinned source: `cargo test --test service_packaging
--locked --frozen --offline`, **4/4 passed**, including generated `.SRCINFO`
comparison. An initial read-only candidate mount prevented makepkg's writable
BUILDDIR check; rerunning with only the disposable candidate directory writable
passed. No application-source change or behavioral simplification was needed.

## Plugin validation

- `node --test tests/*.test.js`: **43/43 passed**. Covers public recipe pin and
  absence of duplicate recipe, review-only clipboard commands, fixed blank
  terminal launch, failed/incomplete installation, malformed/incompatible API,
  retry, cancellation/process cleanup, compatible post-install diagnostics and
  no implicit pairing/production start. Controller tests use the actual service
  methods with inert timers/processes; no host commands run.
- `bash -n` passed for the public PKGBUILD and actual clipboard text. The copied
  build command is a comment: pasting all the text cannot build before review.
- `qmllint Panel.qml Service.qml` and `git diff --check` passed.
- Quickshell loaded the real Panel with native Omarchy Ui/Commons components and
  an inert install-state service fixture. It reported `setupVisible=true`,
  `setupStep=install` and three keyboard actions.
  No button activation or full layout/focus assertion was performed.
  Host filesystem was read-only; only the disposable fixture/cache and Wayland
  socket were available, with no D-Bus/services and no package/clipboard action
  activated. Expected fixture/missing-D-Bus warnings were observed.

Remaining limitations: this is smoke loading, not full visual/focus, clipboard,
password or live wizard/physical-iPhone QA. Independent Reviewer must inspect
both repository diffs before acceptance. The temporary daemon baseline is not
release approval.
