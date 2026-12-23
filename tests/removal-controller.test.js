const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const test = require("node:test")
const Commands = require("../lib/Commands.js")
const Contract = require("../lib/Contract.js")
const IntegrationRemoval = require("../lib/IntegrationRemoval.js")
const PairingReset = require("../lib/PairingReset.js")
const Dashboard = require("../lib/Dashboard.js")

const source = fs.readFileSync(path.join(__dirname, "../Service.qml"), "utf8")
const fixture = name => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")
const ready = Contract.parseStatus(fixture("status-ready-live.json"))

// Exercise actual service methods; all external effects are inert spies.
function controller(launch = () => {}) {
  const root = {
    daemonAvailable: true, apiCompatible: true,
    status: ready,
    removalActive: false, removalStep: "idle", removalMaxChecks: 5,
    removalNoticeAfterMs: 30000,
    setupActive: false, serviceChanging: false, pairingResetActive: false,
    serviceActive: true, serviceState: "active", serviceEnabledState: "enabled",
    serviceControlAction: "", serviceControlError: "", commandError: "",
    reconcileSetupHandoff() {}, finishSetupDependencyCheck() {}
  }
  Object.defineProperty(root, "uiState", { get() {
    return Contract.uiStateFor(root.status, root.daemonAvailable, root.apiCompatible, root.serviceActive, root.commandError)
  } })
  for (const name of ["removalAvailable", "serviceToggleAvailable", "pairingResetAvailable"]) {
    const expression = source.match(new RegExp(`readonly property bool ${name}: ([\\s\\S]*?)(?=\\n  (?:readonly |property |\\n))`))[1]
    Object.defineProperty(root, name, { get() { return vm.runInContext(expression, context) } })
  }
  const context = vm.createContext({ root, Commands, Contract, IntegrationRemoval, PairingReset,
    Quickshell: { execDetached(argv) { context.launches.push(Array.from(argv)); launch() } },
    deferred: [], Qt: { callLater(fn) { context.deferred.push(fn) } },
    launches: [], removalProcess: { running: false }, serviceControlProcess: { running: false },
    pairingResetProcess: { running: false },
    versionProcess: { running: false, startDocument() { this.running = true } }, statusProcess: { running: false },
    serviceProcess: { running: false },
    serviceEnabledProcess: { running: false, startDocument() { this.running = true } },
    pairingResetTimer: { running: false, stop() { this.running = false }, restart() { this.running = true } },
    removalTimer: { running: false, stop() { this.running = false }, restart() { this.running = true } },
    removalProcessTimer: { running: false, stop() { this.running = false }, restart() { this.running = true } }
  })
  for (const name of ["beginRemoval", "confirmRemoval", "cancelRemoval", "retryRemoval",
    "backFromRemoval", "finishRemoval", "resetRemovalState", "handleRemovalExit",
    "startRemovalMonitor", "checkRemovalProcess", "reconcileRemoval", "launchRemovalTeardown",
    "beginSetup", "toggleService", "finishServiceControlCheck", "handleServiceControlExit",
    "beginPairingReset", "retryPairingReset", "handlePairingResetExit", "reconcilePairingReset",
    "requestActionRefresh", "finishMutationCheck", "finishTeardownCheck",
    "refresh", "startPendingRefresh", "parseVersionResult", "finishVersionCheck",
    "beginDataRefresh", "finishDataRefresh", "handleStatusLine", "parseStatusResult",
    "finishStatusCheck", "finishServiceActiveCheck", "finishServiceEnabledCheck"]) {
    const start = source.indexOf(`  function ${name}(`)
    assert.notEqual(start, -1)
    const end = source.indexOf("\n  }", start) + 4
    vm.runInContext(source.slice(start, end), context)
    root[name] = context[name]
  }
  root.refresh = function() { this.refreshCalls = (this.refreshCalls || 0) + 1 }
  return context
}

function reportVersion(c, output = fixture("version.json")) {
  c.versionProcess.running = false
  c.root.finishVersionCheck(0, output)
}

function reportData(c, activeExit, status = ready, enabled = "enabled") {
  reportDataOutput(c, activeExit, JSON.stringify(status), 0, enabled)
}

function reportDataOutput(c, activeExit, output, statusExit = 0, enabled = "enabled") {
  c.root.handleStatusLine(output)
  c.root.finishStatusCheck(statusExit)
  c.root.finishServiceActiveCheck(activeExit)
  c.root.finishServiceEnabledCheck(enabled)
}

function missingBond() {
  return Contract.statusForFixture({ ...ready, state: "error",
    reasonCode: "configured-device-not-bonded", connected: false, servicesResolved: false,
    ancsAvailable: false, subscribed: false })
}

function cleaned(c) {
  c.root.status = { state: "unconfigured", deviceAddress: null, stale: false }
  c.root.serviceState = "inactive"
  c.root.serviceEnabledState = "disabled"
}

function teardown(c, mode) {
  assert.equal(c.root.beginRemoval(), true)
  assert.equal(c.root.confirmRemoval(mode), true)
  c.root.finishMutationCheck()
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
    assert.equal(c.root.removalStep, "checking")
    assert.equal(c.removalProcess.running, false)
    c.root.finishMutationCheck()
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
    c.root.finishMutationCheck()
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
      c.root.finishMutationCheck()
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
      c.root.commandError = ""
      if (failure === "teardown") {
        c.root.status = ready
        c.root.finishMutationCheck()
        assert.equal(c.removalProcess.running, true)
        c.removalProcess.running = false
        c.root.handleRemovalExit(0, 0)
        cleaned(c)
        c.root.reconcileRemoval()
      } else {
        cleaned(c)
        c.root.finishMutationCheck()
        assert.equal(c.removalProcess.running, false, "retry verified the existing teardown")
      }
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
    assert.equal(c.root.parseVersionResult(code, output), false)
    c.root.reconcileRemoval()
    assert.equal(c.root.removalStep, "error")
    assert.equal(c.launches.length, 0)
  }
})

test("removal Confirm and Retry wait for a fresh compatible snapshot of the selected phone", () => {
  const c = controller()
  c.root.refresh = c.refresh
  c.root.refresh()
  reportVersion(c)
  const panel = panelController(c)
  assert.equal(c.root.beginRemoval(), true)
  panel.root.removalActionIndex = 1
  panel.root.activateRemovalAction()
  assert.equal(c.root.removalStep, "checking")
  assert.equal(c.root.removalRemovePackage, true)
  assert.equal(c.root.retryRemoval(), false)
  assert.equal(c.root.toggleService(), false)
  assert.equal(c.root.beginSetup(), false)
  reportData(c, 0)
  assert.equal(c.removalProcess.running, false)
  assert.equal(c.root.removalStep, "checking")
  c.deferred.shift()()
  reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
  assert.equal(c.removalProcess.running, false)
  assert.equal(c.root.removalStep, "error")
  assert.equal(c.root.removalErrorCode, "compatible-daemon-required")
  assert.match(IntegrationRemoval.stepMessage("error", c.root.removalErrorCode, true), /requires ancs-bridge 0\.2\.0/)

  panel.root.removalActionIndex = 0
  panel.root.activateRemovalAction()
  reportVersion(c)
  reportData(c, 0, { ...ready, deviceAddress: "FE:DC:BA:98:76:54" })
  assert.equal(c.root.removalErrorCode, "cleanup-target-unavailable")
  assert.equal(c.removalProcess.running, false)

  panel.root.activateRemovalAction()
  reportVersion(c)
  reportData(c, 0)
  assert.equal(c.root.removalStep, "cleaning")
  assert.equal(c.root.removalRemovePackage, true)
  assert.equal(c.removalProcess.running, true)
  assert.equal(c.launches.length, 0)
})

test("verified removal ignores a cleanup snapshot begun before the process exited", () => {
  const c = controller()
  c.root.refresh = c.refresh
  const unconfigured = Contract.parseStatus(fixture("status-unconfigured.json"))
  c.root.beginRemoval()
  c.root.confirmRemoval(true)
  reportVersion(c)
  reportData(c, 0)
  assert.equal(c.removalProcess.running, true)
  c.root.refresh()
  reportVersion(c)
  c.removalProcess.running = false
  c.root.handleRemovalExit(0, 0)
  reportData(c, 3, unconfigured, "disabled")
  assert.equal(c.root.removalStep, "verifying")
  assert.equal(c.launches.length, 0)
  c.deferred.shift()()
  reportVersion(c)
  reportData(c, 3, unconfigured, "disabled")
  assert.equal(c.root.removalStep, "complete")
  assert.equal(c.launches.length, 1)
})

test("missing-bond reset revalidates both the daemon and missing-bond evidence", () => {
  const c = controller()
  c.root.refresh = c.refresh
  c.root.status = missingBond()
  assert.equal(c.root.beginPairingReset(), true)
  assert.equal(c.root.pairingResetStep, "checking")
  assert.equal(c.root.beginRemoval(), false)
  assert.equal(c.pairingResetProcess.running, false)
  reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
  assert.equal(c.root.pairingResetErrorCode, "compatible-daemon-required")
  assert.equal(c.pairingResetProcess.running, false)

  assert.equal(c.root.retryPairingReset(), true)
  reportVersion(c)
  reportData(c, 0)
  assert.equal(c.root.pairingResetErrorCode, "cleanup-target-unavailable")
  assert.equal(c.pairingResetProcess.running, false)

  assert.equal(c.root.retryPairingReset(), true)
  reportVersion(c)
  reportData(c, 0, missingBond())
  assert.equal(c.root.pairingResetStep, "cleaning")
  assert.equal(c.pairingResetProcess.running, true)
})

test("stopped partial teardown permits Retry only for the originally authorized iPhone", () => {
  const stopped = Contract.parseStatus(fixture("status-not-running.json"))
  const unconfigured = Contract.parseStatus(fixture("status-unconfigured.json"))
  for (const reset of [false, true]) {
    const c = controller()
    c.root.refresh = c.refresh
    const step = reset ? "pairingResetStep" : "removalStep"
    const error = reset ? "pairingResetErrorCode" : "removalErrorCode"
    const attempted = reset ? "pairingResetTeardownAttempted" : "removalTeardownAttempted"
    const child = reset ? c.pairingResetProcess : c.removalProcess
    const retry = reset ? c.root.retryPairingReset : c.root.retryRemoval
    const check = (status) => { reportVersion(c); reportData(c, 3, status, "disabled") }
    const finishTeardown = (exit) => {
      child.running = false
      if (reset) c.root.handlePairingResetExit(exit)
      else c.root.handleRemovalExit(exit, 0)
    }

    c.root.status = stopped
    assert.equal(c.root.beginRemoval(), false)
    assert.equal(c.root.beginPairingReset(), false)
    const initial = reset ? missingBond() : ready
    c.root.status = initial
    if (reset) assert.equal(c.root.beginPairingReset(), true)
    else {
      assert.equal(c.root.beginRemoval(), true)
      assert.equal(c.root.confirmRemoval(true), true)
    }
    check(stopped)
    assert.equal(c.root[error], "cleanup-target-unavailable", "initial action still requires live status")
    assert.equal(child.running, false)

    assert.equal(retry(), true)
    check(initial)
    assert.equal(child.running, true)
    c.root[attempted] = true // The actual teardown child emitted started.
    finishTeardown(1)
    assert.equal(c.root[step], "error")
    assert.equal(retry(), true)
    check({ ...stopped, deviceAddress: "FE:DC:BA:98:76:54" })
    assert.equal(child.running, false)
    assert.equal(c.root[error], "cleanup-target-unavailable")

    assert.equal(retry(), true)
    check(stopped)
    assert.equal(c.root[step], "cleaning")
    assert.equal(child.running, true)
    assert.equal(c.launches.length, 0)
    finishTeardown(0)
    check(stopped)
    assert.equal(c.root[step], "verifying", "the stopped snapshot is not successful cleanup")
    assert.equal(c.launches.length, 0)
    c.root.refresh()
    check(unconfigured)
    assert.equal(c.root[step], reset ? "idle" : "complete")
    assert.equal(c.launches.length, reset ? 0 : 1)
  }
})

test("the dashboard toggle recovers from missing or malformed status to a valid stopped daemon", () => {
  const c = controller()
  c.root.refresh = c.refresh
  for (const output of ["", "{"]) {
    c.root.refresh()
    reportVersion(c)
    reportDataOutput(c, 3, output)
    assert.equal(c.root.serviceToggleAvailable, false)
    assert.equal(c.root.toggleService(), false)
    assert.equal(c.serviceControlProcess.running, false)
  }

  c.root.refresh()
  reportVersion(c)
  reportDataOutput(c, 3, fixture("status-not-running.json"))
  assert.equal(Dashboard.compactModel(c.root).status, "STOPPED")
  assert.equal(c.root.serviceToggleAvailable, true)
})

test("a failed post-click status check cancels start and stop even after an earlier valid refresh", () => {
  for (const activeExit of [0, 3]) {
    const c = controller()
    c.root.refresh = c.refresh
    const validOutput = fixture(activeExit === 0 ? "status-ready-live.json" : "status-not-running.json")
    const refresh = (output, statusExit) => {
      reportVersion(c)
      reportDataOutput(c, activeExit, output, statusExit)
    }

    c.root.refresh()
    refresh(validOutput)
    for (const [output, statusExit] of [["", 0], ["{", 0], [validOutput, 1]]) {
      c.root.refresh()
      reportVersion(c)
      assert.equal(c.root.toggleService(), true)
      reportDataOutput(c, activeExit, validOutput)
      assert.equal(c.serviceControlProcess.running, false)
      c.deferred.shift()()
      refresh(output, statusExit)
      assert.equal(c.serviceControlProcess.running, false)
      assert.equal(c.root.serviceToggleAvailable, false)
      assert.equal(c.root.serviceChanging, false)

      c.root.refresh()
      refresh(validOutput)
      assert.equal(c.serviceControlProcess.running, false, "recovery must not replay the cancelled click")
    }

    assert.equal(c.root.toggleService(), true)
    refresh(validOutput)
    assert.equal(c.serviceControlProcess.running, true)
    assert.equal(c.root.serviceControlAction, activeExit === 0 ? "stop" : "start")
  }
})

test("toggle rechecks compatibility and does not invert a service already in the requested state", () => {
  const c = controller()
  c.root.refresh = c.refresh
  c.root.refresh()
  reportVersion(c)
  assert.equal(c.root.toggleService(), true)
  assert.equal(c.root.toggleService(), false)
  assert.equal(c.root.beginRemoval(), false)
  reportData(c, 0)
  assert.equal(c.serviceControlProcess.running, false)
  c.deferred.shift()()
  reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
  assert.equal(c.serviceControlProcess.running, false)
  assert.equal(c.root.serviceChanging, false)
  assert.equal(Dashboard.compactModel(c.root).status, "UPGRADE REQUIRED")

  c.root.refresh()
  reportVersion(c)
  reportData(c, 0)
  assert.equal(c.root.toggleService(), true)
  reportVersion(c)
  reportData(c, 3)
  assert.equal(c.serviceControlProcess.running, false)
  assert.equal(c.root.serviceChanging, false)
  assert.equal(Dashboard.compactModel(c.root).status, "STOPPED")
})

test("successful start or stop stays unknown on a failed probe and reconciles on a valid one", () => {
  for (const desiredActive of [true, false]) {
    const c = controller()
    c.root.refresh = c.refresh
    c.root.serviceActive = !desiredActive
    c.root.serviceState = desiredActive ? "inactive" : "active"
    assert.equal(c.root.toggleService(), true)
    assert.equal(c.serviceControlProcess.running, false)
    reportVersion(c)
    reportData(c, desiredActive ? 3 : 0)
    assert.equal(c.serviceControlProcess.running, true)
    assert.equal(c.root.serviceControlAction, desiredActive ? "start" : "stop")
    c.serviceControlProcess.running = false
    c.root.handleServiceControlExit(0)
    reportVersion(c)
    reportData(c, 127)
    assert.equal(Dashboard.compactModel(c.root).status, "SERVICE UNKNOWN")
    assert.equal(c.root.serviceControlError, "")
    assert.equal(c.root.serviceChanging, true)
    assert.equal(c.root.toggleService(), false)
    c.root.refresh()
    reportVersion(c)
    reportData(c, desiredActive ? 0 : 3)
    assert.equal(c.root.serviceChanging, false)
    assert.equal(c.root.serviceStarting, false)
    assert.equal(c.root.serviceControlError, "")
    assert.equal(c.root.serviceToggleAvailable, true)
    assert.equal(Dashboard.compactModel(c.root).status, desiredActive ? "READY" : "STOPPED")
  }
})

test("0.2.0 missing bond recovery waits for verified daemon-owned teardown", () => {
  const c = controller()
  assert.equal(c.root.parseVersionResult(0, fixture("version.json")), true)
  c.root.status = missingBond()
  assert.equal(c.root.beginPairingReset(), true)
  c.root.finishMutationCheck()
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
  for (const step of ["confirm", "checking", "cleaning", "verifying", "error", "complete"]) {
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
    c.root.finishMutationCheck()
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
    c.root.finishMutationCheck()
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
          && ["checking", "cleaning", "verifying"].includes(c.root.removalStep) })
        c.root.beginRemoval()
        c.root.confirmRemoval(mode)
        c.root.finishMutationCheck()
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
    c.root.finishMutationCheck()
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
