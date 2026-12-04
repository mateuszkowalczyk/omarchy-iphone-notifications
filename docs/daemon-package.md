# Local daemon package

Required daemon: `ancs-bridge` **0.2.0**, machine API **1**. The reviewed Arch
package is **0.2.0-2**, with daemon source commit
`e19e2869441646d72f3a4090270e98e4cf368fc6`. This package revision fixes the
`0.2.0-1` build failure on rolling Arch without changing the daemon version or API.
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

In the wizard, choose **Copy & open terminal**. Paste and run the copied command
to check out the pinned recipe in a fresh directory and open it for review.
Without the wizard, run these steps in order, stopping on any error:

```sh
git clone --no-checkout https://github.com/mateuszkowalczyk/ancs-bridge.git ancs-bridge-build
cd ancs-bridge-build
git checkout --detach 2eb58959d155f14677d49a656f5665a7ac3cebd0
less PKGBUILD
```

Review the entire recipe (including all functions and its exact source pin and
checksum), then press **q** to quit `less`. Only if you accept the recipe, run
this command in the same terminal:

```sh
makepkg --syncdeps --install
```

Do not blindly paste an entire script: PKGBUILDs are executable shell code.
The exact [recipe commit](https://github.com/mateuszkowalczyk/ancs-bridge/blob/2eb58959d155f14677d49a656f5665a7ac3cebd0/PKGBUILD)
is `2eb58959d155f14677d49a656f5665a7ac3cebd0`, distinct from the daemon source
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

After checking a compatible upgrade with a running service, the panel keeps
this command visible until you choose **Done**.

The panel does not restart it for you. If the service was stopped, leave it
stopped until you want it running. Do not forget your phone, run setup/repair,
or migrate the saved configuration just to upgrade.

## Verification and removal

You can verify the package revision, ownership, and daemon API without pairing:

```sh
pacman -Q ancs-bridge
pacman -Qo /usr/bin/ancs-bridge /usr/lib/systemd/user/ancs-bridge.service
ancs-bridge version
```

Use the plugin's confirmed integration cleanup before later package removal;
see the [root README](../README.md). The plugin cannot verify success of package-manager prompts.
See the [rolling Arch validation record](validation/local-package-0.2.0-2.md)
for this exact recipe and the [0.2.0-1 diagnostic](validation/local-package-0.2.0.md)
for the superseded recipe. The [initial package validation](validation/local-package.md)
and [removal validation](validation/package-removal.md) concern `0.1.0-2`.
