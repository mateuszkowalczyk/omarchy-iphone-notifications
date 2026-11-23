# Disposable Arch package validation — 2026-11-23

## Exact candidate

- [Human approval in #13](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/13#issuecomment-7098677492).
- Public `ancs-bridge` [v0.2.0 recipe](https://github.com/mateuszkowalczyk/ancs-bridge/blob/2c61b5ef421366892e10046411dc34af18fd182c/PKGBUILD): `2c61b5ef421366892e10046411dc34af18fd182c`.
- Packed source: `7cfbe8ba8a0efe7ce7f11c59ec5768299beff9ab` (the recipe commit's parent, including the fresh-pairing fix).
- Recipe source SHA-256: `139c067bce91457fd630cc1649fbf54ccdf533b71f38646f12ddb7af87b78306`.
- Plugin baseline: [#21 merge](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/pull/21) `be009adb3dfefb984f9ba687023236d16559a927`.

## Disposable environment

Booted the official [Arch 2026.11.01 x86_64 live ISO][iso] with a volatile
filesystem in unprivileged, software-emulated QEMU. Before boot, GnuPG verified
the [detached ISO signature][iso-signature] against the installed Arch
distribution keyring in a temporary key directory. The fully trusted signer
fingerprint was `3E80CA1A8B89F69CBA57D98A76A5EF9054449A5C`; the ISO SHA-256
was `01bcdcf01af2f7d58f2794899c834770d25c9bfc945bd092b32bb66672a4a216`.

[iso]: https://geo.mirror.pkgbuild.com/iso/2026.11.01/archlinux-2026.11.01-x86_64.iso
[iso-signature]: https://geo.mirror.pkgbuild.com/iso/2026.11.01/archlinux-2026.11.01-x86_64.iso.sig

The guest had no host filesystem shares, credentials, package database,
session buses, or device passthrough. Its restricted virtual network could
reach only an allowlisted public HTTPS download relay. Package operations used
only the guest's filesystem and Arch package-signature checks; the guest started
without `ancs-bridge`. No host package, Bluetooth, pairing, systemd, or
WirePlumber state was changed.

## Rolling Arch: did not build

The guest synchronized and installed `base-devel`, `git`, `rust`, `pkgconf`,
`bluez`, `dbus`, and `wireplumber` from the official Arch mirror. Observed build
tools were pacman `7.1.0.r9.g54d9411-4`, Arch keyring `20260909-1`, Rust and Cargo
`1.100.0` (Arch package `1:1.100.0-1`), and pkgconf `3.0.11-1`. An unrelated
upgrade hook could not mark the deliberately masked guest `sshd` for restart;
the dependency transaction completed.

The guest's unprivileged build user (UID 1000) cloned the public daemon
repository anonymously with an empty home directory and detached at the exact
recipe commit. The checked-out PKGBUILD matched the committed file; its full
source pin and checksum matched the approved inputs, and `makepkg --printsrcinfo`
matched the committed `.SRCINFO`.
`makepkg --verifysource` and a separate SHA-256 check passed for the source
archive. `makepkg --cleanbuild --syncdeps --noconfirm --log` fetched the locked
dependencies, then failed in the offline release build. Rust `1.100.0`
reported 12 `E0277` errors in locked dependency `bluer 0.17.3`, including
`the trait bound !: ReadAll is not satisfied` in `src/monitor.rs:405`.
The compiler pointed to [Rust issue #148922](https://github.com/rust-lang/rust/issues/148922)
as a possible type-inference explanation. `makepkg` exited `4` in `build()`;
no package was produced, installed, or inspected on rolling Arch.

## Arch Linux Archive diagnostic

A fresh VM booted the same signed ISO and synchronized to the official
[2026-11-01 Arch Linux Archive snapshot](https://archive.archlinux.org/repos/2026/11/01/).
The snapshot supplied signed Rust `1:1.99.1-1` (Rust/Cargo `1.99.1`), pkgconf
`3.0.10-1`, BlueZ `5.87-2`, D-Bus `1.16.2-2`, and WirePlumber `0.5.18-1`.
The exact recipe checkout, `.SRCINFO` comparison, and source archive checksum
passed again. Neither recipe nor source was altered. The two package sets
differ beyond Rust; this comparison does not isolate the compiler change as
the sole cause or validate a host toolchain downgrade.

The unchanged recipe's locked dependency fetch, offline release build and
tests, and fakeroot packaging passed. Upstream tests: **116 passed, 2
hardware cases ignored**. A live-ISO kernel-image hook reported that its
input was unavailable during snapshot synchronization; that did not stop
the dependency transaction or candidate build.

- Built `ancs-bridge-0.2.0-1-x86_64.pkg.tar.zst`. The tested artifact's SHA-256
  was `55d09a20f230fa2d65956b67cb1c75f6666bfb85251e242090385ef664772f37`.
- `pacman -Qip` and archive inspection found only the executable, MIT license,
  user unit, and normal package metadata; no install script was present.
- Guest-root `pacman -U --noconfirm` installed that locally built artifact;
  `pacman -Q ancs-bridge` returned `ancs-bridge 0.2.0-1`.
- `pacman -Qo` showed that package owned `/usr/bin/ancs-bridge`,
  `/usr/lib/systemd/user/ancs-bridge.service`, and
  `/usr/share/licenses/ancs-bridge/LICENSE`. `pacman -Qkk ancs-bridge`
  reported 11 total entries and zero altered.
- Installed `/usr/bin/ancs-bridge version` returned
  `{"apiVersion":1,"version":"0.2.0"}`. The global user-unit state was
  `disabled`; the daemon service was not started.

The archived build is diagnostic only. The locally built package was unsigned
as in the documented `makepkg` workflow; Arch dependencies still required
trusted signatures. No package binary or guest setup was retained in the
repository.

## Release decision

The documented ordinary rolling-Arch build remains blocked. Prefer a reviewed
upstream compatibility fix, explicit approval of the resulting exact recipe
and source pins, and a fresh rolling-Arch build/install validation. Making an
isolated dated build environment the supported workflow is a separate product
decision; this diagnostic does not authorize that change.

The ordinary interactive privilege prompt, physical-iPhone pairing and
existing-bond upgrade, and the security/privacy and marketplace gates were
not exercised by this package validation.
