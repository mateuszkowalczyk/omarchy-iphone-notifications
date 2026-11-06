# ADR — Adopt single-primary Zen Handoff

Status: Accepted
Date: 2026-11-06

## Context

The human authorized updating this repository's installed Zen Handoff workflow
in [issue #16](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/16).
The prior installation used four role sessions in separate clones, as recorded
in the [migration ADR](20260930-ADR-zen-handoff.md) and
[October update ADR](20261009-ADR-zen-handoff-update.md).

## Decision

Adopt upstream commit `648c5b80d07c139dfa1a67a6743fabcc6f0c83b1` for shared
instructions, Builder/Reviewer roles, model preferences, polling script, decision
templates, and task request form. Merge shared instructions with the existing
project boundaries and validation requirements; preserve upstream artifacts
directly elsewhere. Retain the current product and architecture documents.

Use one persistent human-facing primary agent in one clone. It delegates bounded
implementation to a Builder and each complete-diff review to a fresh independent
Reviewer, manages lifecycle labels, and verifies durable handoffs. A Builder may
remain available for corrections but must be idle during review. No concurrent
subagent editing or branch switching is permitted. Remove the obsolete
Coordinator role file; use `.agents/models.md` for model preferences instead of
static harness-specific role sessions or launchers.

This decision prospectively supersedes the four-role/four-clone workflow,
role-label routing, role-specific signatures, and polling interface in the two
historical ADRs above. Keep those records unchanged as history. Current comments
end with `— Agent`; the request form applies only `status:triage`, and the poller
takes one session-local snapshot argument. Human approval and protected-decision
gates remain in force.

Workflow activation requires an explicit human start request. Installation or
updates alone do not authorize autonomous queue processing, extra clones, or
unrelated work. This migration prepares local, uncommitted changes only; it does
not authorize commits, pushes, merges, changes to existing issues or repository
labels, other clones, or parent-folder configuration. Checkpoint comments on #16
are part of the authorized task record.

## Consequences

- Active workflow instructions have one home in `AGENTS.md`; historical source
  links remain provenance rather than active instructions.
- Application behavior, source-only delivery, daemon ownership, and security
  constraints remain unchanged. Validation must not mutate live Bluetooth,
  pairing, systemd, or WirePlumber state.
- Existing GitHub role/done labels and issue state are left untouched. Future
  activated work uses upstream status-only routing and closure conventions.
- The request form becomes available only after normal independent review and
  authorized publication to the default branch. Installation is not a review
  PASS or a claim that any workflow session has been activated.

## Alternatives considered

- Retain four autonomous role sessions: rejected in favor of the human-requested
  upstream single-primary workflow.
- Update other clones, parent configuration, or live labels during installation:
  outside this bounded request; leave them unchanged.

## Provenance

- [Pinned upstream installation guide](https://github.com/mateuszkowalczyk/zen-handoff/blob/648c5b80d07c139dfa1a67a6743fabcc6f0c83b1/README.md).
