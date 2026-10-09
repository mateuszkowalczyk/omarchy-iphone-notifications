# ADR — Update Zen Handoff workflow

Status: Accepted
Date: 2026-10-09

## Context

The human requested applying the latest Zen Handoff commit to the parent-folder
OpenCode setup and all four existing project clones. The original migration is
recorded in [the migration ADR](20260930-ADR-zen-handoff.md).

## Decision

Adopt upstream commit `6652cc6d96b918ca011ceee7d475976888815412` for shared
instructions, role files, decision templates, the Bash polling script, and the
human request issue form. Preserve project-specific constraints and documentation.

Role sessions start their autonomous loops immediately when explicitly launched.
All roles ignore `status:triage`; the human approves requests by replacing it
with `status:ready` while retaining `role:coordinator`. Polling uses the upstream
script at its default 60-second interval with a reused session-local snapshot
outside the repository. Comments use substantive content, outcome fields where
needed, and a supervising-role signature. Native dependencies are checked before
work proceeds.

Keep the launcher and configuration guide in the clones' parent folder, preserving
the configured per-role models and reasoning variants. Updating this setup does
not itself launch agents or authorize processing unrelated issues.

## Consequences

- Add the missing `status:triage` GitHub label without changing existing labels.
- Publish the installed issue form through normal review/merge before it can
  appear in GitHub's default-branch issue chooser.
- The existing clones remain on `zen-handoff`; remote `master` still contains
  PMD. This update does not independently authorize merging that migration.
- Application behavior, daemon boundaries, and product/security decisions are
  unchanged. Restart role sessions after publishing the updated instructions.

## Provenance

- Explicit human update request on 2026-10-09.
- [Upstream update](https://github.com/mateuszkowalczyk/zen-handoff/commit/6652cc6d96b918ca011ceee7d475976888815412).
