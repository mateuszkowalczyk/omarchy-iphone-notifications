const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const test = require("node:test")
const Contract = require("../lib/Contract.js")
const Commands = require("../lib/Commands.js")
const Setup = require("../lib/Setup.js")

const fixture = (name) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")

test("requires exactly daemon 0.2.0 and numeric machine API 1", () => {
  assert.deepEqual(Contract.parseVersion(fixture("version.json")), { apiVersion: 1, version: "0.2.0" })
  for (const version of ["0.1.0", "0.2.1", "0.3.0", "0.2.0-rc.1", "0.2.0+local", "0.2.0-1", "0.2.0-2", 0.2])
    assert.throws(() => Contract.parseVersion(JSON.stringify({ apiVersion: 1, version })))
  for (const apiVersion of [0, 2, "1", null])
    assert.throws(() => Contract.parseVersion(JSON.stringify({ apiVersion, version: "0.2.0" })))
  assert.throws(() => Contract.parseVersion("ancs-bridge: diagnostic\n{"))
})

test("parses status fixtures and maps safe states", () => {
  const unconfigured = Contract.parseStatus(fixture("status-unconfigured.json"))
  const ready = Contract.parseStatus(fixture("status-ready-live.json"))
  const stale = Contract.parseStatus(fixture("status-ready-stale.json"))
  assert.equal(unconfigured.state, "unconfigured")
  assert.equal(ready.deviceAddress, "AA:BB:CC:DD:EE:FF")
  assert.equal(Contract.uiStateFor(unconfigured, true, true, false, ""), "setup-required")
  assert.equal(Contract.uiStateFor(ready, true, true, true, ""), "ready")
  const unresolved = Contract.statusForFixture({ ...ready, servicesResolved: false })
  assert.equal(unresolved.servicesResolved, false)
  assert.equal(Contract.uiStateFor(unresolved, true, true, true, ""), "ready")
  assert.equal(Contract.uiStateFor(stale, true, true, true, ""), "attention")
  assert.equal(Contract.uiStateFor({ ...ready, state: "waiting-for-phone" }, true, true, true, ""), "waiting")
  assert.equal(Contract.uiStateFor(null, false, false, false, "daemon-missing"), "attention")
  assert.equal(Contract.uiStateFor(ready, true, false, true, "unsupported-api-version"), "attention")
  assert.equal(Contract.uiStateFor(ready, true, true, false, ""), "attention")
  assert.equal(Contract.uiLabel("setup-required", unconfigured, true, true), "Set up iPhone notifications")
  assert.equal(Contract.uiLabel("ready", ready, true, true), "iPhone notifications ready")
})

test("rejects unknown states, invalid addresses, timestamps, and required fields", () => {
  assert.throws(() => Contract.parseStatus(fixture("status-invalid.json")))
  const raw = JSON.parse(fixture("status-ready-live.json"))
  delete raw.subscribed
  assert.throws(() => Contract.parseStatus(JSON.stringify(raw)))
  raw.subscribed = true
  raw.reasonCode = "not safe prose"
  assert.throws(() => Contract.parseStatus(JSON.stringify(raw)))
})

test("drops unknown status fields before retaining service state", () => {
  const raw = JSON.parse(fixture("status-ready-live.json"))
  raw.notificationTitle = "PAYLOAD_CANARY"
  raw.notificationBody = "PAYLOAD_CANARY"
  raw.payload = "PAYLOAD_CANARY"

  const parsed = Contract.parseStatus(JSON.stringify(raw))
  assert.doesNotMatch(JSON.stringify(parsed), /PAYLOAD_CANARY|notificationTitle|notificationBody|payload/)
})

test("doctor validates all checks but returns only the setup verdict", () => {
  const report = JSON.parse(fixture("doctor-pass.json"))
  report.diagnostic = "DOCTOR_REPORT_CANARY"
  report.checks[0].details = { text: "DOCTOR_CHECK_CANARY" }
  assert.deepEqual(Contract.parseDoctor(JSON.stringify(report)), { ok: true })
  report.ok = false
  report.checks[0].status = "fail"
  report.checks[0].code = "unsupported-version"
  assert.deepEqual(Contract.parseDoctor(JSON.stringify(report)), { ok: false })
  assert.throws(() => Contract.parseDoctor(JSON.stringify({
    ...report, checks: [report.checks[0], ...report.checks.slice(0, -1)]
  })), /unknown or duplicate doctor check/)
  report.checks[0].code = "not a stable code"
  assert.throws(() => Contract.parseDoctor(JSON.stringify(report)), /invalid code shape/)
})

test("parses setup JSONL fixtures", () => {
  assert.equal(Contract.parseSetupLines(fixture("setup-events.jsonl")).length, 7)
  assert.equal(Contract.parseSetupLines(fixture("setup-errors.jsonl"))[2].recoverable, false)
  assert.throws(() => Contract.parseSetupEvent('{"v":1,"event":"confirmation-request","kind":"pairing","deviceName":"iPhone","address":"AA:BB:CC:DD:EE:FF","passkey":"12345"}'))
})

test("fixed process commands never interpolate daemon output", () => {
  assert.deepEqual(Commands.daemon("version"), ["ancs-bridge", "version"])
  assert.deepEqual(Commands.daemon("status"), ["ancs-bridge", "status"])
  assert.deepEqual(Commands.daemon("setup", { repair: true }), ["ancs-bridge", "setup", "--repair"])
  assert.deepEqual(Commands.daemon("teardown"), ["ancs-bridge", "teardown"])
  assert.deepEqual(Commands.daemon("teardown", { forgetDevice: true }), ["ancs-bridge", "teardown", "--forget-device"])
  assert.deepEqual(Commands.systemd("is-active"), ["systemctl", "--user", "is-active", "ancs-bridge.service"])
  assert.deepEqual(Commands.systemd("start"), ["systemctl", "--user", "start", "ancs-bridge.service"])
  assert.deepEqual(Commands.systemd("stop"), ["systemctl", "--user", "stop", "ancs-bridge.service"])
  assert.deepEqual(Commands.systemdEnableNow(), ["systemctl", "--user", "enable", "--now", "ancs-bridge.service"])
  assert.equal(Commands.setupResponse("cancel"), '{"v":1,"command":"cancel"}\n')
  assert.equal(Commands.setupResponse("confirm"), '{"v":1,"command":"confirm"}\n')
  assert.equal(Commands.setupResponse("reject"), '{"v":1,"command":"reject"}\n')
  assert.throws(() => Commands.setupResponse("setup"))
  assert.deepEqual(Commands.bluetoothPowerOn(), ["omarchy", "bluetooth", "power", "on"])
  assert.deepEqual(Commands.INSTALL_TERMINAL_ARGV, ["omarchy", "launch", "terminal"])
  assert.deepEqual(Commands.REMOVE_TERMINAL_ARGV, ["omarchy", "launch", "terminal"])
  assert.deepEqual([0, 1, 2, 99].map(Commands.backoffDelay), [1000, 2000, 5000, 30000])
})

test("keeps setup copy plain-language and free of daemon diagnostics", () => {
  assert.equal(Setup.stepTitle("pairingReset"), "Prepare for pairing")
  assert.match(Setup.stepMessage("pairingReset"), /remove the old Bluetooth pairing on Omarchy and your iPhone/i)
  assert.equal(Setup.stepTitle("pairing"), "Waiting for your iPhone...")
  assert.equal(Setup.stepMessage("pairing"), "On your iPhone, open Settings → Bluetooth and choose \"omarchy\".")
  assert.match(Setup.stepMessage("confirmation"), /First tap Pair on your iPhone, after that confirm here/)
  assert.equal(Setup.stepTitle("allowNotifications"), "Allow notifications")
  assert.match(Setup.stepMessage("allowNotifications"), /tap Allow.*continue here/)
  assert.equal(Setup.stepTitle("complete"), "All set!")
  assert.equal(Setup.stepMessage("complete"), "Your iPhone will connect shortly.")
  assert.equal(Setup.stateLabel("waiting-for-iphone"), "Waiting for your iPhone...")
  assert.equal(Setup.errorMessage("unsupported-api-version"), "This version of ancs-bridge needs an update.")
  assert.doesNotMatch(Setup.stepMessage("error"), /JSON|stderr|BlueZ|daemon|reasonCode|error code/i)
})

test("projects both upstream 0.2.0 confirmation examples", () => {
  const confirmations = Contract.parseSetupLines(fixture("setup-events.jsonl"))
    .filter(({ event }) => event === "confirmation-request")
  assert.deepEqual(confirmations, [
    { v: 1, event: "confirmation-request", kind: "pairing", deviceName: "iPhone",
      address: "AA:BB:CC:DD:EE:FF", passkey: "123456" },
    { v: 1, event: "confirmation-request", kind: "existing-bond", deviceName: "iPhone",
      address: "AA:BB:CC:DD:EE:FF", passkey: null }
  ])
})

test("queues refresh requests that arrive during an active refresh", () => {
  const serviceSource = fs.readFileSync(path.join(__dirname, "..", "Service.qml"), "utf8")

  assert.match(serviceSource, /property bool refreshPending: false/)
  assert.match(serviceSource, /root\.refreshPending = true/)
  assert.match(serviceSource, /root\.startPendingRefresh\(\)/)
  assert.match(serviceSource, /Qt\.callLater\(root\.refresh\)/)
})

test("parses status output without retaining raw JSON in QML state", () => {
  const serviceSource = fs.readFileSync(path.join(__dirname, "..", "Service.qml"), "utf8")

  assert.doesNotMatch(serviceSource, /_statusOutput|statusStdout/)
  assert.match(serviceSource, /stdout: SplitParser \{ onRead: function\(line\) \{ root\.handleStatusLine\(line\) \} \}/)
  assert.match(serviceSource, /root\._statusCandidate = Contract\.parseStatus\(value\)/)
  assert.match(serviceSource, /root\._statusLineCount !== 1/)
})

test("keeps setup and production service control mutually exclusive", () => {
  const serviceSource = fs.readFileSync(path.join(__dirname, "..", "Service.qml"), "utf8")

  assert.match(serviceSource, /serviceToggleAvailable: root\.daemonAvailable && root\.apiCompatible[\s\S]+!root\.setupActive && !root\.pairingResetActive/)
  assert.match(serviceSource, /function beginSetup\(\) \{\n    if \(root\.setupActive \|\| root\.serviceChanging \|\| root\.pairingResetActive \|\| root\.removalActive\) return false/)
  assert.match(serviceSource, /command: Commands\.daemon\("setup"\)/)
  assert.match(serviceSource, /stdinEnabled: true/)
  assert.match(serviceSource, /Commands\.setupResponse\("cancel"\)/)
  assert.match(serviceSource, /Commands\.systemdEnableNow\(\)/)
  assert.match(serviceSource, /!root\.status\.stale/)
  assert.doesNotMatch(serviceSource, /if \(root\.serviceActive\) \{\n      setupStopProcess\.running = true/)
  assert.match(serviceSource, /root\.setupStep = "pairingReset"/)
  assert.match(serviceSource, /root\.setupStep = "allowNotifications"/)
  assert.match(serviceSource, /root\.setupStep = accept \? "allowNotifications" : "error"/)
  assert.match(serviceSource, /event\.state === "verifying-ancs" && root\.setupStep !== "allowNotifications" && root\.setupStep !== "complete"/)
  assert.match(serviceSource, /property bool setupAllowConfirmed: false/)
  assert.match(serviceSource, /root\.setupAllowConfirmed = true/)
  assert.match(serviceSource, /root\.setupStep = "complete"/)
  assert.match(serviceSource, /setupEnableProcess\.running = true/)
  assert.doesNotMatch(serviceSource, /setupReadyTimer\.restart\(\)/)
  assert.doesNotMatch(serviceSource, /root\.setupStep = "welcome"/)
  assert.doesNotMatch(serviceSource, /root\.setupStep = "dependencyReady"/)
  assert.doesNotMatch(serviceSource, /root\.setupStep = "systemReady"/)
  assert.doesNotMatch(serviceSource, /root\.setupStep = "checksReady"/)
  assert.doesNotMatch(serviceSource, /event\.state === "checking-environment"\) root\.setupStep = "doctor"/)
})

test("runs pairing reset through fixed teardown and verifies daemon and service state", () => {
  const serviceSource = fs.readFileSync(path.join(__dirname, "..", "Service.qml"), "utf8")

  assert.match(serviceSource, /pairingResetAvailable: PairingReset\.eligible\(root\)/)
  assert.match(serviceSource, /function beginPairingReset\(\)[\s\S]+if \(!root\.pairingResetAvailable\) return false[\s\S]+root\.pairingResetStep = "checking"[\s\S]+root\.requestActionRefresh\(\)/)
  assert.doesNotMatch(serviceSource, /function confirmPairingReset\(/)
  assert.match(serviceSource, /command: Commands\.daemon\("teardown", \{ forgetDevice: true \}\)/)
  assert.match(serviceSource, /command: Commands\.systemd\("is-active"\)/)
  assert.match(serviceSource, /command: Commands\.systemd\("is-enabled"\)/)
  assert.match(serviceSource, /PairingReset\.verificationResult\([\s\S]+root\.status, root\.serviceState, root\.serviceEnabledState, root\.commandError/)
  assert.match(serviceSource, /result === "success"[\s\S]+root\.pairingResetActive = false/)
  assert.match(serviceSource, /result === "invalid" \|\| root\.pairingResetCheckAttempts >= root\.pairingResetMaxChecks/)
  assert.match(serviceSource, /root\.pairingResetErrorCode = "teardown-failed"/)
  assert.match(serviceSource, /root\.pairingResetErrorCode = "reset-verification-failed"/)
  assert.match(serviceSource, /function finishTeardownCheck\(reset\)[\s\S]+pairingResetProcess\.running = true/)
  assert.doesNotMatch(serviceSource, /sudo|pkexec|bluetoothctl|org\.bluez\.Device1\.Connect/)
})

test("handles missing dependency and service handoff races without false setup states", () => {
  const serviceSource = fs.readFileSync(path.join(__dirname, "..", "Service.qml"), "utf8")

  assert.match(serviceSource, /function beginSetup\(\)[\s\S]+root\.startSetupChecks\(\)/)
  assert.match(serviceSource, /property bool setupHandoffCheckPending: false/)
  assert.match(serviceSource, /if \(exitCode !== 0\) root\.setupHandoffCheckPending = true\n    root\.setupHandoffCheckAttempts = 0\n    root\.refresh\(\)/)
  assert.match(serviceSource, /function reconcileSetupHandoff\(\)[\s\S]+root\.serviceEnabledState === "enabled"[\s\S]+setupHandoffTimer\.restart\(\)/)
  assert.match(serviceSource, /function startSetupChecks\(\) \{\n    root\.setupStep = root\.apiCompatible \? "checking" : "install"/)
  assert.match(serviceSource, /root\.setupHandoffCheckAttempts >= root\.setupHandoffMaxChecks[\s\S]+root\.setupErrorCode = "service-start-failed"/)
  assert.doesNotMatch(serviceSource, /if \(exitCode === 0\) \{\n        root\.refresh\(\)\n      \} else \{\n        root\.setupErrorCode = "service-start-failed"/)
})

test("manifest declares all entry points and source-only kinds", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "manifest.json"), "utf8"))
  assert.deepEqual(manifest.kinds, ["bar-widget", "service"])
  assert.deepEqual(manifest.entryPoints, { barWidget: "Panel.qml", service: "Service.qml" })
  for (const entryPoint of Object.values(manifest.entryPoints))
    assert.equal(fs.existsSync(path.join(__dirname, "..", entryPoint)), true)
  assert.equal(manifest.id, "mateuszkowalczyk.iphone-notifications")
  assert.equal(Object.keys(manifest).includes("bundledBinary"), false)
})
