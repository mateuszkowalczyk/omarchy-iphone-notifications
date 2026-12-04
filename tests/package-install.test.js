const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const vm = require("node:vm")
const test = require("node:test")
const { spawnSync } = require("node:child_process")
const Commands = require("../lib/Commands.js")
const Contract = require("../lib/Contract.js")
const Dashboard = require("../lib/Dashboard.js")

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")
const service = read("Service.qml")

// Execute the actual QML controller methods with inert processes/timers. No
// daemon, systemd, Bluetooth, clipboard or package-manager process is launched.
function controller(overrides = {}) {
  const context = { Contract, Commands, root: {
    setupActive: true, daemonAvailable: false, apiCompatible: false, setupStep: "install",
    setupHandoffAuthorized: false,
    setupBusy: false, setupHandoffMaxChecks: 2, reconcilePairingReset() {}, reconcileRemoval() {},
    ...overrides
  }, writes: [], deferred: [] }
  context.Qt = { callLater(fn) { context.deferred.push(fn) } }
  for (const name of ["setupDoctorProcess", "setupProcess", "setupStopProcess",
    "setupEnableProcess", "versionProcess", "statusProcess", "serviceProcess", "serviceEnabledProcess"])
    context[name] = { running: false, startDocument() { this.running = true } }
  context.setupProcess.write = text => context.writes.push(text)
  context.setupInstallTimer = {
    running: false,
    start() { this.running = true },
    stop() { this.running = false }
  }
  context.setupHandoffTimer = {
    running: false,
    restart() { this.running = true },
    stop() { this.running = false }
  }
  vm.createContext(context)
  const doneAvailable = service.match(/readonly property bool setupDoneAvailable: ([^\n]+(?:\n    &&[^\n]+)*)/)[1]
  Object.defineProperty(context.root, "setupDoneAvailable", { get: () => vm.runInContext(doneAvailable, context) })
  for (const name of ["startSetupChecks", "checkSetupDependency", "finishSetupDependencyCheck",
    "refresh", "startPendingRefresh", "requestActionRefresh", "finishMutationCheck", "parseVersionResult", "finishVersionCheck",
    "beginDataRefresh", "finishDataRefresh", "finishStatusCheck", "finishServiceActiveCheck",
    "finishServiceEnabledCheck", "handleStatusLine", "parseStatusResult", "handleDoctor",
    "continueSetup", "beginSetupProcess", "handleSetupLine", "confirmPairing", "cancelSetup",
    "resetCanceledSetup", "finishCanceledSetupIfReady", "requestSetupHandoff", "finishSetupProcess",
    "finishSetup", "finishSetupEnable", "finishSetupStop",
    "reconcileSetupHandoff", "resetSetupHandoffCheck", "retrySetup"]) {
    const start = service.indexOf(`  function ${name}(`)
    assert.notEqual(start, -1)
    const end = service.indexOf("\n  }", start) + 4
    vm.runInContext(service.slice(start, end), context)
    context.root[name] = context[name]
  }
  return context
}

function reportVersion(c, output = read("tests/fixtures/version.json"), exitCode = 0) {
  c.versionProcess.running = false
  c.root.finishVersionCheck(exitCode, output)
}

function reportStatus(c, output, activeExit = 3, enabled = "disabled") {
  c.root.handleStatusLine(output)
  c.root.finishStatusCheck(0)
  c.root.finishServiceActiveCheck(activeExit)
  c.root.finishServiceEnabledCheck(enabled)
}

function assertNoPairingMutation(c) {
  for (const name of ["setupStopProcess", "setupProcess", "setupEnableProcess"])
    assert.equal(c[name].running, false, name)
  assert.deepEqual(c.writes, [])
}

test("public recipe is pinned separately from daemon source with no duplicate recipe", () => {
  assert.equal(fs.existsSync(path.join(__dirname, "../packaging/ancs-bridge/PKGBUILD")), false)
  const guide = read("docs/daemon-package.md")
  assert.match(guide, /e19e2869441646d72f3a4090270e98e4cf368fc6/)
  assert.match(guide, /0\.2\.0-2/)
  assert.equal(Commands.INSTALL_RECIPE_COMMIT, "2eb58959d155f14677d49a656f5665a7ac3cebd0")
  assert.match(guide, new RegExp(Commands.INSTALL_RECIPE_COMMIT))
  assert.ok(Commands.INSTALL_INSTRUCTIONS.includes("git checkout --detach " + Commands.INSTALL_RECIPE_COMMIT + " &&"))
  assert.doesNotMatch(Commands.INSTALL_INSTRUCTIONS, /omarchy-iphone-notifications\.git|refs\/heads|refs\/tags|git pull/)
})

test("the copied command stops at recipe review and never proceeds after an error", () => {
  const steps = [
    "git clone --no-checkout https://github.com/mateuszkowalczyk/ancs-bridge.git ancs-bridge-build",
    "cd ancs-bridge-build",
    "git checkout --detach " + Commands.INSTALL_RECIPE_COMMIT,
    "less PKGBUILD"
  ]
  // Only run the known command, with the executables on PATH replaced by inert fixtures.
  assert.equal(Commands.INSTALL_INSTRUCTIONS, steps.join(" && "))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "recipe-review-"))
  try {
    fs.writeFileSync(path.join(dir, "git"), `#!/bin/sh
printf 'git %s\\n' "$*" >> "$LOG"
[ "$FAIL" != "$1" ] || exit 1
if [ "$1" = clone ] && [ "$FAIL" != cd ]; then
  /usr/bin/mkdir ancs-bridge-build
fi
`, { mode: 0o700 })
    fs.writeFileSync(path.join(dir, "less"), `#!/bin/sh
printf 'less %s\\n' "$*" >> "$LOG"
`, { mode: 0o700 })

    for (const [fail, expected] of [
      ["clone", [steps[0]]],
      ["cd", [steps[0]]],
      ["checkout", [steps[0], steps[2]]],
      ["", [steps[0], steps[2], steps[3]]]
    ]) {
      const cwd = fs.mkdtempSync(path.join(dir, "case-"))
      const log = path.join(cwd, "log")
      const run = spawnSync("/bin/sh", ["-c", Commands.INSTALL_INSTRUCTIONS], {
        cwd, env: { PATH: dir, FAIL: fail, LOG: log }, encoding: "utf8", timeout: 1000
      })
      assert.equal(run.status === 0, !fail, run.stderr)
      assert.deepEqual(fs.readFileSync(log, "utf8").trimEnd().split("\n"), expected)
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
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
    assert.equal(c.versionProcess.running, true)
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

test("pairing Continue cannot reuse compatibility evidence from a pre-Continue refresh", () => {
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
  c.root.refresh()
  reportVersion(c)
  assert.equal(c.root.continueSetup(), true)
  reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
  assert.equal(c.root.setupStep, "checking")
  assertNoPairingMutation(c)
  c.deferred.shift()()
  assert.equal(c.versionProcess.running, true)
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
  c.setupStopProcess.running = false
  c.root.finishSetupStop(0)
  assert.equal(c.versionProcess.running, true)
  assert.equal(c.setupProcess.running, false)
  reportVersion(c)
  reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
  assert.equal(c.setupProcess.running, true)
})

test("pairing waits for compatibility evidence collected after the asynchronous stop", () => {
  for (const cancel of [false, true]) {
    const c = controller({ apiCompatible: true, setupStep: "pairing" })
    c.setupStopProcess.running = true
    c.root.refresh()
    reportVersion(c)
    c.setupStopProcess.running = false
    c.root.finishSetupStop(0)
    assert.equal(c.root.setupStep, "pairing")
    reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
    assert.equal(c.setupProcess.running, false)
    assert.equal(c.setupDoctorProcess.running, false)
    if (cancel) assert.equal(c.root.cancelSetup(), true)
    c.deferred.shift()()
    assert.equal(c.versionProcess.running, true)
    if (cancel) {
      reportVersion(c)
      reportStatus(c, read("tests/fixtures/status-unconfigured.json"))
      assert.equal(c.root.setupStep, "idle")
    } else {
      reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
      assert.equal(c.root.setupStep, "install")
    }
    assertNoPairingMutation(c)
  }
})

test("upgrading a configured phone keeps a manual restart reminder only for a running service", () => {
  for (const [fixture, active, retry] of [
    ["status-ready-live.json", true, false],
    ["status-ready-live.json", true, true],
    ["status-ready-stale.json", false, false]
  ]) {
    const c = controller()
    c.root.startSetupChecks()
    reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
    c.root.checkSetupDependency()
    reportVersion(c)
    if (retry) {
      reportStatus(c, "", 0, "enabled")
      assert.equal(c.root.setupStep, "error")
      assert.equal(c.root.retrySetup(), true)
      reportVersion(c)
    }
    reportStatus(c, read(`tests/fixtures/${fixture}`), active ? 0 : 3, active ? "enabled" : "disabled")
    if (active) {
      assert.equal(c.root.setupActive, true)
      assert.equal(c.root.setupStep, "upgradeComplete")
      assertNoPairingMutation(c)
      assert.equal(c.root.finishSetup(), true)
    }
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

test("permission confirmation survives loss of compatibility before or after setup exits", () => {
  for (const setupRunning of [false, true]) {
    const c = controller({ apiCompatible: false, setupStep: "allowNotifications",
      setupCompleteReceived: true })
    c.setupProcess.running = setupRunning
    assert.equal(c.root.continueSetup(), true)
    assert.equal(c.root.setupAllowConfirmed, true)
    if (setupRunning) {
      assert.equal(c.root.setupStep, "complete")
      assert.equal(c.setupEnableProcess.running, false)
      assert.equal(c.root.finishSetup(), false)
      assert.equal(c.versionProcess.running, false)
      c.setupProcess.running = false
      c.root.finishSetupProcess(0)
    }
    assert.equal(c.root.setupStep, "install")
    assert.equal(c.root.setupCompleteReceived, true)
    assertNoPairingMutation(c)
    reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
    assert.equal(c.root.setupStep, "install")
    assertNoPairingMutation(c)
    c.root.checkSetupDependency()
    reportVersion(c)
    reportStatus(c, read("tests/fixtures/status-ready-stale.json"))
    assert.equal(c.root.setupStep, "complete")
    assert.equal(c.root.finishSetup(), false)
    assert.equal(c.setupEnableProcess.running, true)
    assert.equal(c.setupDoctorProcess.running, false)
    assert.equal(c.setupStopProcess.running, false)
    assert.equal(c.setupProcess.running, false)
    c.setupEnableProcess.running = false
    c.root.finishSetupEnable(0)
    assert.equal(c.root.finishSetup(), true)
  }
})

test("permission confirmation does not authorize handoff if setup exits unsuccessfully", () => {
  const c = controller({ apiCompatible: false, setupStep: "allowNotifications",
    setupCompleteReceived: true })
  c.setupProcess.running = true
  assert.equal(c.root.continueSetup(), true)
  c.setupProcess.running = false
  c.root.finishSetupProcess(1)
  assert.equal(c.root.setupStep, "error")
  assert.equal(c.root.setupErrorCode, "setup-failed")
  assert.equal(c.root.setupHandoffAuthorized, false)
  assertNoPairingMutation(c)
})

test("handoff Retry checks a fresh compatible daemon and retains pairing and permission", () => {
  const c = controller({ apiCompatible: true, setupStep: "allowNotifications",
    setupCompleteReceived: true })
  const configured = read("tests/fixtures/status-ready-stale.json")
  c.root.refresh()
  reportVersion(c)
  assert.equal(c.root.continueSetup(), true)
  reportStatus(c, configured)
  assert.equal(c.root.finishSetup(), false)
  c.deferred.shift()()
  assert.equal(c.versionProcess.running, true)
  assertNoPairingMutation(c)
  reportVersion(c)
  reportStatus(c, configured)
  assert.equal(c.setupEnableProcess.running, true)
  c.setupEnableProcess.running = false
  c.root.finishSetupEnable(1)
  for (let attempt = 0; attempt < c.root.setupHandoffMaxChecks; attempt++) {
    if (attempt > 0) c.root.refresh()
    reportVersion(c)
    reportStatus(c, configured)
  }
  assert.equal(c.root.setupStep, "error")
  assert.equal(c.root.setupErrorCode, "service-start-failed")
  assert.equal(c.root.setupCompleteReceived, true)
  assert.equal(c.root.setupAllowConfirmed, true)

  // An unrelated refresh already checked its version before the user retried.
  c.root.refresh()
  reportVersion(c)
  assert.equal(c.root.retrySetup(), true)
  assert.equal(c.root.setupStep, "checking")
  reportStatus(c, configured)
  assert.equal(c.root.setupStep, "checking")
  assertNoPairingMutation(c)
  c.deferred.shift()()
  assert.equal(c.versionProcess.running, true)
  reportVersion(c, '{"apiVersion":1,"version":"0.1.0"}')
  assert.equal(c.root.setupStep, "install")
  assertNoPairingMutation(c)

  assert.equal(c.root.checkSetupDependency(), true)
  reportVersion(c)
  reportStatus(c, configured, 0, "")
  assert.equal(c.root.setupStep, "error")
  assert.equal(c.root.setupErrorCode, "service-status-unavailable")
  assertNoPairingMutation(c)
  assert.equal(c.root.retrySetup(), true)
  reportVersion(c)
  reportStatus(c, configured, 0, "disabled")
  assert.equal(c.root.setupStep, "complete")
  assert.equal(c.setupEnableProcess.running, true)
  assert.equal(c.setupStopProcess.running, false)
  assert.equal(c.setupDoctorProcess.running, false)
  assert.equal(c.setupProcess.running, false)
  assert.deepEqual(c.writes, [])
})

const quickshell = spawnSync("sh", ["-c", "command -v qs"], { encoding: "utf8" }).stdout?.trim()
for (const [processId, errorCode] of [
  ["statusProcess", "status-unavailable"],
  ["serviceProcess", "service-status-unavailable"],
  ["serviceEnabledProcess", "service-status-unavailable"]
]) {
  test(`failed launch of ${processId} settles setup and both teardown verifiers`, { skip: !quickshell }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ancs-refresh-"))
    try {
      const bin = path.join(dir, "bin")
      const runtime = path.join(dir, "runtime")
      fs.mkdirSync(bin)
      fs.mkdirSync(runtime, { mode: 0o700 })
      fs.cpSync(path.join(__dirname, "../lib"), path.join(dir, "lib"), { recursive: true })
      const command = new RegExp(`(id: ${processId}\\n    command: )[^\\n]+`)
      assert.match(service, command)
      fs.writeFileSync(path.join(dir, "Service.qml"), service.replace(command,
        (_, prefix) => prefix + JSON.stringify([path.join(dir, "absent")])))
      const log = path.join(dir, "unexpected")
      const executable = (name, body) =>
        fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o700 })
      const version = read("tests/fixtures/version.json").trim()
      const status = read("tests/fixtures/status-unconfigured.json").trim()
      executable("ancs-bridge", `case "$1" in
        version) printf '%s\\n' '${version}';;
        status) printf '%s\\n' '${status}';;
        *) printf '%s\\n' "$1" >> "$UNEXPECTED"; exit 99;;
      esac`)
      executable("systemctl", `case "$2" in
        is-active) exit 3;;
        is-enabled) printf '%s\\n' disabled; exit 1;;
        *) printf '%s\\n' "$2" >> "$UNEXPECTED"; exit 99;;
      esac`)
      const qml = path.join(dir, "shell.qml")
      fs.writeFileSync(qml, `import QtQuick
import Quickshell
import "lib/Dashboard.js" as Dashboard
ShellRoot {
  Service { id: bridge }
  Timer {
    property int phase: 0
    property string wizardError: ""
    property var serviceObservation: null
    interval: 20
    repeat: true
    running: true
    onTriggered: {
      if (bridge.refreshing) return
      if (phase === 0) {
        serviceObservation = [Dashboard.compactModel(bridge).status, bridge.serviceToggleAvailable]
        if (bridge.serviceState === "unknown") serviceObservation.push(bridge.toggleService())
        bridge.beginSetup()
        phase = 1
      } else if (phase === 1) {
        wizardError = bridge.setupErrorCode
        if (bridge.setupStep !== "error") wizardError = bridge.setupStep
        bridge.cancelSetup()
        bridge.pairingResetActive = true
        bridge.pairingResetStep = "verifying"
        bridge.refresh()
        phase = 2
      } else if (phase === 2) {
        if (bridge.pairingResetStep !== "error") {
          console.log("RESET_NOT_REJECTED " + bridge.pairingResetStep)
          Qt.quit()
          return
        }
        bridge.backFromPairingReset()
        bridge.removalActive = true
        bridge.removalStep = "verifying"
        phase = 3
      } else {
        console.log("REFRESH_RESULT " + JSON.stringify([wizardError,
          bridge.pairingResetActive, bridge.removalStep, bridge.removalErrorCode, serviceObservation]))
        Qt.quit()
      }
    }
  }
  Timer { interval: 4000; running: true; onTriggered: Qt.quit() }
}
`)
      const result = spawnSync(quickshell, ["--no-color", "-p", qml], { timeout: 8000, encoding: "utf8",
        env: { PATH: bin, HOME: dir, XDG_RUNTIME_DIR: runtime, XDG_CACHE_HOME: dir, XDG_CONFIG_HOME: dir,
          XDG_DATA_HOME: dir, XDG_STATE_HOME: dir, QT_QPA_PLATFORM: "offscreen", QT_QPA_PLATFORMTHEME: "",
          QT_STYLE_OVERRIDE: "Fusion", DBUS_SYSTEM_BUS_ADDRESS: `unix:path=${dir}/no-system-bus`,
          DBUS_SESSION_BUS_ADDRESS: `unix:path=${dir}/no-session-bus`, UNEXPECTED: log } })
      const output = result.stdout + result.stderr
      assert.equal(result.status, 0, output)
      const match = output.match(/REFRESH_RESULT (\[[^\n]+\])/)
      assert.ok(match, output)
      const serviceObservation = processId === "serviceProcess"
        ? ["SERVICE UNKNOWN", false, false]
        : processId === "statusProcess" ? ["STOPPED", false] : ["SETUP REQUIRED", true]
      assert.deepEqual(JSON.parse(match[1]),
        [errorCode, false, "error", "removal-verification-failed", serviceObservation])
      assert.equal(fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "", "")
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
}
