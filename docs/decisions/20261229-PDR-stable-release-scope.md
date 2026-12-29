# PDR — Publish a stable release with documented validation limits

Status: Accepted
Date: 2026-12-29

## Context

The owner reports enough long-term daily use to consider the plugin stable and
considers the documented known limitations non-blocking. They explicitly rejected
alpha/beta classification in the
[#48 release-scope decision](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/48#issuecomment-8182599984).
The bounded audits and physical observations do not establish a complete
controlled hardware/privacy matrix.

## Decision

Prepare a stable release, not an alpha or beta, while accurately retaining known
limitations and missing evidence. Use 1.0.0 for the initial stable plugin package;
the daemon version/API contract is unchanged. This supersedes the alpha-only
release framing in current requirements and the
[preview-setting decision](20261218-PDR-notification-preview-limitation.md), not
its observations, workaround or lack of a confirmed root cause.

The owner accepts the documented unperformed hardware/privacy/compositor checks
as non-blocking for this release. Do not mark those checks passed or request
previously declined controlled tests solely to change the release label.

## Consequences

- Stable describes the owner-approved release scope, not security certification
  or guaranteed compatibility with every phone, app, adapter or Omarchy version.
- Keep the Never preview-setting limitation, historical candidate attribution,
  daily-use evidence and unverified surfaces explicit in technical documentation
  and submission notes. Preserve the owner-approved concise README.
- The metadata-only privacy policy and prohibition on actual content leakage are
  unchanged. This decision does not accept a demonstrated secret/content leak or
  authorize destructive history changes.
- A fresh exact-candidate validation/scan and independent review remain required.
  Asset rights, repository visibility, completed submission and marketplace
  maintainer approval are separate gates; this decision does not perform them.

## Alternatives considered

- Alpha/beta classification: explicitly declined by the owner.
- Block this release until every controlled matrix cell is executed: not selected.
- Present unperformed checks as passed or claim complete certification: unsupported.
