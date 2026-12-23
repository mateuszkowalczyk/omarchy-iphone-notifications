const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const test = require("node:test")

const source = fs.readFileSync(path.join(__dirname, "../Service.qml"), "utf8")
const available = spawnSync("qs", ["--version"], { encoding: "utf8" }).status === 0

// Real Quickshell Process signals drive the actual removal properties/methods.
// Never instantiate Service (Bluetooth/polling), or any daemon/systemd command.
// Only timing constants, child argv, refresh and detached launch are substituted.
function harness(command, mode) {
  const properties = source.slice(source.indexOf("  property bool removalActive:"),
    source.indexOf("  readonly property bool serviceToggleAvailable:"))
    .replace("removalNoticeAfterMs: 30000", "removalNoticeAfterMs: 30")
  const methods = source.slice(source.indexOf("  function beginRemoval()"),
    source.indexOf("  function retryPairingReset()"))
    .replace("Quickshell.execDetached(Commands.REMOVE_TERMINAL_ARGV)", "root.launches += 1")
  const process = source.match(/  Process \{\n    id: removalProcess[\s\S]*?\n  \}/)[0]
    .replace('Commands.daemon("teardown", { forgetDevice: true })', JSON.stringify(command))
  const timer = source.match(/  Timer \{\n    id: removalProcessTimer[\s\S]*?\n  \}/)[0]
    .replace("interval: 1000", "interval: 10")
  return `import QtQuick
import Quickshell
import Quickshell.Io
import "IntegrationRemoval.js" as IntegrationRemoval
ShellRoot {
  Item {
    id: root
    property bool daemonAvailable: true
    property bool apiCompatible: true
    property bool setupActive: false
    property bool serviceChanging: false
    property bool pairingResetActive: false
    property bool actionCheckQueued: false
    property var status: ({ state: "ready", deviceAddress: "AA:BB:CC:DD:EE:FF", stale: false })
    property string serviceState: "active"
    property string serviceEnabledState: "enabled"
    property string commandError: ""
    property int launches: 0
    property int refreshes: 0
    property bool observedOverdue: false
    property bool exclusive: true
    ${properties}
    ${methods}
    ${process}
    ${timer}
    Timer { id: removalTimer; interval: 10; onTriggered: root.refresh() }
    function refresh() { root.refreshes += 1 }
    function requestActionRefresh() {
      if (root.removalStep === "checking") root.launchRemovalTeardown()
      else root.refresh()
    }
    function report() {
      console.log("REMOVAL_RESULT " + JSON.stringify({ step: removalStep,
        code: removalErrorCode, exitCode: removalExitCode, exitStatus: removalExitStatus,
        started: removalProcessStarted, elapsed: removalElapsedMs,
        overdue: observedOverdue, exclusive: exclusive, launches: launches,
        refreshes: refreshes, busy: removalBusy, monitor: removalProcessTimer.running,
        mode: removalRemovePackage }))
      Qt.quit()
    }
    Component.onCompleted: Qt.callLater(function() {
      root.beginRemoval()
      root.confirmRemoval(${mode})
    })
    Timer {
      interval: 5; repeat: true; running: true
      onTriggered: {
        if (root.removalErrorCode === "teardown-overdue") {
          root.observedOverdue = true
          root.exclusive = root.exclusive && root.removalBusy
            && !root.retryRemoval() && !root.backFromRemoval() && !root.cancelRemoval()
            && root.launches === 0
          // Even clean metadata must not substitute for the pending exit.
          root.status = { state: "unconfigured", stale: false }
          root.serviceState = "inactive"
          root.serviceEnabledState = "disabled"
          root.reconcileRemoval()
          root.exclusive = root.exclusive && root.removalStep === "cleaning"
        }
        if (root.removalStep === "verifying") {
          root.status = { state: "unconfigured", stale: false }
          root.serviceState = "inactive"
          root.serviceEnabledState = "disabled"
          root.reconcileRemoval()
        }
        if (root.removalStep === "complete" || root.removalStep === "error") root.report()
      }
    }
    Timer { interval: 4000; running: true; onTriggered: { console.log("HARNESS_TIMEOUT"); Qt.quit() } }
  }
}`
}

for (const mode of [false, true]) {
  for (const scenario of ["success", "nonzero", "start-failure", "late-success", "late-nonzero"]) {
    test(`real inert QML Process: ${scenario}, package mode ${mode}`, { skip: !available }, () => {
      const tempRoot = fs.existsSync("/tmp/opencode") ? "/tmp/opencode" : os.tmpdir()
      const dir = fs.mkdtempSync(path.join(tempRoot, "removal-process-"))
      try {
        fs.mkdirSync(path.join(dir, "runtime"), { mode: 0o700 })
        fs.copyFileSync(path.join(__dirname, "../lib/IntegrationRemoval.js"), path.join(dir, "IntegrationRemoval.js"))
        const late = scenario.startsWith("late-")
        const nonzero = scenario.endsWith("nonzero")
        const command = scenario === "start-failure" ? ["/nonexistent-inert-removal-test"]
          : [process.execPath, "-e", late ? `setTimeout(() => process.exit(${nonzero ? 7 : 0}), 160)`
            : `process.exit(${nonzero ? 7 : 0})`]
        fs.writeFileSync(path.join(dir, "shell.qml"), harness(command, mode))
        const result = spawnSync("qs", ["--no-color", "-p", path.join(dir, "shell.qml")], {
          timeout: 8000, encoding: "utf8", env: { ...process.env, QT_QPA_PLATFORM: "offscreen",
            XDG_RUNTIME_DIR: path.join(dir, "runtime"), XDG_CACHE_HOME: path.join(dir, "cache") }
        })
        assert.equal(result.status, 0, result.stdout + result.stderr)
        const output = result.stdout + result.stderr
        const match = output.match(/REMOVAL_RESULT (\{[^\n]+\})/)
        assert.ok(match, output)
        const state = JSON.parse(match[1])
        assert.equal(state.step, nonzero || scenario === "start-failure" ? "error" : "complete")
        assert.equal(state.code, scenario === "start-failure" ? "teardown-start-failed"
          : nonzero ? "teardown-failed" : "")
        assert.equal(state.started, scenario !== "start-failure")
        assert.equal(state.exitCode, scenario === "start-failure" ? -1 : nonzero ? 7 : 0)
        if (late) assert.equal(state.overdue, true)
        assert.equal(state.exclusive, true)
        assert.equal(state.launches, !nonzero && scenario !== "start-failure" && mode ? 1 : 0)
        assert.equal(state.busy, false)
        assert.equal(state.monitor, false)
        assert.equal(state.mode, mode)
        assert.ok(state.elapsed >= 0)
        assert.equal(state.refreshes, !nonzero && scenario !== "start-failure" ? 1 : 0)
      } finally {
        // Only this test's own generated inert harness/runtime files.
        fs.rmSync(dir, { recursive: true, force: true })
      }
    })
  }
}
