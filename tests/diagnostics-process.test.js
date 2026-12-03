const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const test = require("node:test")

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")
const qs = spawnSync("sh", ["-c", "command -v qs"], { encoding: "utf8" }).stdout?.trim()
const marker = "SYNTHETIC_DIAGNOSTIC_MARKER"

for (const [scenario, expected] of [
  ["success", ["0.2.0", "unconfigured", "pairingReset", "", ""]],
  ["version-invalid", ["", null, "idle", "", "unsupported-api-version"]],
  ["version-exit", ["", null, "idle", "", "daemon-missing"]],
  ["doctor-invalid", ["0.2.0", "unconfigured", "error", "doctor-failed", ""]],
  ["doctor-exit", ["0.2.0", "unconfigured", "error", "doctor-failed", ""]],
  ["cancel", ["0.2.0", "unconfigured", "idle", "", ""]]
]) {
  test(`real isolated Service discards diagnostic canaries after ${scenario}`, { skip: !qs }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ancs-diagnostics-"))
    try {
      const bin = path.join(dir, "bin")
      const runtime = path.join(dir, "runtime")
      const ready = path.join(dir, "doctor-ready")
      fs.mkdirSync(bin)
      fs.mkdirSync(runtime, { mode: 0o700 })
      fs.writeFileSync(ready, "waiting")
      fs.cpSync(path.join(__dirname, "../lib"), path.join(dir, "lib"), { recursive: true })

      const document = name => ({ ...JSON.parse(read(`tests/fixtures/${name}.json`)), extra: marker })
      const version = document("version")
      const status = document("status-unconfigured")
      const doctor = document("doctor-pass")
      doctor.checks[0].extra = marker
      // Version and doctor accept whole documents, including pretty-printed JSON
      // without a trailing newline; status remains a single JSON record.
      fs.writeFileSync(path.join(bin, "ancs-bridge"), `#!${process.execPath}
const fs = require("node:fs")
const command = process.argv[2]
const scenario = ${JSON.stringify(scenario)}
const outputs = ${JSON.stringify({ version: JSON.stringify(version, null, 2),
        status: JSON.stringify(status), doctor: JSON.stringify(doctor, null, 2) })}
if (!Object.hasOwn(outputs, command)) {
  fs.appendFileSync(${JSON.stringify(path.join(dir, "unexpected"))}, command + "\\n")
  process.exit(99)
}
fs.writeSync(2, ${JSON.stringify(marker)} + " " + command + " stderr\\n")
fs.writeSync(1, outputs[command] + (scenario === command + "-invalid" ? ${JSON.stringify(marker)} : ""))
if (scenario === command + "-exit") process.exitCode = 7
if (scenario === "cancel" && command === "doctor") {
  process.on("SIGTERM", () => process.exit(0))
  fs.writeFileSync(${JSON.stringify(ready)}, "sent")
  setInterval(() => {}, 1000)
}
`, { mode: 0o700 })
      fs.writeFileSync(path.join(bin, "systemctl"), `#!/bin/sh
case "$2" in
  is-active) exit 3;;
  is-enabled) printf '%s\\n' disabled; exit 1;;
  *) printf '%s\\n' "$2" >> "$HOME/unexpected"; exit 99;;
esac
`, { mode: 0o700 })

      // Expose an observation of the original service's state and native Process
      // buffers without changing any process commands, parsers or handlers.
      fs.writeFileSync(path.join(dir, "Service.qml"), read("Service.qml").replace(/\n}\s*$/, `
  function retainsMarker() {
    var snapshot = [root["_versionOutput"], root.daemonVersion, root.status,
      root.setupMessage, root.commandError, root.diagnosticCode]
    for (var child of [versionProcess, statusProcess, setupDoctorProcess]) {
      for (var parser of [child.stdout, child.stderr]) {
        if (parser) snapshot.push(parser["text"])
      }
    }
    return JSON.stringify(snapshot).includes(${JSON.stringify(marker)})
  }
}
`))
      const qml = path.join(dir, "shell.qml")
      fs.writeFileSync(qml, `import QtQuick
import Quickshell
import Quickshell.Io
ShellRoot {
  Service { id: bridge }
  FileView { id: ready; path: ${JSON.stringify(ready)}; blockLoading: true; blockAllReads: true }
  Timer {
    interval: 10
    running: true
    repeat: true
    property int phase: 0
    property bool retained: false
    onTriggered: {
      if (bridge.refreshing) return
      if (phase === 0) {
        retained = bridge.retainsMarker()
        if (bridge.apiCompatible) {
          if (!bridge.beginSetup()) { Qt.exit(1); return }
          phase = 1
          return
        }
      } else if (phase === 1 && ${scenario === "cancel"}) {
        ready.reload()
        if (ready.text() !== "sent") return
        if (!bridge.cancelSetup() || bridge.setupStep !== "canceling" || bridge.beginSetup()) {
          Qt.exit(1)
          return
        }
        phase = 2
        return
      } else if (bridge.setupStep === "checking" || bridge.setupStep === "canceling") {
        return
      }
      console.log("DIAGNOSTICS_RESULT " + JSON.stringify([bridge.daemonVersion,
        bridge.status && bridge.status.state, bridge.setupStep, bridge.setupErrorCode,
        bridge.commandError, retained || bridge.retainsMarker()]))
      Qt.quit()
    }
  }
  Timer { interval: 4000; running: true; onTriggered: Qt.exit(1) }
}
`)
      const result = spawnSync(qs, ["--no-color", "-p", qml], { timeout: 6000, encoding: "utf8",
        env: { PATH: bin, HOME: dir, XDG_RUNTIME_DIR: runtime, XDG_CACHE_HOME: dir, XDG_CONFIG_HOME: dir,
          XDG_DATA_HOME: dir, XDG_STATE_HOME: dir, QT_QPA_PLATFORM: "offscreen", QT_QPA_PLATFORMTHEME: "",
          QT_STYLE_OVERRIDE: "Fusion", DBUS_SYSTEM_BUS_ADDRESS: `unix:path=${dir}/no-system-bus`,
          DBUS_SESSION_BUS_ADDRESS: `unix:path=${dir}/no-session-bus` } })
      const output = result.stdout + result.stderr
      assert.equal(result.status, 0, output)
      assert.doesNotMatch(output, new RegExp(marker))
      const observation = output.match(/DIAGNOSTICS_RESULT (\[[^\n]+\])/)
      assert.ok(observation, output)
      assert.deepEqual(JSON.parse(observation[1]), [...expected, false])
      assert.equal(fs.existsSync(path.join(dir, "unexpected")), false)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
}
