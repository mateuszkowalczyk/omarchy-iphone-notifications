# Local package validation — 2026-10-16

Test candidate: this directory's PKGBUILD, package `ancs-bridge 0.1.0-1` for
`x86_64`, source commit `c4544e07060245f939f0a2fc0dbe18de10be2ba4`, API v1.
This is implementation evidence, not release/hardware approval; issue #13 still
owns the pre-release daemon update.

## Disposable Arch build and install

Used the official Arch bootstrap from
`https://geo.mirror.pkgbuild.com/iso/latest/archlinux-bootstrap-x86_64.tar.zst`,
extracted under `/tmp/opencode/issue7-sandbox/`. All package operations ran in
Bubblewrap user/PID/IPC namespaces rooted in that disposable filesystem, with a
private `/dev`, `/proc`, no host D-Bus or systemd sockets, and only DNS/network
access for downloads. Host packages, pairing, Bluetooth and audio state were not
changed. Docker was unavailable to the current user; an attempted root overlay
was unsupported, so the isolated bootstrap filesystem was used instead.

- Installed build/runtime prerequisites inside that root: `base-devel`, `git`,
  `rust`, `pkgconf`, `bluez`, `dbus`, `wireplumber`. Rust was `1.99.0`
  (`1:1.99.0-3`); pacman was `7.1.0` / libalpm `16.0.1`.
- Ran `makepkg --syncdeps --noconfirm` as namespace UID 1000 with a copy of the
  candidate recipe. Source checksum verification passed. Locked fetch, offline
  release build, offline tests, fakeroot staging and package creation passed.
  Upstream tests: 93 passed, two operator-gated hardware tests ignored. The
  upstream `bluer 0.17.3` dependency emitted a future-Rust compatibility warning.
- Ran `pacman -U --noconfirm /build/ancs-bridge-0.1.0-1-x86_64.pkg.tar.zst` as
  namespace root in the same disposable Arch filesystem. Dependency resolution,
  integrity, conflicts and installation passed. This separates makepkg's
  `--install` privilege phase for rootless testing; it does **not** validate a
  real terminal password prompt or an AUR/helper workflow.
- `pacman -Qo /usr/bin/ancs-bridge /usr/lib/systemd/user/ancs-bridge.service`
  reported both files owned by `ancs-bridge 0.1.0-1`.
- `ancs-bridge version` returned `{"apiVersion":1,"version":"0.1.0"}`.
  `ancs-bridge status` returned validated `unconfigured` metadata.
- Archive inspection showed only package metadata, daemon executable, license
  and user unit; no `.INSTALL` hook. The global user unit remained `disabled`,
  with no enablement link or daemon configuration created. No service was run.
- Built package SHA-256:
  `4293b801c7a10d7775a6cf70ae107ff10b9e4b36d300720bdde22097141112f7`.
  This identifies this test artifact only; the plugin does not distribute it or
  promise reproducible binary hashes.

Arch bootstrap prerequisite hooks warned about unavailable service managers and
unmapped system-account ownership in the single-UID namespace. These were
limited to the disposable root; the candidate package installation had no errors.

## Plugin checks

- `node --test tests/*.test.js`: 43/43 passed; covers pin/checksum, inert package recipe,
  review-only clipboard steps, fixed blank-terminal launch, failed/incomplete
  install polling, malformed/incompatible API, retry, cancellation/cleanup,
  post-install diagnostics, and no implicit pairing/production start.
- `bash -n` passed for the PKGBUILD and actual clipboard instructions. The
  clipboard intentionally includes the build command only in a comment: even
  pasting all the text does not build before review. The user types the build
  command separately, as explained in the panel and README.
- `qmllint Panel.qml Service.qml` and `git diff --check` passed.
- Quickshell loaded the real Panel with native Omarchy Ui/Commons components
  and an inert install-state service fixture in a namespace with host filesystem
  read-only and no D-Bus/services. The live Wayland socket was used only for
  component instantiation (offscreen mode cannot load PanelWindow). It reported
  `setupVisible: true`, `setupStep: install`, three keyboard actions; no package
  or clipboard action was activated. Expected fixture/missing-D-Bus warnings
  were observed. This is smoke loading, not full visual/focus/hardware QA.

## Blocking distribution-access finding

A final clean-environment test of the copyable GitHub clone failed before recipe
review: `fatal: could not read Username for 'https://github.com': No such device
or address`. GitHub reports this plugin repository as **PRIVATE**; an anonymous
request to its page returns HTTP 404. The external daemon repository is public,
so the pinned source download and disposable build/install above succeeded.

The implementation is therefore **not ready for review/acceptance** as a general
end-user distribution path. Merging the recipe does not resolve repository
access. Coordinator must resolve how users will access this GitHub-hosted recipe
without the Builder changing repository visibility, introducing a new hosting
location, or silently requiring private-repository credentials. No host GitHub
credentials were copied into the disposable environment, and no repository
visibility or authentication policy was changed.

The current clone instructions also refer to the default branch after this
change is merged; before merge the recipe exists only on the task branch.
Recipe inspection and build/install were tested on the candidate copy, not
falsely attributed to a working anonymous GitHub clone. Full user-terminal
clipboard/password and live wizard/pairing acceptance remain unverified.
