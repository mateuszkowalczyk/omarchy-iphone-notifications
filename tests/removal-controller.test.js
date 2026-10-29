const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const test = require("node:test")
const Commands = require("../lib/Commands.js")
const Contract = require("../lib/Contract.js")
const IntegrationRemoval = require("../lib/IntegrationRemoval.js")

const source = fs.readFileSync(path.join(__dirname, "../Service.qml"), "utf8")

// Exercise actual service methods; all external effects are inert spies.
function controller(launch = () => {}) {
  const root = {
    daemonAvailable: true, apiCompatible: true,
    status: { state: "ready", deviceAddress: "AA:BB:CC:DD:EE:FF", stale: false },
    removalActive: false, removalStep: "idle", removalMaxChecks: 5,
    setupActive: false, serviceChanging: false, pairingResetActive: false,
    serviceState: "active", serviceEnabledState: "enabled", commandError: "",
    refresh() { this.refreshCalls = (this.refreshCalls || 0) + 1 }
  }
  for (const name of ["removalAvailable", "serviceToggleAvailable", "pairingResetAvailable"]) {
    const expression = source.match(new RegExp(`readonly property bool ${name}: ([\\s\\S]*?)(?=\\n  (?:readonly |property |\\n))`))[1]
    Object.defineProperty(root, name, { get() { return vm.runInContext(expression, context) } })
  }
  const context = vm.createContext({ root, Commands, Contract, IntegrationRemoval,
    PairingReset: { eligible: () => true },
    Quickshell: { execDetached(argv) { context.launches.push(Array.from(argv)); launch() } },
    launches: [], removalProcess: { running: false }, serviceControlProcess: { running: false },
    removalTimer: { running: false, stop() { this.running = false }, restart() { this.running = true } }
  })
  for (const name of ["beginRemoval", "confirmRemoval", "cancelRemoval", "retryRemoval",
    "backFromRemoval", "finishRemoval", "resetRemovalState", "handleRemovalExit",
    "reconcileRemoval", "beginSetup", "toggleService", "beginPairingReset", "parseVersionResult"]) {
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
  c.root.handleRemovalExit(0)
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
    c.root.handleRemovalExit(0)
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
    c.root.handleRemovalExit(0)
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
      teardown(c, mode)
      cleaned(c)
      if (failure === "teardown") c.root.handleRemovalExit(1)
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
      c.root.handleRemovalExit(0)
      cleaned(c)
      c.root.commandError = ""
      c.root.reconcileRemoval()
      assert.equal(c.root.removalStep, "complete")
      assert.equal(c.launches.length, mode ? 1 : 0)
    }
  }
})

test("incompatible or missing post-teardown daemon cannot provide successful verification", () => {
  for (const [code, output] of [[127, ""], [0, '{"apiVersion":2,"version":"0.1.0"}'], [0, "bad"]]) {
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
    assert.match(copy, /Linux-side iPhone pairing were removed/)
    assert.match(copy, /forget “omarchy”/)
    assert.match(copy, /plugin remains installed/)
    assert.doesNotMatch(copy, /terminal was opened|package (?:was removed|removal succeeded)/i)
    assert.match(copy, /separately/)
    assert.equal(c.root.finishRemoval(), true)
    assert.equal(c.root.removalActive, false)
  }
})
