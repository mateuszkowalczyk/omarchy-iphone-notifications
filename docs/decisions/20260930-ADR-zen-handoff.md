# ADR — Replace PMD with Zen Handoff

Status: Accepted
Date: 2026-09-30

## Context

The human requested replacement of Plain Markdown Development (PMD) with Zen
Handoff, had already removed the old `.agents` installation and `opencode.json`,
and authorized methodology migration followed by documentation conversion.

## Decision

Install the shared project instructions, four role files, and two decision
templates from private repository `mateuszkowalczyk/zen-handoff` at commit
`54494071b58a8c9ab5f0baa5afa277d368186915`. Use upstream role instructions directly;
the upstream distribution has no `SKILL.md` layer. Remove obsolete PMD OpenCode
agent profiles and do not restore the PMD default-agent configuration.

GitHub Issues, comments, role/status labels, and linked branches/PRs become the
durable current-work record. Add the eleven required labels while preserving
existing labels. Do not create retrospective issues for completed work.

Consolidate relevant PRD/spec content into `docs/product.md` and
`docs/architecture.md`; reconstruct durable decisions from completed iterations
and Task 006 under `docs/decisions/`. Remove the superseded PRDs/specs/local tasks,
PMD agent policy, empty inbox, and changelog rather than retaining an active or
parallel historical documentation tree. Preserve provenance through immutable
links to the pre-migration repository revision. Historical record dates reflect
the original documented completion; import notes distinguish reconstruction from
new approval.

The human explicitly resolved stale requirements in favor of shipped behavior:
no automatic setup/panel opening, a start/stop-only runtime toggle, and direct
progression to pairing preparation after successful checks. Keep full release/
hardware/marketplace obligations separate from delivered feature QA.

This session prepares repository changes only. Do not activate roles, launch
polling loops, create the four clones, or start implementation/review queues.
Role startup follows later, after the human creates four separate clones.

## Consequences

- Current behavior and architecture have one clear home; durable rationale is
  in PDRs/ADRs instead of archived task files.
- No PMD skills, default agent, local task lifecycle, changelog approval/archive
  gates, or agent-policy dependency remains active.
- The old documents and review/test evidence remain available at pinned Git
  history links, not as new retrospective issues or current tasks.
- Installation does not claim that role sessions are running or this migration
  has received an independent Reviewer PASS. Application code is unchanged.

## Alternatives considered

- Keeping a local history tree and creating closed retrospective GitHub Issues
  were offered; the human chose relevant-content conversion without either.
- A new skill-shortcut layer was not installed: the human requested only
  commit-ready upstream files and deferred role activation.
- Retaining conflicting old PRD behavior was offered; the human selected shipped
  behavior instead.

## Provenance

- Explicit human migration request and question-tool answers on 2026-09-30.
- [Zen Handoff installation model](https://github.com/mateuszkowalczyk/zen-handoff/blob/54494071b58a8c9ab5f0baa5afa277d368186915/README.md)
- [Pre-migration documentation](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/tree/531b218a450ac04439f0a2a43343354753c8d63d/docs)
- Active shared instructions: [`AGENTS.md`](../../AGENTS.md).
