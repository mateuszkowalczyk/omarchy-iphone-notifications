const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const test = require("node:test")
const Contract = require("../lib/Contract.js")
const Commands = require("../lib/Commands.js")

const fixture = (name) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")

test("parses API v1 version and ignores no machine output outside JSON", () => {
  assert.deepEqual(Contract.parseVersion(fixture("version.json")), { apiVersion: 1, version: "0.1.0" })
  assert.throws(() => Contract.parseVersion('{"apiVersion":2,"version":"0.1.0"}'))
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

test("parses complete doctor and setup JSONL fixtures", () => {
  assert.equal(Contract.parseDoctor(fixture("doctor-pass.json")).checks.length, 7)
  assert.equal(Contract.parseSetupLines(fixture("setup-events.jsonl")).length, 5)
  assert.equal(Contract.parseSetupLines(fixture("setup-errors.jsonl"))[2].recoverable, false)
  assert.throws(() => Contract.parseSetupEvent('{"v":1,"event":"confirmation-request","kind":"pairing","requestId":"x","deviceName":"iPhone","address":"AA:BB:CC:DD:EE:FF","passkey":"12345"}'))
})

test("fixed process commands never interpolate daemon output", () => {
  assert.deepEqual(Commands.daemon("version"), ["ancs-bridge", "version"])
  assert.deepEqual(Commands.daemon("status"), ["ancs-bridge", "status"])
  assert.deepEqual(Commands.daemon("setup", { repair: true }), ["ancs-bridge", "setup", "--repair"])
  assert.deepEqual(Commands.daemon("teardown", { forgetDevice: true }), ["ancs-bridge", "teardown", "--forget-device"])
  assert.deepEqual(Commands.systemd("is-active"), ["systemctl", "--user", "is-active", "ancs-bridge.service"])
  assert.deepEqual(Commands.systemd("start"), ["systemctl", "--user", "start", "ancs-bridge.service"])
  assert.deepEqual(Commands.systemd("stop"), ["systemctl", "--user", "stop", "ancs-bridge.service"])
  assert.deepEqual(Commands.bluetoothPowerOn(), ["omarchy", "bluetooth", "power", "on"])
  assert.deepEqual([0, 1, 2, 99].map(Commands.backoffDelay), [1000, 2000, 5000, 30000])
})

test("queues refresh requests that arrive during an active refresh", () => {
  const serviceSource = fs.readFileSync(path.join(__dirname, "..", "Service.qml"), "utf8")

  assert.match(serviceSource, /property bool refreshPending: false/)
  assert.match(serviceSource, /root\.refreshPending = true/)
  assert.match(serviceSource, /root\.startPendingRefresh\(\)/)
  assert.match(serviceSource, /Qt\.callLater\(root\.refresh\)/)
})

test("manifest declares all entry points and source-only kinds", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "manifest.json"), "utf8"))
  assert.deepEqual(manifest.kinds, ["bar-widget", "panel", "service"])
  assert.deepEqual(manifest.entryPoints, { barWidget: "BarWidget.qml", panel: "Panel.qml", service: "Service.qml" })
  for (const entryPoint of Object.values(manifest.entryPoints))
    assert.equal(fs.existsSync(path.join(__dirname, "..", entryPoint)), true)
  assert.equal(manifest.id, "mateuszkowalczyk.iphone-notifications")
  assert.equal(Object.keys(manifest).includes("bundledBinary"), false)
})
