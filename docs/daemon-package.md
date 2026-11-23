# Local daemon package

Required daemon: `ancs-bridge` **0.2.0**, machine API **1**. The reviewed Arch
package is **0.2.0-1**, with daemon source commit
`7cfbe8ba8a0efe7ce7f11c59ec5768299beff9ab` (including the fresh-pairing fix).
This recipe builds from source; it is not an AUR dependency or
a prebuilt binary repository. The canonical recipe lives in the public
[`ancs-bridge` repository](https://github.com/mateuszkowalczyk/ancs-bridge);
there is no duplicate recipe in this plugin repository.

On Arch/Omarchy, prerequisites are `base-devel`, `git`, `rust` (provides cargo)
and `pkgconf`, plus `less` for recipe review. Install missing prerequisites using your normal package manager
in a terminal. Run makepkg as your ordinary user, never as root. It downloads
the checksummed source and locked Cargo dependencies; network access and build
time/disk space are required. `--syncdeps --install` asks pacman to install
missing dependencies and the resulting package, with an explicit privilege
prompt in your terminal.

**Rolling Arch build is blocked:** the reviewed recipe failed with Rust 1.100.0
in its locked `bluer 0.17.3` dependency. See the
[validation record](validation/local-package-0.2.0.md).
Do not downgrade the host toolchain for this package.

Run each step separately and stop on any error. Choose a fresh directory:

```sh
git clone --no-checkout https://github.com/mateuszkowalczyk/ancs-bridge.git ancs-bridge-build
cd ancs-bridge-build
git checkout --detach 2c61b5ef421366892e10046411dc34af18fd182c
less PKGBUILD
```

Review the entire recipe (including all functions and its exact source pin and
checksum), then quit `less` with **q**. Only if you accept it, run separately:

```sh
makepkg --syncdeps --install
```

Do not blindly paste an entire script: PKGBUILDs are executable shell code.
The exact [recipe commit](https://github.com/mateuszkowalczyk/ancs-bridge/blob/2c61b5ef421366892e10046411dc34af18fd182c/PKGBUILD)
is `2c61b5ef421366892e10046411dc34af18fd182c`, distinct from the daemon source
commit. Both pins are immutable inputs; neither follows a moving branch.
The public clone needs no plugin-repository credentials. The daemon source
itself is pinned to the full commit above.

Pacman owns `/usr/bin/ancs-bridge`, its MIT license and
`/usr/lib/systemd/user/ancs-bridge.service`. There is no install hook; package
installation never pairs a phone, enables/starts the user service, or changes
audio policy. The panel detects the installed daemon with version/API checks.
An unconfigured install continues to diagnostics and pairing preparation; an
existing configuration returns to the dashboard. Missing or incompatible
versions stay on the review/build step and cannot start pairing.
Cancelling the wizard does not cancel or undo a user-managed terminal build.

## Upgrade in place

Review and build the same pinned recipe over your earlier installation. If the
user service was running, restart it manually after installation so it runs
the new executable:

```sh
systemctl --user restart ancs-bridge.service
```

The panel does not restart it for you. If the service was stopped, leave it
stopped until you want it running. Do not forget your phone, run setup/repair,
or migrate the saved configuration just to upgrade.

## Verification and removal

You can verify ownership and API without pairing:

```sh
pacman -Qo /usr/bin/ancs-bridge /usr/lib/systemd/user/ancs-bridge.service
ancs-bridge version
```

Use the plugin's confirmed integration cleanup before later package removal;
see the [root README](../README.md). The plugin cannot verify success of package-manager prompts.
See the [disposable Arch validation record](validation/local-package-0.2.0.md)
for this exact recipe. The [previous package validation](validation/local-package.md)
and [removal validation](validation/package-removal.md) concern the earlier
0.1.0-2 package.
