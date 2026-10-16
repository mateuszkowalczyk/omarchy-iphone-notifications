# Local daemon package

Temporary baseline: `ancs-bridge` **0.1.0-2**, machine API **v1**, source commit
`c4544e07060245f939f0a2fc0dbe18de10be2ba4`. Issue #13 must select/revalidate the
release revision. This recipe builds from source; it is not an AUR dependency or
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

Run each step separately and stop on any error. Choose a fresh directory:

```sh
git clone --no-checkout https://github.com/mateuszkowalczyk/ancs-bridge.git ancs-bridge-build
cd ancs-bridge-build
git checkout --detach 9063449e9d0da31df9b5c4860308d8ffcbaebd85
less PKGBUILD
```

Review the entire recipe (including all functions and its exact source pin and
checksum), then quit `less` with **q**. Only if you accept it, run separately:

```sh
makepkg --syncdeps --install
```

Do not blindly paste an entire script: PKGBUILDs are executable shell code.
The exact [recipe commit](https://github.com/mateuszkowalczyk/ancs-bridge/blob/9063449e9d0da31df9b5c4860308d8ffcbaebd85/PKGBUILD)
is `9063449e9d0da31df9b5c4860308d8ffcbaebd85`, distinct from the daemon source
commit. Both pins are immutable inputs; neither follows a moving branch.
The public clone needs no plugin-repository credentials. The daemon source
itself is pinned to the full commit above.
For updates, review a newer approved recipe and rebuild manually.

Pacman owns `/usr/bin/ancs-bridge`, its MIT license and
`/usr/lib/systemd/user/ancs-bridge.service`. There is no install hook; package
installation never pairs a phone, enables/starts the user service, or changes
audio policy. Return to setup: version/API checks detect the installation,
then diagnostics lead to pairing preparation. Failed/incomplete installation
stays on the install step; incompatible API gives Retry/Cancel, not success.
Cancelling the wizard does not cancel or undo a user-managed terminal build.

You can verify ownership and API without pairing:

```sh
pacman -Qo /usr/bin/ancs-bridge /usr/lib/systemd/user/ancs-bridge.service
ancs-bridge version
```

Use the plugin's confirmed integration cleanup before later package removal;
see the [root README](../README.md). The plugin cannot verify success of package-manager prompts.
See [package-removal validation](validation/package-removal.md) for matching
package identity, disposable removal evidence and remaining hardware checks.

Exact disposable build/install evidence and remaining limitations are recorded in
[local-package validation](validation/local-package.md).
