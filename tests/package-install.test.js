const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const test = require("node:test")
const Commands = require("../lib/Commands.js")
const Contract = require("../lib/Contract.js")
const Dashboard = require("../lib/Dashboard.js")
const Setup = require("../lib/Setup.js")

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")
const service = read("Service.qml")

// Execute the actual QML controller methods with inert processes/timers. No
// daemon, systemd, Bluetooth, clipboard or package-manager process is launched.
function controller(overrides = {}) {
  const context = { Contract, Commands, root: {
    setupActive: true, daemonAvailable: false, apiCompatible: false, setupStep: "install",
    setupBusy: false, resetSetupHandoffCheck() {}, startPendingRefresh() {},
    reconcileSetupHandoff() {}, reconcilePairingReset() {}, reconcileRemoval() {},
    refresh() { this.refreshing = true; this.refreshCalls = (this.refreshCalls || 0) + 1 },
    ...overrides
  }, writes: [] }
  for (const name of ["setupDoctorProcess", "setupProcess", "setupStopProcess",
    "setupEnableProcess", "statusProcess", "serviceProcess", "serviceEnabledProcess"])
    context[name] = { running: false }
  context.setupProcess.write = text => context.writes.push(text)
  context.setupInstallTimer = {
    running: false,
    start() { this.running = true },
    stop() { this.running = false }
  }
  vm.createContext(context)
  for (const name of ["startSetupChecks", "checkSetupDependency", "finishSetupDependencyCheck",
    "parseVersionResult", "finishVersionCheck", "beginDataRefresh", "finishDataRefresh",
    "handleStatusLine", "parseStatusResult", "handleDoctor", "continueSetup", "beginSetupProcess",
    "handleSetupLine", "confirmPairing", "cancelSetup", "resetCanceledSetup",
    "finishCanceledSetupIfReady"]) {
    const start = service.indexOf(`  function ${name}(`)
    assert.notEqual(start, -1)
    const end = service.indexOf("\n  }", start) + 4
    vm.runInContext(service.slice(start, end), context)
    context.root[name] = context[name]
  }
  return context
}

function reportVersion(c, output = read("tests/fixtures/version.json"), exitCode = 0) {
  c.root._versionOutput = output
  c.root.finishVersionCheck(exitCode)
}

function reportStatus(c, output) {
  c.root.handleStatusLine(output)
  c.root.parseStatusResult(0)
  c.root._statusDone = c.root._serviceDone = c.root._serviceEnabledDone = true
  c.root.finishDataRefresh()
}

function assertNoPairingMutation(c) {
  for (const name of ["setupStopProcess", "setupProcess", "setupEnableProcess"])
    assert.equal(c[name].running, false, name)
  assert.deepEqual(c.writes, [])
}

test("public recipe is pinned separately from daemon source with no duplicate recipe", () => {
  assert.equal(fs.existsSync(path.join(__dirname, "../packaging/ancs-bridge/PKGBUILD")), false)
  const guide = read("docs/daemon-package.md")
  assert.match(guide, /7cfbe8ba8a0efe7ce7f11c59ec5768299beff9ab/)
  assert.match(guide, /0\.2\.0-1/)
  assert.equal(Commands.INSTALL_RECIPE_COMMIT, "2c61b5ef421366892e10046411dc34af18fd182c")
  assert.match(guide, new RegExp(Commands.INSTALL_RECIPE_COMMIT))
  assert.ok(Commands.INSTALL_INSTRUCTIONS.includes("git checkout --detach " + Commands.INSTALL_RECIPE_COMMIT + " &&"))
  assert.doesNotMatch(Commands.INSTALL_INSTRUCTIONS, /omarchy-iphone-notifications\.git|refs\/heads|refs\/tags|git pull/)
})

test("copy/open action never executes the build, including when all copied text is pasted", () => {
  assert.deepEqual(Commands.INSTALL_TERMINAL_ARGV, ["omarchy", "launch", "terminal"])
  assert.match(Commands.INSTALL_INSTRUCTIONS, /git clone --no-checkout https:\/\/github.com\/mateuszkowalczyk\/ancs-bridge.git ancs-bridge-build &&/)
  assert.match(Commands.INSTALL_INSTRUCTIONS, /less PKGBUILD/)
  assert.match(Commands.INSTALL_INSTRUCTIONS, /# Only after review, TYPE separately: makepkg --syncdeps --install/)
  assert.match(Commands.INSTALL_INSTRUCTIONS, /# systemctl --user restart ancs-bridge\.service/)
  const executable = Commands.INSTALL_INSTRUCTIONS.split("\n").filter(line => !line.startsWith("#")).join("\n")
  assert.doesNotMatch(executable, /makepkg|pacman|sudo|curl|cargo|systemctl|ancs-bridge setup/)
  const panel = read("Panel.qml")
  assert.match(panel, /Quickshell.execDetached\(\["wl-copy", Commands.INSTALL_INSTRUCTIONS\]\)/)
  assert.match(panel, /Quickshell.execDetached\(Commands.INSTALL_TERMINAL_ARGV\)/)
  assert.match(panel, /text: "Copy & open terminal"/)
  assert.match(panel, /Flow \{\s+id: setupActions\s+width: parent\.width\s+visible: root\.setupStep !== "install"/)
  assert.match(panel, /Row \{\s+id: setupInstallActions\s+visible: root\.setupStep === "install"[\s\S]+text: "Copy & open terminal"[\s\S]+text: "Check again"[\s\S]+text: "Cancel"/)
  assert.match(panel, /setupInstallActions\.implicitWidth \+ panel\.padding \* 2 \+ Style\.space\(4\)/)
  assert.match(panel, /root\.setupVisible && root\.setupStep === "install"[\s\S]+root\.setupInstallWidth/)
  assert.match(panel, /if \(root\.setupStep === "install"\) return 3/)
  assert.match(panel, /else if \(root\.setupActionIndex === 1\) setup\.checkSetupDependency\(\)\n      else root\.cancelSetup\(\)/)
  assert.match(Setup.stepMessage("install"), /restart the user service if it was running.*Keep your existing iPhone pairing/)
  assert.doesNotMatch(Setup.stepMessage("install"), /base-devel|Rust|cargo|pkgconf|less|dependency/i)
})

test("missing and incompatible daemons can reach and stay on the pinned install route", () => {
  for (const [expected, exitCode, output] of [
    ["INSTALL REQUIRED", 127, ""],
    ["UPGRADE REQUIRED", 0, '{"apiVersion":1,"version":"0.1.0"}'],
    ["UPGRADE REQUIRED", 0, '{"apiVersion":1,"version":"0.2.1"}'],
    ["UPGRADE REQUIRED", 0, '{"apiVersion":2,"version":"0.2.0"}'],
    ["UPGRADE REQUIRED", 0, "not JSON"]
  ]) {
    const c = controller()
    c.root.startSetupChecks()
    assert.equal(c.root.refreshCalls, 1)
    assert.equal(c.root.checkSetupDependency(), false)
    reportVersion(c, output, exitCode)
    assert.equal(Dashboard.compactModel(c.root).status, expected)
    assert.equal(c.root.setupStep, "install")
    assert.equal(c.setupInstallTimer.running, true)
    assert.equal(c.statusProcess.running, false)
    assert.equal(c.setupDoctorProcess.running, false)
    assert.equal(c.root.continueSetup(), false)
    assert.equal(c.root.checkSetupDependency(), true)
    assertNoPairingMutation(c)
  }
})

test("a compatible fresh install continues to prep and checks again before stopping the service", () => {
  const c = controller()
  c.root.startSetupChecks()
  reportVersion(c)
  reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
  assert.equal(c.setupInstallTimer.running, false)
  assert.equal(c.setupDoctorProcess.running, true)
  c.setupDoctorProcess.running = false
  c.root.handleDoctor(0, read("tests/fixtures/doctor-pass.json"))
  assert.equal(c.root.setupStep, "pairingReset")
  assertNoPairingMutation(c)
  assert.equal(c.root.continueSetup(), true)
  assertNoPairingMutation(c)
  reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
  assert.equal(c.root.setupStep, "install")
  assertNoPairingMutation(c)

  c.root.checkSetupDependency()
  reportVersion(c)
  reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
  c.setupDoctorProcess.running = false
  c.root.handleDoctor(0, read("tests/fixtures/doctor-pass.json"))
  c.root.continueSetup()
  reportVersion(c)
  reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
  assert.equal(c.root.setupStep, "pairing")
  assert.equal(c.setupStopProcess.running, true)
  assert.equal(c.setupProcess.running, false)
})

test("upgrading a configured phone returns to the dashboard without starting doctor or pairing", () => {
  for (const fixture of ["status-ready-live.json", "status-ready-stale.json"]) {
    const c = controller()
    c.root.startSetupChecks()
    reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
    c.root.checkSetupDependency()
    reportVersion(c)
    reportStatus(c, read(`tests/fixtures/${fixture}`))
    assert.equal(c.root.setupActive, false)
    assert.equal(c.root.setupStep, "idle")
    assert.equal(c.root.status.deviceAddress, "AA:BB:CC:DD:EE:FF")
    assert.equal(c.setupInstallTimer.running, false)
    assert.equal(c.setupDoctorProcess.running, false)
    assertNoPairingMutation(c)
  }
})

test("a compatible executable with unreadable status cannot proceed to pairing", () => {
  const c = controller()
  c.root.startSetupChecks()
  reportVersion(c)
  reportStatus(c, "not JSON")
  assert.equal(c.root.setupStep, "error")
  assert.equal(c.setupDoctorProcess.running, false)
  assertNoPairingMutation(c)
})

test("cancel clears the setup dependency request but leaves the shared refresh running", () => {
  const c = controller()
  c.root.startSetupChecks()
  assert.equal(c.root.cancelSetup(), true)
  assert.equal(c.root.refreshing, true)
  assert.equal(c.root.setupActive, false)
  assert.equal(c.setupInstallTimer.running, false)
  reportVersion(c)
  reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
  assert.equal(c.root.setupStep, "idle")
  assert.equal(c.setupDoctorProcess.running, false)
  assertNoPairingMutation(c)
})

test("fresh-pair and existing-bond fixtures send the same exact JSONL commands", () => {
  const confirmationLines = read("tests/fixtures/setup-events.jsonl").trim().split("\n")
    .filter(line => JSON.parse(line).event === "confirmation-request")
  for (const line of confirmationLines) {
    for (const [command, step] of [["confirm", "allowNotifications"], ["reject", "error"], ["cancel", "canceling"]]) {
      const c = controller({ apiCompatible: true })
      c.setupProcess.running = true
      c.root.handleSetupLine(line)
      assert.equal(c.root.setupStep, "confirmation")
      const event = JSON.parse(line)
      assert.equal(c.root.setupPasskey, event.passkey || "")
      assert.equal(c.root.setupExistingBond, event.kind === "existing-bond")
      if (command === "cancel") c.root.cancelSetup()
      else c.root.confirmPairing(command === "confirm")
      assert.equal(c.root.setupStep, step)
      assert.deepEqual(c.writes, [`{"v":1,"command":"${command}"}\n`])
    }
  }
})
