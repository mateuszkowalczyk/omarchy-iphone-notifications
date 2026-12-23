# PDR — Accept the notification preview limitation for the hardware alpha

Status: Accepted
Date: 2026-12-18

## Context

In [#11](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11),
preview tests on plugin candidate `86b394c`, iPhone 15 Pro / iOS 27.0.1 and
`ancs-bridge` Arch package `0.2.0-2` found that **Show Previews → Never** delivered
notifications on the phone but not the computer, both locked and unlocked.
Restoring **When Unlocked** restored forwarding; **Always** also delivered in a
locked-phone test. The iOS-versus-daemon cause was not established.

## Decision

Accept Never as a documented known limitation for the bounded hardware-alpha
release, rather than investigate or fix its cause in this release. Recommend
**Settings → Notifications → Show Previews → When Unlocked** or **Always**, with
no guarantee for every app/device. This records the
[human decision on #11](https://github.com/mateuszkowalczyk/omarchy-iphone-notifications/issues/11#issuecomment-7843739913).

## Consequences

- README and current requirements disclose the tested scope and workaround.
- Never remains a failed delivery observation, not a passing acceptance case.
- Other release gates remain; this decision does not establish full v1 acceptance
  or broaden device/app compatibility.
- No iOS or daemon root cause is claimed, and no implementation changes follow
  from this decision.

## Alternatives considered

- Investigate and fix Never before the hardware alpha: not selected by the human.
- Claim all preview settings work or mark the full matrix passed: unsupported by
  the observations.
