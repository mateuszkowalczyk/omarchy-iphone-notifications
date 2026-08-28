# PRD: Plugin Distribution and Security

## Distribution model

- Ship QML/JavaScript, manifest, documentation, and static assets only.
- Bundle no executable, native library, or archive containing a binary.
- Use no install hook, `sudo`, `pkexec`, or hidden privileged action.
- Install/remove `ancs-bridge` only in a visible terminal.
- Manage only the `ancs-bridge.service` user unit and daemon-owned configuration through documented daemon commands.
- Keep a README describing dependencies, capabilities, Bluetooth policy, service/audio changes, recovery, and manual cleanup even though the wizard is the primary user path.

The Install action uses fixed arguments equivalent to:

```text
omarchy launch terminal omarchy pkg aur add ancs-bridge
```

The plugin detects completion by checking the binary and `ancs-bridge version`; it does not parse or control the terminal's package-manager session.

## Marketplace posture

- Document package-manager and systemd user-service capabilities for reviewers and users.
- Expect manual review for those capabilities.
- Avoid the bundled-binary capability described by the community marketplace [security model](https://github.com/HANCORE-linux/omarchy-plugin-marketplace/blob/main/SECURITY.md).
- Pin marketplace submission to an exact reviewed plugin commit and a declared compatible daemon API version.

## Subprocess and input safety

- Construct every process invocation as fixed argv; never interpolate daemon output, device names, addresses, or diagnostics into shell source.
- Validate daemon JSON/JSONL, API version, required fields, state enum, timestamps, and Bluetooth addresses.
- Keep stdout machine parsing separate from stderr presentation.
- Treat malformed output as an integration error, not executable input.
- Debounce/back off package detection, status polling, Bluetooth power, and recovery actions.
- Require explicit confirmation for general phone forgetting, audio-policy changes, or integration removal. The narrowly eligible `Set up again` action is itself the explicit user action and may immediately run teardown with device forgetting when fresh daemon status proves the configured bond is already missing.

## Privacy

- Store/display operational metadata only.
- Never retain notification title, body, or app payload in QML state, logs, setup screens, test screens, or diagnostics.
- The success/test screen observes only `lastNotificationAt`.
- Clearly disclose that Bluetooth remains on while the plugin is enabled.
- Clearly disclose the exact-device phone-audio rule and WirePlumber restart.
- Include no analytics or telemetry.

## Upgrade/removal safety

- Reject incompatible daemon APIs and direct users to the visible AUR upgrade flow.
- Direct plugin deletion cannot execute teardown; warn about residual service/package/configuration/audio state.
- Remove integration runs explicit daemon teardown before optional package removal.
- Package removal remains separate and visible so the user sees package-manager actions.

## Acceptance criteria

- Marketplace scan reports no bundled binary.
- Package/service capabilities are complete and reviewable.
- No command path uses dynamic shell interpolation or privilege escalation.
- Malformed daemon output cannot trigger state-changing commands.
- Injected notification content never remains in plugin logs, state, files, or diagnostics.
