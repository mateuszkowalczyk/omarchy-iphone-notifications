const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const test = require("node:test")

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")
const qs = spawnSync("sh", ["-c", "command -v qs"], { encoding: "utf8" }).stdout?.trim()

test("isolated Service observes Bluetooth off/on without issuing power commands", { skip: !qs }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ancs-bluetooth-policy-"))
  try {
    const bin = path.join(dir, "bin")
    const runtime = path.join(dir, "runtime")
    const calls = path.join(dir, "calls.jsonl")
    fs.mkdirSync(bin)
    fs.mkdirSync(runtime, { mode: 0o700 })
    fs.cpSync(path.join(__dirname, "../lib"), path.join(dir, "lib"), { recursive: true })
    const outputs = {
      version: JSON.parse(read("tests/fixtures/version.json")),
      status: JSON.parse(read("tests/fixtures/status-ready-live.json"))
    }
    // Every executable reachable through PATH is inert and records its argv.
    for (const command of ["ancs-bridge", "systemctl", "omarchy"]) {
      fs.writeFileSync(path.join(bin, command), `#!${process.execPath}
const fs = require("node:fs")
const argv = [${JSON.stringify(command)}, ...process.argv.slice(2)]
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(argv) + "\\n")
const outputs = ${JSON.stringify(outputs)}
if (argv[0] === "ancs-bridge" && Object.hasOwn(outputs, argv[1]))
  console.log(JSON.stringify(outputs[argv[1]]))
else if (argv[0] === "systemctl" && argv[2] === "is-active") process.exit(0)
else if (argv[0] === "systemctl" && argv[2] === "is-enabled") console.log("enabled")
else process.exit(99)
`, { mode: 0o700 })
    }
    // Keep actual observation, refresh and process handlers; substitute only
    // the adapter and poll interval, with no connection to the host BlueZ bus.
    fs.writeFileSync(path.join(dir, "Service.qml"), read("Service.qml")
      .replace("import Quickshell.Bluetooth\n", "")
      .replace("Bluetooth.defaultAdapter", "root.fixtureAdapter")
      .replace("refreshIntervalMs: 10000", "refreshIntervalMs: 250")
      .replace("  id: root\n", `  id: root
  property QtObject fixtureAdapter: QtObject {
    property bool enabled: false
    property string name: "fixture"
  }
`))
    fs.writeFileSync(path.join(dir, "shell.qml"), `import QtQuick
import Quickshell
import "lib/Dashboard.js" as Dashboard
ShellRoot {
  Service { id: bridge }
  Timer {
    interval: 10
    running: true
    repeat: true
    property double offSince: 0
    property bool restored: false
    onTriggered: {
      if (bridge.refreshing || !bridge.status) return
      if (!restored) {
        var model = Dashboard.compactModel(bridge)
        if (bridge.bluetoothEnabled || model.status !== "NEEDS ATTENTION"
          || model.tooltip !== "Bluetooth is powered off. Turn it on in Omarchy to reconnect your iPhone.") {
          Qt.exit(1)
          return
        }
        if (offSince === 0) offSince = Date.now()
        if (Date.now() - offSince < 600) return
        bridge.fixtureAdapter.enabled = true
        bridge.refresh()
        restored = true
        return
      }
      if (!bridge.bluetoothEnabled || Dashboard.compactModel(bridge).status !== "READY"
        || Dashboard.statusTooltip(bridge) !== "ready") {
        Qt.exit(1)
        return
      }
      console.log("BLUETOOTH_POLICY_RESTORED")
      Qt.quit()
    }
  }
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
    assert.match(output, /BLUETOOTH_POLICY_RESTORED/)
    const commands = fs.readFileSync(calls, "utf8").trim().split("\n").map(line => JSON.parse(line))
    assert.ok(commands.filter(argv => argv[0] === "ancs-bridge" && argv[1] === "status").length >= 2)
    const allowed = new Set([
      '["ancs-bridge","version"]', '["ancs-bridge","status"]',
      '["systemctl","--user","is-active","ancs-bridge.service"]',
      '["systemctl","--user","is-enabled","ancs-bridge.service"]'
    ])
    for (const argv of commands) assert.ok(allowed.has(JSON.stringify(argv)), JSON.stringify(argv))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
