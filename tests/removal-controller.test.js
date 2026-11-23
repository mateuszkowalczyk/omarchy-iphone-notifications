const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const test = require("node:test")
const Commands = require("../lib/Commands.js")
const Contract = require("../lib/Contract.js")
const IntegrationRemoval = require("../lib/IntegrationRemoval.js")
const PairingReset = require("../lib/PairingReset.js")

const source = fs.readFileSync(path.join(__dirname, "../Service.qml"), "utf8")

// Exercise actual service methods; all external effects are inert spies.
function controller(launch = () => {}) {
  const root = {
    daemonAvailable: true, apiCompatible: true,
    status: { state: "ready", deviceAddress: "AA:BB:CC:DD:EE:FF", stale: false },
    removalActive: false, removalStep: "idle", removalMaxChecks: 5,
    removalNoticeAfterMs: 30000,
    setupActive: false, serviceChanging: false, pairingResetActive: false,
    serviceState: "active", serviceEnabledState: "enabled", commandError: "",
    refresh() { this.refreshCalls = (this.refreshCalls || 0) + 1 }
  }
  for (const name of ["removalAvailable", "serviceToggleAvailable", "pairingResetAvailable"]) {
    const expression = source.match(new RegExp(`readonly property bool ${name}: ([\\s\\S]*?)(?=\\n  (?:readonly |property |\\n))`))[1]
    Object.defineProperty(root, name, { get() { return vm.runInContext(expression, context) } })
  }
  const context = vm.createContext({ root, Commands, Contract, IntegrationRemoval, PairingReset,
    Quickshell: { execDetached(argv) { context.launches.push(Array.from(argv)); launch() } },
    launches: [], removalProcess: { running: false }, serviceControlProcess: { running: false },
    pairingResetProcess: { running: false },
    pairingResetTimer: { running: false, stop() { this.running = false }, restart() { this.running = true } },
    removalTimer: { running: false, stop() { this.running = false }, restart() { this.running = true } },
    removalProcessTimer: { running: false, stop() { this.running = false }, restart() { this.running = true } }
  })
  for (const name of ["beginRemoval", "confirmRemoval", "cancelRemoval", "retryRemoval",
    "backFromRemoval", "finishRemoval", "resetRemovalState", "handleRemovalExit",
    "startRemovalMonitor", "checkRemovalProcess", "reconcileRemoval", "beginSetup", "toggleService",
    "beginPairingReset", "retryPairingReset", "handlePairingResetExit", "reconcilePairingReset",
    "parseVersionResult"]) {
    const start = source.indexOf(`  function ${name}(`)
    assert.notEqual(start, -1)
    const end = source.indexOf("\n  }", start) + 4
    vm.runInContext(source.slice(start, end), context)
    root[name] = context[name]
  }
  return context
}

function cleaned(c) {
  c.root.status = { state: "unconfigured", deviceAddress: null, stale: false }
  c.root.serviceState = "inactive"
  c.root.serviceEnabledState = "disabled"
}

function teardown(c, mode) {
  assert.equal(c.root.beginRemoval(), true)
  assert.equal(c.root.confirmRemoval(mode), true)
  c.removalProcess.running = false
  c.root.handleRemovalExit(0, 0)
}

function panelController(c) {
  const panel = fs.readFileSync(path.join(__dirname, "../Panel.qml"), "utf8")
  const launches = []
  const root = { bridgeService: c.root, removalMode: true, removalActionIndex: 0 }
  const ctx = vm.createContext({ root, Commands, Quickshell: {
    execDetached(argv) { launches.push(Array.from(argv)) }
  } })
  const packageReady = panel.match(/readonly property bool removalPackageReady: ([\s\S]*?)(?=\n  (?:readonly |property |\n))/)[1]
  Object.defineProperties(root, {
    removalVisible: { get: () => root.removalMode && c.root.removalActive },
    removalStep: { get: () => c.root.removalStep },
    removalPackageReady: { get: () => vm.runInContext(packageReady, ctx) }
  })
  for (const name of ["activateRemovalAction", "closeRemoval"]) {
    const start = panel.indexOf(`  function ${name}(`)
    assert.notEqual(start, -1)
    vm.runInContext(panel.slice(start, panel.indexOf("\n  }", start) + 4), ctx)
    root[name] = ctx[name]
  }
  return { root, launches }
}

test("confirmation Cancel activation resolves actual panel close method without changing configured state", () => {
  const c = controller()
  const panel = panelController(c)
  const status = c.root.status
  assert.equal(c.root.beginRemoval(), true)
  panel.root.removalActionIndex = 2
  panel.root.activateRemovalAction()
  assert.equal(panel.root.removalMode, false)
  assert.equal(panel.root.removalActionIndex, 0)
  assert.equal(c.root.removalActive, false)
  assert.equal(c.root.removalStep, "idle")
  assert.equal(c.root.status, status)
  assert.equal(c.root.serviceState, "active")
  assert.equal(c.root.serviceEnabledState, "enabled")
  assert.equal(c.removalProcess.running, false)
  assert.equal(c.serviceControlProcess.running, false)
  assert.equal(c.launches.length, 0)
  assert.equal(panel.launches.length, 0)
})

test("both modes teardown before verification; only package mode launches once after cleanup", () => {
  for (const mode of [false, true]) {
    const c = controller()
    assert.equal(c.root.beginRemoval(), true)
    assert.equal(c.removalProcess.running, false)
    assert.equal(c.root.confirmRemoval(mode), true)
    assert.equal(c.removalProcess.running, true)
    assert.equal(c.root.cancelRemoval(), false)
    assert.equal(c.root.confirmRemoval(!mode), false)
    assert.equal(c.launches.length, 0)
    c.removalProcess.running = false
    c.root.handleRemovalExit(0, 0)
    c.root.reconcileRemoval()
    assert.equal(c.root.removalStep, "verifying")
    assert.equal(c.launches.length, 0)
    cleaned(c)
    c.root.reconcileRemoval()
    assert.equal(c.root.removalStep, "complete")
    assert.equal(c.launches.length, mode ? 1 : 0)
    if (mode) assert.deepEqual(c.launches[0], ["omarchy", "launch", "terminal"])
    c.root.reconcileRemoval()
    assert.equal(c.launches.length, mode ? 1 : 0)
  }
})

test("actual panel action copies only the approved instruction after verified package-mode cleanup", () => {
  const panel = fs.readFileSync(path.join(__dirname, "../Panel.qml"), "utf8")
  for (const mode of [false, true]) {
    const c = controller()
    const { root, launches } = panelController(c)
    c.root.beginRemoval()
    assert.equal(root.removalPackageReady, false)
    c.root.confirmRemoval(mode)
    root.activateRemovalAction()
    assert.equal(launches.length, 0)
    c.removalProcess.running = false
    c.root.handleRemovalExit(0, 0)
    root.activateRemovalAction()
    assert.equal(launches.length, 0)
    cleaned(c)
    c.root.reconcileRemoval()
    assert.equal(root.removalPackageReady, mode)
    root.activateRemovalAction()
    if (mode) {
      assert.deepEqual(launches, [["wl-copy", "sudo pacman -R ancs-bridge"]])
      assert.equal(c.root.removalActive, true)
      root.removalActionIndex = 1
      root.activateRemovalAction()
    } else assert.equal(launches.length, 0)
    assert.equal(c.root.removalActive, false)
  }
  assert.match(panel, /text: root\.removalPackageReady \? Commands\.REMOVE_INSTRUCTIONS : ""/)
  assert.match(panel, /visible: root\.removalPackageReady\s+text: "Copy command"/)
})

test("failure, invalid verification and bounded timeout block package removal; retry retains mode", () => {
  for (const mode of [false, true]) {
    for (const failure of ["teardown", "malformed", "active", "enabled", "unknown", "command"]) {
      const c = controller()
      c.root.beginRemoval()
      c.root.confirmRemoval(mode)
      c.removalProcess.running = false
      c.root.handleRemovalExit(failure === "teardown" ? 1 : 0, 0)
      cleaned(c)
      if (failure === "malformed") { c.root.status = null; c.root.commandError = "invalid-status-output" }
      if (failure === "active") c.root.serviceState = "active"
      if (failure === "enabled") c.root.serviceEnabledState = "enabled"
      if (failure === "unknown") c.root.serviceState = "unknown"
      if (failure === "command") c.root.commandError = "unsupported-api-version"
      for (let attempt = 0; attempt < c.root.removalMaxChecks; attempt++) c.root.reconcileRemoval()
      assert.equal(c.root.removalStep, "error", failure)
      assert.equal(c.launches.length, 0)
      assert.equal(c.root.retryRemoval(), true)
      assert.equal(c.root.removalRemovePackage, mode)
      c.removalProcess.running = false
      c.root.handleRemovalExit(0, 0)
      cleaned(c)
      c.root.commandError = ""
      c.root.reconcileRemoval()
      assert.equal(c.root.removalStep, "complete")
      assert.equal(c.launches.length, mode ? 1 : 0)
    }
  }
})

test("incompatible or missing post-teardown daemon cannot provide successful verification", () => {
  for (const [code, output] of [[127, ""], [0, '{"apiVersion":1,"version":"0.1.0"}'], [0, '{"apiVersion":2,"version":"0.2.0"}'], [0, "bad"]]) {
    const c = controller()
    teardown(c, true)
    cleaned(c)
    c.root._versionOutput = output
    assert.equal(c.root.parseVersionResult(code), false)
    c.root.reconcileRemoval()
    assert.equal(c.root.removalStep, "error")
    assert.equal(c.launches.length, 0)
  }
})

test("incompatibility blocks service control, teardown confirmation and teardown retries", () => {
  const c = controller()
  assert.equal(c.root.beginRemoval(), true)
  c.root._versionOutput = '{"apiVersion":1,"version":"0.1.0"}'
  assert.equal(c.root.parseVersionResult(0), false)
  assert.equal(c.root.confirmRemoval(false), false)
  c.root.removalStep = "error"
  assert.equal(c.root.retryRemoval(), false)
  c.root.removalActive = false
  assert.equal(c.root.toggleService(), false)
  assert.equal(c.root.beginPairingReset(), false)
  c.root.pairingResetActive = true
  c.root.pairingResetStep = "error"
  assert.equal(c.root.retryPairingReset(), false)
  assert.equal(c.removalProcess.running, false)
  assert.equal(c.pairingResetProcess.running, false)
  assert.equal(c.serviceControlProcess.running, false)
})

test("0.2.0 missing bond recovery waits for verified daemon-owned teardown", () => {
  const c = controller()
  const fixture = name => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")
  c.root._versionOutput = fixture("version.json")
  assert.equal(c.root.parseVersionResult(0), true)
  const ready = Contract.parseStatus(fixture("status-ready-live.json"))
  c.root.status = Contract.statusForFixture({ ...ready, state: "error",
    reasonCode: "configured-device-not-bonded", connected: false, servicesResolved: false,
    ancsAvailable: false, subscribed: false })
  assert.equal(c.root.beginPairingReset(), true)
  assert.equal(c.pairingResetProcess.running, true)
  c.pairingResetProcess.running = false
  c.root.handlePairingResetExit(0)
  assert.equal(c.root.pairingResetStep, "verifying")
  c.root.status = Contract.parseStatus(fixture("status-unconfigured.json"))
  c.root.pairingResetMaxChecks = 5
  c.root.reconcilePairingReset()
  assert.equal(c.root.pairingResetStep, "verifying")
  c.root.serviceState = "inactive"
  c.root.reconcilePairingReset()
  assert.equal(c.root.pairingResetStep, "verifying")
  c.root.serviceEnabledState = "disabled"
  c.root.reconcilePairingReset()
  assert.equal(c.root.pairingResetActive, false)
  assert.equal(c.root.pairingResetStep, "idle")
  assert.equal(c.root.setupActive, false)
})

test("conflicting operations remain excluded throughout removal, including confirmation/error/completion", () => {
  const c = controller()
  c.root.beginRemoval()
  for (const step of ["confirm", "cleaning", "verifying", "error", "complete"]) {
    c.root.removalStep = step
    assert.equal(c.root.removalAvailable, false)
    assert.equal(c.root.serviceToggleAvailable, false)
    assert.equal(c.root.pairingResetAvailable, false)
    assert.equal(c.root.beginSetup(), false)
    assert.equal(c.root.toggleService(), false)
    assert.equal(c.root.beginPairingReset(), false)
  }
  c.root.removalStep = "confirm"
  assert.equal(c.root.cancelRemoval(), true)
  assert.equal(c.root.removalActive, false)
  assert.equal(c.launches.length, 0)
  assert.equal(c.removalProcess.running, false)
})

test("terminal exceptions and unobservable package outcomes never undo cleanup or claim success", () => {
  for (const launch of [() => {}, () => { throw new Error("launch failed") }]) {
    const c = controller(launch)
    teardown(c, true)
    cleaned(c)
    c.root.reconcileRemoval()
    assert.equal(c.root.removalStep, "complete")
    const copy = IntegrationRemoval.stepMessage("complete", c.root.removalErrorCode, true)
    assert.match(copy, /Linux-side pairing and integration settings were removed/)
    assert.match(copy, /Forget “omarchy”/)
    assert.match(copy, /plugin remains installed/)
    assert.doesNotMatch(copy, /terminal was opened|package (?:was removed|removal succeeded)/i)
    assert.match(copy, /separately/)
    assert.equal(c.root.finishRemoval(), true)
    assert.equal(c.root.removalActive, false)
  }
})

test("failed start is bounded, retains mode, and can retry only after no child remains", () => {
  for (const mode of [false, true]) {
    const c = controller()
    c.root.beginRemoval()
    c.root.confirmRemoval(mode)
    c.removalProcess.running = false // FailedToStart: no started/exited signal.
    c.root.checkRemovalProcess()
    assert.equal(c.root.removalStep, "error")
    assert.equal(c.root.removalErrorCode, "teardown-start-failed")
    assert.equal(c.removalProcessTimer.running, false)
    assert.equal(c.launches.length, 0)
    c.removalProcess.running = true
    assert.equal(c.root.retryRemoval(), false)
    assert.equal(c.root.backFromRemoval(), false)
    c.removalProcess.running = false
    assert.equal(c.root.retryRemoval(), true)
    assert.equal(c.root.removalRemovePackage, mode)
    assert.equal(c.root.removalProcessStarted, false)
    assert.equal(c.root.removalExitCode, -1)
  }
})

test("overdue or missing exit stays exclusive even with clean backend; late exit still verifies", () => {
  for (const mode of [false, true]) {
    for (const running of [false, true]) {
      for (const exitCode of [0, 1]) {
        const c = controller()
        const panel = panelController(c)
        panel.root.close = () => { panel.closed = true }
        Object.defineProperty(c.root, "removalBusy", { get: () => c.root.removalActive
          && ["cleaning", "verifying"].includes(c.root.removalStep) })
        c.root.beginRemoval()
        c.root.confirmRemoval(mode)
        c.root.removalProcessStarted = true
        c.root.removalStartedAtMs = Date.now() - 31000
        c.removalProcess.running = running
        cleaned(c) // Missing process + clean backend must not imply success.
        c.root.checkRemovalProcess()
        c.root.reconcileRemoval()
        assert.equal(c.root.removalStep, "cleaning")
        assert.equal(c.root.removalErrorCode, "teardown-overdue")
        assert.equal(c.root.retryRemoval(), false)
        assert.equal(c.root.backFromRemoval(), false)
        assert.equal(c.root.cancelRemoval(), false)
        assert.equal(c.root.beginSetup(), false)
        assert.equal(c.root.toggleService(), false)
        assert.equal(c.root.beginPairingReset(), false)
        panel.root.closeRemoval()
        assert.equal(panel.closed, true)
        assert.equal(panel.root.removalMode, true)
        assert.equal(c.root.removalBusy, true)
        assert.equal(c.launches.length, 0)
        c.removalProcess.running = false
        c.root.handleRemovalExit(exitCode, 0)
        assert.equal(c.root.removalStep, exitCode ? "error" : "verifying")
        assert.equal(c.removalProcessTimer.running, false)
        c.root.reconcileRemoval()
        assert.equal(c.root.removalStep, exitCode ? "error" : "complete")
        assert.equal(c.launches.length, !exitCode && mode ? 1 : 0)
        c.root.handleRemovalExit(0, 0) // Duplicate callback cannot relaunch.
        c.root.reconcileRemoval()
        assert.equal(c.launches.length, !exitCode && mode ? 1 : 0)
      }
    }
  }
})

test("abnormal or missing exit status fails closed even with zero numeric exit", () => {
  for (const status of [1, undefined]) {
    const c = controller()
    c.root.beginRemoval()
    c.root.confirmRemoval(true)
    c.removalProcess.running = false
    c.root.handleRemovalExit(0, status)
    cleaned(c)
    c.root.reconcileRemoval()
    assert.equal(c.root.removalStep, "error")
    assert.equal(c.root.removalExitCode, 0)
    assert.equal(c.root.removalExitStatus, status === undefined ? -1 : 1)
    assert.equal(c.launches.length, 0)
  }
})
