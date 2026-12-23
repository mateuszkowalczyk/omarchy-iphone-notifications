const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const test = require("node:test")

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")
const qs = spawnSync("sh", ["-c", "command -v qs"], { encoding: "utf8" }).stdout?.trim()
const marker = "SYNTHETIC_ENABLEMENT_MARKER"

for (const [scenario, stdout, exitCode, expected] of [
  ["enabled", "enabled\n", 0, "enabled"],
  ["disabled", "disabled\n", 1, "disabled"],
  ["nonzero-valid", "enabled\n", 7, "enabled"],
  ["malformed", marker + "\n", 0, "unknown"],
  ["command-failure", marker + "\n", 7, "unknown"],
  ["launch-failure", "", 0, "unknown"]
]) {
  test(`isolated Service releases enablement output after ${scenario} and queued refresh`, { skip: !qs }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ancs-enablement-"))
    try {
      const bin = path.join(dir, "bin")
      const runtime = path.join(dir, "runtime")
      const calls = path.join(dir, "calls.jsonl")
      fs.mkdirSync(bin)
      fs.mkdirSync(runtime, { mode: 0o700 })
      fs.cpSync(path.join(__dirname, "../lib"), path.join(dir, "lib"), { recursive: true })
      const outputs = {
        version: JSON.parse(read("tests/fixtures/version.json")),
        status: JSON.parse(read("tests/fixtures/status-unconfigured.json"))
      }
      // Only these inert recorders are on PATH; no real service or bus is used.
      for (const command of ["ancs-bridge", "systemctl"]) {
        fs.writeFileSync(path.join(bin, command), `#!${process.execPath}
const fs = require("node:fs")
const argv = [${JSON.stringify(command)}, ...process.argv.slice(2)]
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(argv) + "\\n")
const outputs = ${JSON.stringify(outputs)}
if (argv[0] === "ancs-bridge" && Object.hasOwn(outputs, argv[1])) {
  setTimeout(() => console.log(JSON.stringify(outputs[argv[1]])), argv[1] === "status" ? ${scenario === "malformed" ? 100 : 0} : 0)
} else if (argv[0] === "systemctl" && argv[2] === "is-active") {
  process.exitCode = 3
} else if (argv[0] === "systemctl" && argv[2] === "is-enabled") {
  setTimeout(() => {
    fs.writeSync(1, ${JSON.stringify(stdout)})
    fs.writeSync(2, ${JSON.stringify(marker)} + "\\n")
    process.exitCode = ${exitCode}
  }, ${scenario === "malformed" ? 0 : 100})
} else process.exitCode = 99
`, { mode: 0o700 })
      }
      let service = read("Service.qml")
        .replace("import Quickshell.Bluetooth\n", "")
        .replace("Bluetooth.defaultAdapter", "null")
      if (scenario === "launch-failure") {
        service = service.replace('command: Commands.systemd("is-enabled")',
          `command: ${JSON.stringify([path.join(dir, "absent")])}`)
      }
      // Observe real collector ownership and completion signals. Commands,
      // mapping, refresh coalescing and lifecycle reconciliation remain intact.
      service = service.replace(/\n}\s*$/, `
  property int probeRuns: 0
  property int settledRuns: 0
  property bool releasedBeforePublish: true
  property var completions: []
  Connections {
    target: serviceEnabledProcess
    function onStdoutChanged() {
      if (!serviceEnabledProcess.stdout) return
      root.probeRuns += 1
      if (root.probeRuns === 1) {
        root.refresh()
        root.refresh()
      }
    }
  }
  Connections {
    target: root
    function onServiceEnabledStateChanged() {
      root.releasedBeforePublish = root.releasedBeforePublish && !serviceEnabledProcess.stdout
    }
    function onRefreshingChanged() {
      if (root.refreshing || root.probeRuns === 0) return
      root.settledRuns += 1
      root.completions.push({ state: root.serviceEnabledState,
        released: !serviceEnabledProcess.stdout,
        done: root._statusDone && root._serviceDone && root._serviceEnabledDone,
        pending: root.refreshPending,
        clean: !JSON.stringify([root.status, root._statusCandidate, root.commandError,
          root.diagnosticCode, root.setupMessage]).includes(${JSON.stringify(marker)}) })
      if (root.settledRuns === 2) Qt.callLater(function() {
        console.log("ENABLEMENT_RESULT " + JSON.stringify({ completions: root.completions,
          runs: root.probeRuns, releasedBeforePublish: root.releasedBeforePublish,
          refreshing: root.refreshing, pending: root.refreshPending }))
        Qt.quit()
      })
    }
  }
}
`)
      fs.writeFileSync(path.join(dir, "Service.qml"), service)
      fs.writeFileSync(path.join(dir, "shell.qml"), `import QtQuick
import Quickshell
ShellRoot {
  Service {}
  Timer { interval: 4000; running: true; onTriggered: Qt.exit(1) }
}
`)
      const result = spawnSync(qs, ["--no-color", "-p", path.join(dir, "shell.qml")], {
        timeout: 6000, encoding: "utf8",
        env: { PATH: bin, HOME: dir, XDG_RUNTIME_DIR: runtime, XDG_CACHE_HOME: dir,
          XDG_CONFIG_HOME: dir, XDG_DATA_HOME: dir, XDG_STATE_HOME: dir,
          QT_QPA_PLATFORM: "offscreen", QT_QPA_PLATFORMTHEME: "", QT_STYLE_OVERRIDE: "Fusion",
          DBUS_SYSTEM_BUS_ADDRESS: `unix:path=${dir}/no-system-bus`,
          DBUS_SESSION_BUS_ADDRESS: `unix:path=${dir}/no-session-bus` }
      })
      const output = result.stdout + result.stderr
      assert.equal(result.status, 0, output)
      assert.doesNotMatch(output, new RegExp(marker))
      const match = output.match(/ENABLEMENT_RESULT (\{[^\n]+\})/)
      assert.ok(match, output)
      const observation = JSON.parse(match[1])
      assert.deepEqual(observation, { completions: [true, false].map(pending => ({
        state: expected, released: true, done: true, pending, clean: true
      })), runs: 2, releasedBeforePublish: true, refreshing: false, pending: false })
      const commands = fs.readFileSync(calls, "utf8").trim().split("\n").map(line => JSON.parse(line))
      const expectedCommands = [["ancs-bridge", "version"], ["ancs-bridge", "status"],
        ["systemctl", "--user", "is-active", "ancs-bridge.service"]]
      if (scenario !== "launch-failure")
        expectedCommands.push(["systemctl", "--user", "is-enabled", "ancs-bridge.service"])
      assert.deepEqual(commands.map(JSON.stringify).sort(),
        [...expectedCommands, ...expectedCommands].map(JSON.stringify).sort())
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
}
