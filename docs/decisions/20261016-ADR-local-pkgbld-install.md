# ADR — Build the daemon from a reviewed local PKGBUILD

Status: Accepted
Date: 2026-10-16

## Context

The setup wizard needs an installation path that produces a pacman-managed
`ancs-bridge` package without depending on AUR publication. The user wants to
review the package recipe and build locally rather than trust a prebuilt binary
or configure a third-party pacman repository. The plugin must remain source-only
and must not run package installation or acquire privileges itself.

## Decision

Use a reviewable GitHub-hosted PKGBUILD that users build and install locally
with `makepkg` from a visible terminal. The setup wizard will provide concise,
copyable instructions; the user explicitly reviews and runs them. The package is
tracked by pacman, and the plugin detects completion through its existing daemon
version/API checks.

For the implementation/test baseline, pin the daemon source to reviewed commit
`c4544e0`, machine API v1, package version `0.1.0`. This is a temporary baseline,
not the release pin. A separate pre-release task must select and review the then-
current compatible daemon revision, update the recipe and plugin contract as
needed, and rerun affected acceptance checks.

Do not use AUR publication, a prebuilt GitHub package/repository, a moving branch,
an unmanaged cargo install, or a plugin-bundled daemon for this workflow. The
implementation task must keep the recipe reviewable and must not silently modify
the external daemon repository.

On 2026-10-16, after implementation confirmed that this plugin repository is
private and its recipe cannot be cloned by intended unauthenticated users, the
human approved updating the existing PKGBUILD in the public
[`ancs-bridge` repository](https://github.com/mateuszkowalczyk/ancs-bridge) to
build the exact already-approved `c4544e0` source baseline. That repository is
the canonical public home for this daemon's recipe; this approval supersedes the
earlier no-external-repository-change constraint for the packaging recipe only.
It does not authorize changes to daemon source, a moving source pin, or a change
to the temporary version/API baseline.

On 2026-10-17, the human selected waiting for a newer stable upstream release
in issue #13 rather than adopting unreleased revision `78285037`. Keep the
temporary baseline unchanged until a newer compatible stable release exists
and its exact revision receives human approval. Issue #13 remains a release
blocker; waiting does not waive the pre-release update or validation gates.

On 2026-11-23 the human approved the
[exact 0.2.0 recipe and source](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/13#issuecomment-7098677492).
Recipe commit `2c61b5ef421366892e10046411dc34af18fd182c` produces Arch package
`0.2.0-1` from source `7cfbe8ba8a0efe7ce7f11c59ec5768299beff9ab` (machine API
1). The widget requires that version/API. The recipe failed on rolling Arch;
see [#13's diagnostic record](../validation/local-package-0.2.0.md).

The human then [approved retaining rolling Arch and replacing both exact
pins](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/13#issuecomment-7104225809).
Recipe `2eb58959d155f14677d49a656f5665a7ac3cebd0` builds package `0.2.0-2`
from source `e19e2869441646d72f3a4090270e98e4cf368fc6`. The installation workflow
and daemon `0.2.0` / API `1` requirement are unchanged. See [rolling Arch
validation for the replacement](../validation/local-package-0.2.0-2.md).

## Consequences

- Users need the daemon's build prerequisites and build the package locally.
- Updates require reviewing and rebuilding a newer pinned recipe; no repository
  database or package-signing-key bootstrap is introduced.
- Pacman tracks installation and supports ordinary package removal.
- The plugin remains source-only; it neither runs the PKGBUILD nor controls the
  package manager, and it claims success only after daemon version/API checks.
- The reviewed package recipe is publicly accessible beside the daemon source,
  while the plugin repository may remain private. The recipe must be pinned to
  the exact approved daemon commit; a recipe commit and daemon source commit are
  separate reviewable inputs.
- Release cannot use the temporary `0.1.0` pin without completing the separate
  pre-release daemon update and validation.

## Alternatives considered

- A published package artifact installed with `pacman -U` was rejected because
  it asks users to trust a prebuilt release asset and requires manual updates.
- A GitHub-hosted pacman binary repository would provide normal pacman upgrades,
  but requires repository metadata, signing-key trust/bootstrap, and ongoing
  repository maintenance.
- A locally reviewed and built PKGBUILD was selected because it exposes the
  recipe while avoiding a separate binary-repository trust model.
- AUR publication was excluded because the release path must not depend on it.

## Provenance

- Human decision on issue #7, 2026-10-16.
- Human approval on issue #7, 2026-10-16, to update the external daemon
  repository's PKGBUILD for public access while preserving the exact `c4544e0`
  implementation baseline.
- Existing daemon boundary: [ADR — Source-only plugin and daemon contract boundary](20260822-ADR-daemon-boundary.md).
