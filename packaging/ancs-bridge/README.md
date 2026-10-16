# Local daemon package

Temporary baseline: `ancs-bridge` **0.1.0-1**, machine API **v1**, source commit
`c4544e07060245f939f0a2fc0dbe18de10be2ba4`. Issue #13 must select/revalidate the
release revision. This recipe builds from source; it is not an AUR dependency or
a prebuilt binary repository.

On Arch/Omarchy, prerequisites are `base-devel`, `git`, `rust` (provides cargo)
and `pkgconf`, plus `less` for recipe review. Install missing prerequisites using your normal package manager
in a terminal. Run makepkg as your ordinary user, never as root. It downloads
the checksummed source and locked Cargo dependencies; network access and build
time/disk space are required. `--syncdeps --install` asks pacman to install
missing dependencies and the resulting package, with an explicit privilege
prompt in your terminal.

Run each step separately and stop on any error. Choose a fresh directory:

```sh
git clone https://github.com/mateuszkowalczyk/omarchy-iphone-notifications.git iphone-notifications-build
cd iphone-notifications-build/packaging/ancs-bridge
less PKGBUILD
```

Review the entire recipe (including all functions and its exact source pin and
checksum), then quit `less` with **q**. Only if you accept it, run separately:

```sh
makepkg --syncdeps --install
```

Do not blindly paste an entire script: PKGBUILDs are executable shell code.
The GitHub checkout supplies the current recipe for review, not an automatic
update mechanism. The daemon source itself is pinned to the full commit above.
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
see the root README. The plugin cannot verify success of package-manager prompts.
