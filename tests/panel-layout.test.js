const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const test = require("node:test")
const vm = require("node:vm")

const panel = fs.readFileSync(path.join(__dirname, "../Panel.qml"), "utf8")
const qsAvailable = spawnSync("qs", ["--version"], { encoding: "utf8" }).status === 0

// These inert controls use the native Button implicit-width rule: text width,
// horizontal padding, and the reserved hover-border width. QtQuick itself
// performs the Flow/Row positioning in an offscreen Quickshell process.
function buttonStubQml() {
  return `import QtQuick
Item {
  required property string label
  required property real bodySize
  required property real paddingX
  implicitWidth: labelText.implicitWidth + paddingX * 2 + 2
  implicitHeight: labelText.implicitHeight + 2

  Text {
    id: labelText
    text: parent.label
    font.family: "Sans Serif"
    font.pixelSize: parent.bodySize
  }
}`
}

function layoutCaseQml() {
  return `import QtQuick
import "."
Item {
  id: scenario
  required property string caseName
  required property real bodySize
  required property real paddingX
  readonly property real cardPadding: 14
  readonly property real borderInset: 2
  readonly property real fixedContentWidth: 380 - cardPadding * 2 - borderInset * 2
  readonly property real installCardWidth: Math.ceil(Math.max(380,
    installActions.implicitWidth + cardPadding * 2 + borderInset * 2))
  readonly property real installContentWidth: installCardWidth
    - cardPadding * 2 - borderInset * 2

  Flow {
    id: confirmationActions
    width: scenario.fixedContentWidth
    spacing: 8
    ButtonStub { label: "Confirm pairing"; bodySize: scenario.bodySize; paddingX: scenario.paddingX }
    ButtonStub { label: "Reject"; bodySize: scenario.bodySize; paddingX: scenario.paddingX }
    ButtonStub { id: confirmationCancel; label: "Cancel"; bodySize: scenario.bodySize; paddingX: scenario.paddingX }
  }

  Row {
    id: installActions
    width: scenario.installContentWidth
    spacing: 8
    ButtonStub { label: "Copy & open terminal"; bodySize: scenario.bodySize; paddingX: scenario.paddingX }
    ButtonStub { label: "Check again"; bodySize: scenario.bodySize; paddingX: scenario.paddingX }
    ButtonStub { id: installCancel; label: "Cancel"; bodySize: scenario.bodySize; paddingX: scenario.paddingX }
  }

  function result() {
    return {
      name: caseName,
      confirmationContentWidth: fixedContentWidth,
      confirmationCancelRight: confirmationCancel.x + confirmationCancel.implicitWidth,
      confirmationCancelY: confirmationCancel.y,
      installCardWidth: installCardWidth,
      installContentWidth: installContentWidth,
      installCancelRight: installCancel.x + installCancel.implicitWidth,
      installCancelY: installCancel.y,
      installActionCount: installActions.children.length
    }
  }
}`
}

function qmlHarness() {
  return `import QtQuick
import QtQuick.Window
import Quickshell

ShellRoot {
  Window {
    visible: true
    width: 1200
    height: 500

    Column {
      id: cases
      LayoutCase { caseName: "body18-default-padding"; bodySize: 18; paddingX: 10 }
      LayoutCase { caseName: "body18-padding32"; bodySize: 18; paddingX: 32 }
      LayoutCase { caseName: "body12-padding32"; bodySize: 12; paddingX: 32 }
    }

    Component.onCompleted: Qt.callLater(function() {
      console.log("PANEL_LAYOUT " + JSON.stringify(cases.children.map(function(item) { return item.result() })))
      Qt.quit()
    })
  }
}`
}

function functionSource(name) {
  const start = panel.indexOf(`  function ${name}(`)
  assert.notEqual(start, -1, `${name} exists in Panel.qml`)
  const end = panel.indexOf("\n  }", start) + 4
  assert.ok(end > start)
  return panel.slice(start, end)
}

test("inert QtQuick geometry keeps confirmation inside the card and install actions on one row", {
  skip: !qsAvailable
}, () => {
  const tempRoot = fs.existsSync("/tmp/opencode") ? "/tmp/opencode" : os.tmpdir()
  const dir = fs.mkdtempSync(path.join(tempRoot, "panel-layout-"))
  try {
    const runtime = path.join(dir, "runtime")
    fs.mkdirSync(runtime, { mode: 0o700 })
    const qmlPath = path.join(dir, "shell.qml")
    fs.writeFileSync(path.join(dir, "ButtonStub.qml"), buttonStubQml())
    fs.writeFileSync(path.join(dir, "LayoutCase.qml"), layoutCaseQml())
    fs.writeFileSync(qmlPath, qmlHarness())
    const env = { ...process.env, QT_QPA_PLATFORM: "offscreen", XDG_RUNTIME_DIR: runtime,
      XDG_CACHE_HOME: path.join(dir, "cache") }
    const run = spawnSync("qs", ["--no-color", "-p", qmlPath], {
      timeout: 8000, encoding: "utf8", env
    })
    const output = run.stdout + run.stderr
    assert.equal(run.status, 0, output)
    const match = output.match(/PANEL_LAYOUT (\[[^\n]+\])/)
    assert.ok(match, output)
    const results = JSON.parse(match[1])

    for (const result of results) {
      assert.ok(result.confirmationCancelRight <= result.confirmationContentWidth,
        `${result.name}: confirmation Cancel clips (${JSON.stringify(result)})`)
      assert.ok(result.installCancelRight <= result.installContentWidth,
        `${result.name}: install Cancel clips (${JSON.stringify(result)})`)
      assert.equal(result.installCancelY, 0, `${result.name}: install actions wrap`)
      assert.equal(result.installActionCount, 3)
    }
    const large = results.find(result => result.name === "body18-padding32")
    assert.ok(large.confirmationCancelY > 0,
      "large confirmation actions safely wrap in the fixed-width Flow")
    assert.ok(large.installCardWidth > 380,
      "large install actions expand the card to retain one row")
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("install keyboard indices reach copy/open, check again, and Cancel with launches intercepted", () => {
  const actions = []
  const context = {
    Commands: { INSTALL_INSTRUCTIONS: "inert instructions", INSTALL_TERMINAL_ARGV: ["inert-terminal"] },
    Quickshell: { execDetached: argv => actions.push(["launch-intercepted", argv]) },
    root: {
      setupStep: "install", setupActionIndex: 0, setupActionCount: 3,
      bridgeService: {
        waitForInstallation: () => actions.push(["wait"]),
        checkSetupDependency: () => actions.push(["check"])
      },
      cancelSetup: () => actions.push(["cancel"])
    }
  }
  vm.createContext(context)
  vm.runInContext(functionSource("activateSetupAction"), context)
  context.root.activateSetupAction = context.activateSetupAction
  vm.runInContext(functionSource("moveSetupAction"), context)
  context.root.moveSetupAction = context.moveSetupAction

  context.root.activateSetupAction()
  context.root.moveSetupAction(1)
  context.root.activateSetupAction()
  context.root.moveSetupAction(1)
  context.root.activateSetupAction()
  assert.equal(JSON.stringify(actions), JSON.stringify([
    ["launch-intercepted", ["wl-copy", "inert instructions"]],
    ["launch-intercepted", ["inert-terminal"]], ["wait"],
    ["check"], ["cancel"]
  ]))
  assert.equal(context.root.setupActionIndex, 2)
})
