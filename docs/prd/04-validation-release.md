# PRD: Plugin and End-to-End Validation

## Implementation sequence

1. Pin the supported `ancs-bridge` API version and machine-interface fixtures. The initial implementation targets API v1 at daemon commit `c4544e0` (package version `0.1.0`) until a tagged daemon release is selected.
2. Implement the shared service and status model.
3. Implement the bar widget and operational dashboard.
4. Implement the complete setup, recovery, and removal wizard against the daemon JSONL API.
5. Complete visual, automated, marketplace-security, privacy, and hardware acceptance.
6. After `ancs-bridge` 0.1.0 is available, submit the plugin pinned to an exact reviewed commit.

## Automated plugin tests

- Manifest schema and simultaneous `bar-widget`, `panel`, and `service` loading.
- Panel service injection and `shell.serviceFor(manifest.id)` access from the bar widget.
- Daemon-state to widget-state mapping and stale-status fallback.
- API compatibility, unknown additive fields, malformed JSON/JSONL, invalid address, and unsupported state handling.
- Wizard transitions, passkey confirmation/rejection, cancellation, retry, and unexpected setup exit.
- Exact fixed argv for AUR installation, Bluetooth power, systemd operations, daemon setup/status/teardown, and package removal.
- No repeated panel auto-open, package/status polling storm, Bluetooth-power loop, or connection-recovery loop.
- Pairing reset eligibility, direct fixed teardown-with-forget activation, failure handling, and verified return to the unconfigured state.
- Removal with device-only and device-plus-service options, both forgetting the Linux-side pairing, with package removal launched only after verified cleanup.
- Visual QA of welcome, dependency, doctor, pairing, success, waiting, error, dashboard, and removal states.
- Keyboard navigation, focus restoration, and Omarchy theme integration.

## Marketplace and privacy validation

- Run the current community marketplace scanner; no bundled-binary finding is permitted.
- Confirm package-manager and service-management capabilities are documented.
- Search plugin source, runtime state, rendered diagnostics, and logs for injected canary notification content; none may remain.
- Verify no action invokes `sudo`, `pkexec`, hidden installer logic, or dynamically constructed shell source.

Before any fresh-setup hardware test, reset the daemon-owned state through its public lifecycle command:

```text
ancs-bridge teardown --forget-device
ancs-bridge status
systemctl --user is-active ancs-bridge.service
systemctl --user is-enabled ancs-bridge.service
```

The test harness must verify that status is `unconfigured` and the user service is inactive and disabled before starting setup. The iPhone must also forget the Linux host in Settings → Bluetooth. Do not remove the daemon configuration, bond, or audio rules by directly deleting files; `teardown` owns that cleanup and is retry-safe.

## End-to-end hardware matrix

Run on Omarchy 4, Quickshell 0.3, BlueZ 5.87, the detected Intel controller, a released/test daemon package, and a physical iPhone:

- Fresh guided pairing.
- Existing-pair reuse when ANCS readiness is proven.
- Set up again after a confirmed missing bond, ending in a verified unconfigured state before another fresh setup.
- Wrong-device rejection, passkey rejection, cancellation, timeout, and retry.
- Representative app notifications while locked/unlocked and under different preview settings.
- Added, Modified, and Removed notification behavior.
- Recovery after daemon restart, Omarchy shell restart, BlueZ restart, adapter cycle, suspend/lid cycle, iPhone Bluetooth off/on, range loss, and computer reboot/login.
- Twenty disconnect/reconnect cycles without dead session, unbounded growth, or unintended duplicates.
- No notification content in journal, status, plugin state, setup UI, or diagnostics.
- Configured iPhone absent as a PipeWire audio device while ANCS remains `ready`.
- AirPods playback and microphone working before, during, and after setup/reconnection.
- Device removal and device-plus-service removal, both forgetting the Linux-side pairing.
- Service stopped/disabled, audio rule removed, and WirePlumber healthy after cleanup.

Routine reconnect passes when the next notification is forwarded after returning to `ready`, without desktop intervention or repeated iPhone Settings interaction.

## Release blockers

Do not release the plugin if:

- Guided pairing cannot reliably reach daemon `ready`.
- Routine reconnection requires generic Connect, connection spam, or repeated manual intervention.
- Audio suppression breaks ANCS/GATT or affects AirPods.
- Notification content leaks into plugin state, logs, files, status, or diagnostics.
- Shell restart, BlueZ restart, suspend, or range loss can leave a permanently dead integration.
- API incompatibility can trigger pairing, service, or configuration mutation.
- Setup cancellation can leave production/setup processes competing or temporary adapter state unresolved.
- Direct plugin removal risks are not clearly documented.

## Plugin rollout

1. Test against the `ancs-bridge` hardware alpha and pin API version 1 fixtures.
2. Release a plugin hardware alpha for the validated Omarchy 4/Quickshell 0.3/BlueZ 5.87/Intel/iPhone environment.
3. Resolve all blockers and rerun the complete matrix.
4. After `ancs-bridge` 0.1.0 is available in AUR, submit the source-only plugin pinned to an exact reviewed commit.
5. Mark the validated Intel setup officially supported and show an experimental-adapter warning elsewhere.
6. Expand compatibility claims only after the same matrix passes on additional adapters and iOS versions.
