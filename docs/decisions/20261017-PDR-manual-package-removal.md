# PDR — User-run narrow package removal after verified cleanup

Status: Accepted
Date: 2026-10-17

## Context

Review of issue #8 found that Omarchy's `pkg drop` wrapper executes
`sudo pacman -Rns --noconfirm`. Recursive dependency removal and skipped
transaction confirmation conflict with the approved narrow removal boundary.
The human selected option 1 in issue #8 on 2026-10-17.

## Decision

After verified daemon cleanup for `Remove device & service`, open a plain
visible terminal and offer the copyable instruction `sudo pacman -R ancs-bridge`.
The user reviews and runs it manually; pacman retains ordinary transaction
confirmation. The plugin does not execute sudo, launch a package transaction,
control the terminal session, or claim package removal succeeded.

Device-only removal and daemon-owned cleanup remain unchanged. Package-removal
guidance/terminal handoff requires validated unconfigured, inactive, disabled
state. Failure to open the terminal cannot undo verified integration cleanup.
Retain retry selection, operation exclusion, keyboard access, iPhone-side
forgetting guidance, and the distinction from separate plugin removal.

This supersedes the automatic package-command terminal handoff in the
20260829 integration-removal PDR. Displayed user-run sudo instructions are
permitted; plugin-executed privilege escalation remains forbidden.

## Consequences

- Package removal is an explicit user-run step, analogous to local installation.
- No recursive cleanup flags or `--noconfirm` are used in the delivered removal
  instruction; normal pacman dependency checks remain enabled.
- Test the actual instruction and launch boundary, not a substitute transaction.
- This decision does not authorize host mutation or waive physical-device and
  interactive acceptance checks.

## Alternatives considered

- Retaining `omarchy pkg drop` fails the narrow, interactive transaction boundary.
- Automatically executing a privileged package command was not selected.
