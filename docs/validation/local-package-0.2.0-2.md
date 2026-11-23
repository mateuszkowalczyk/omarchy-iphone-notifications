# Rolling Arch package validation for 0.2.0-2 — 2026-11-23

## Exact candidate

- [Human approval in #13](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/13#issuecomment-7104225809).
- Public [`arch-0.2.0-2` recipe][recipe]: `2eb58959d155f14677d49a656f5665a7ac3cebd0`.
- Packed source: `e19e2869441646d72f3a4090270e98e4cf368fc6`, the recipe commit's
  parent. It retains the fresh-pairing fix and locks `bluer` to `0.17.4`.
- Source archive SHA-256: `41390c4c5c58711c61185956eceb44fb1c639235da8f1de5502f619c3a712e8e`.
- Plugin baseline: `be009adb3dfefb984f9ba687023236d16559a927` (#21); original
  package diagnostic recorded at `5b6297cb2d6c9fe39772783335ea99a4ba131168`.

[recipe]: https://github.com/mateuszkowalczyk/ancs-bridge/blob/2eb58959d155f14677d49a656f5665a7ac3cebd0/PKGBUILD

## Disposable environment

Booted a fresh, volatile x86_64 guest in unprivileged, software-emulated QEMU
11.1.2. The official [Arch 2026.11.01 live ISO][iso] was verified before boot
using its [detached signature][sig] and the installed Arch distribution keyring
in a temporary GnuPG home. The fully trusted signer fingerprint was
`3E80CA1A8B89F69CBA57D98A76A5EF9054449A5C`; the ISO SHA-256 was
`01bcdcf01af2f7d58f2794899c834770d25c9bfc945bd092b32bb66672a4a216`.

[iso]: https://geo.mirror.pkgbuild.com/iso/2026.11.01/archlinux-2026.11.01-x86_64.iso
[sig]: https://geo.mirror.pkgbuild.com/iso/2026.11.01/archlinux-2026.11.01-x86_64.iso.sig

The guest started without `ancs-bridge`. It had no host filesystem shares,
package database, credentials, session buses, or device passthrough. Network
access was limited to an allowlisted public HTTPS download relay. No host
packages, Bluetooth, pairing, systemd, or WirePlumber state were changed.

## Build and installation

The guest synchronized with the official rolling Arch mirror at
`https://geo.mirror.pkgbuild.com` using `pacman -Syu --needed` for
`base-devel`, `git`, `rust`, `pkgconf`, `bluez`, `dbus`, and `wireplumber`.
Repository packages required trusted signatures. Observed versions: pacman
`7.1.0.r9.g54d9411-4`, keyring `20260909-1`, Rust and Cargo `1.100.0` (Arch
package `1:1.100.0-1`), pkgconf `3.0.11-1`, BlueZ `5.88-1`, D-Bus `1.16.4-1`,
and WirePlumber `0.5.19-1`. An unrelated update hook could not mark the
masked guest `sshd` for restart; the dependency transaction completed.

The unprivileged build user (UID 1000) cloned the public repository
anonymously from a fresh home, detached at the approved recipe commit, and
compared the PKGBUILD to the committed file. `makepkg --printsrcinfo` matched
the committed `.SRCINFO`. `makepkg --verifysource` and a separate SHA-256 check
passed for the exact source archive.

`makepkg --cleanbuild --syncdeps --noconfirm --log` ran the unchanged recipe's
locked Cargo fetch, offline release build and tests, and fakeroot packaging
on Rust `1.100.0`. Upstream tests: **116 passed, two physical-device tests
ignored**.

- `pacman -Qip` identified `ancs-bridge 0.2.0-2` for x86_64 with no install
  script. Archive inspection found only the daemon executable, user unit,
  MIT license, and normal package metadata.
- The tested artifact `ancs-bridge-0.2.0-2-x86_64.pkg.tar.zst` had SHA-256
  `e9b227fefdb3470b63726ebee52d829cc02008eb179589a75d190b16e712925c`.
  This identifies that build; it is not a prebuilt release asset.
- Guest-root `pacman -U --noconfirm` installed the locally built artifact.
  `pacman -Q ancs-bridge` returned `ancs-bridge 0.2.0-2`. `pacman -Qo`
  reported that package owned `/usr/bin/ancs-bridge`,
  `/usr/lib/systemd/user/ancs-bridge.service`, and
  `/usr/share/licenses/ancs-bridge/LICENSE`. `pacman -Qkk ancs-bridge`
  reported 11 total files and zero altered.
- Installed `/usr/bin/ancs-bridge version` returned
  `{"apiVersion":1,"version":"0.2.0"}`. Installation left the user unit
  disabled and did not start the service.

The build and install were split to verify the package without an interactive
privilege prompt. The guest and package were discarded. This verifies a clean
rolling-Arch build and install, not the interactive prompt, physical-iPhone
pairing, upgrade with an existing bond, or security/privacy and marketplace
checks.
