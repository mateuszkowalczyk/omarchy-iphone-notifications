const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const test = require("node:test")
const vm = require("node:vm")
const Commands = require("../lib/Commands.js")

const panel = fs.readFileSync(path.join(__dirname, "../Panel.qml"), "utf8")
const qsAvailable = spawnSync("qs", ["--version"], { encoding: "utf8" }).status === 0
const omarchyShell = path.resolve(process.env.OMARCHY_PATH || "/usr/share/omarchy", "shell")
const nativePanelAvailable = qsAvailable && fs.existsSync(path.join(omarchyShell, "Ui/KeyboardPanel.qml"))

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

// Keep the real plugin panel and its controls; only adapt the layer-shell
// window to a Qt Quick window so this test never needs a running compositor.
const offscreenPanelWindow = `import QtQuick
import qs.Commons as Commons

Window {
  id: root
  property Item anchorItem
  property var owner
  property var bar
  property bool open
  property Item focusTarget
  property int padding: Commons.Style.spacing.popupPadding
  property int contentWidth
  property int contentHeight
  default property alias contents: holder.children
  function fittedContentWidth(width) { return width }
  function fittedContentHeight(height) { return height + 2 * padding }
  visible: open
  width: contentWidth
  height: contentHeight
  color: Commons.Color.popups.background
  Item { id: holder; parent: root.contentItem; anchors.fill: parent; anchors.margins: root.padding }
}`

function phoneNameHarness(status) {
  return `import QtQuick
import Quickshell
import qs.Commons as Commons
import "plugin" as Plugin
import "plugin/lib/Contract.js" as Contract
import "plugin/lib/Setup.js" as Setup

ShellRoot {
  id: root
  property var manifest: ({ id: "mateuszkowalczyk.iphone-notifications" })
  readonly property string phone: "<b>Demo</b> &amp;"
  property bool ready: true
  property bool installing: false
  property bool upgrading: false
  property bool upgraded: false

  QtObject {
    id: service
    property string uiState: root.ready ? "ready" : "waiting"
    property string serviceState: "active"
    property bool daemonAvailable: !root.installing || root.upgrading
    property bool apiCompatible: !root.installing || root.upgraded
    property bool serviceToggleAvailable: true
    property bool serviceToggleChecked: true
    property bool serviceChanging: false
    property bool removalAvailable: !root.ready
    property bool setupActive: root.installing
    property string setupStep: root.upgraded ? "upgradeComplete" : "install"
    property bool setupDoneAvailable: root.upgraded
    property string setupTitle: Setup.stepTitle(setupStep)
    property string setupMessage: Setup.stepMessage(setupStep)
    property string setupPasskey: ""
    property string pairingResetTitle: ""
    property string pairingResetMessage: ""
    property string removalTitle: ""
    property string removalMessage: ""
    property var status: Contract.parseStatus(JSON.stringify(Object.assign(${JSON.stringify(status)}, {
      state: uiState === "ready" ? "ready" : "waiting-for-phone",
      deviceName: root.phone,
      connected: root.ready, servicesResolved: root.ready, ancsAvailable: root.ready, subscribed: root.ready
    })))
    function refresh() {}
    function finishSetup() {
      root.installing = false
      return true
    }
  }

  Window {
    width: 800
    height: 100
    visible: true
    Plugin.Panel {
      id: widget
      x: 200
      width: implicitWidth
      height: implicitHeight
      manageIpc: false
      bar: QtObject {
        property string position: "top"
        property int barSize: 32
        property bool vertical: false
        property bool foregroundAnimationEnabled: false
        property string fontFamily: Commons.Style.font.family
        property color foreground: Commons.Color.foreground
        property color barForeground: foreground
        property color urgent: Commons.Color.urgent
        property QtObject shell: QtObject {
          function serviceFor(id) { return id === root.manifest.id ? service : null }
        }
      }
    }

    Text {
      id: literal
      visible: false
      text: root.phone
      textFormat: Text.PlainText
      font.family: Commons.Style.font.family
      font.pixelSize: Commons.Style.font.bodySmall
    }
  }

  function findText(item, text) {
    if (item.visible && item.text === text) return item
    for (const child of item.children) {
      const found = findText(child, text)
      if (found) return found
    }
    return null
  }

  function measure(label) {
    const holder = widget.data.find(child => child.focusTarget).focusTarget.parent
    const rowLabel = findText(holder, label)
    const name = rowLabel && findText(rowLabel.parent, root.phone)
    console.log("PHONE_NAME " + JSON.stringify({
      label, width: name ? name.contentWidth : null, expectedWidth: literal.contentWidth,
      truncated: name ? name.truncated : null
    }))
  }

  function measureInstall() {
    const holder = widget.data.find(child => child.focusTarget).focusTarget.parent
    const command = findText(holder, "makepkg --syncdeps --install")
    const copy = findText(holder, "Copy & open terminal")
    const copyTop = copy && copy.mapToItem(holder, 0, 0).y
    console.log("INSTALL_PANEL " + JSON.stringify({
      mode: widget.compact.status,
      copyFits: !!copy && copyTop + copy.height <= holder.height,
      text: command && command.parent.children.filter(item => item.visible && item.text !== undefined)
        .map(item => ({ value: item.text, lines: item.lineCount,
          width: item.contentWidth, available: item.width,
          bottom: item.mapToItem(holder, 0, item.height).y, copyTop }))
    }))
  }

  function finishUpgrade() {
    const keys = widget.data.find(child => child.focusTarget).focusTarget
    const holder = keys.parent
    const note = findText(holder, service.setupMessage)
    const done = findText(holder, "Done")
    console.log("UPGRADE_PANEL " + JSON.stringify({
      message: note && note.text,
      noteFits: !!note && !!done && note.contentWidth <= note.width
        && note.mapToItem(holder, 0, note.height).y <= done.mapToItem(holder, 0, 0).y,
      doneSelected: !!done && done.hasCursor,
      installStillVisible: !!findText(holder, "Copy & open terminal")
    }))
    keys.activateRequested(Qt.NoModifier)
  }

  Component.onCompleted: Qt.callLater(function() {
    widget.open()
    Qt.callLater(function() {
      measure("Connected Device")
      root.ready = false
      Qt.callLater(function() {
        measure("Configured Device")
        root.installing = true
        widget.setupMode = true
        Qt.callLater(function() {
          measureInstall()
          root.upgrading = true
          Qt.callLater(function() {
            measureInstall()
            widget.setupActionIndex = 1
            root.upgraded = true
            widget.data.find(child => child.focusTarget).focusTarget.closeRequested()
            widget.open()
            Qt.callLater(function() {
              finishUpgrade()
              Qt.callLater(function() {
                measure("Configured Device")
                Qt.quit()
              })
            })
          })
        })
      })
    })
  })
}`
}

test("native panel lays out literal phone names and the manual install steps", {
  skip: !nativePanelAvailable && "requires Quickshell and Omarchy shell controls"
}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "panel-phone-name-"))
  try {
    const runtime = path.join(dir, "runtime")
    const ui = path.join(dir, "Ui")
    fs.mkdirSync(runtime, { mode: 0o700 })
    fs.mkdirSync(ui)
    fs.symlinkSync(path.join(__dirname, ".."), path.join(dir, "plugin"), "dir")
    fs.symlinkSync(path.join(omarchyShell, "Commons"), path.join(dir, "Commons"), "dir")
    for (const name of fs.readdirSync(path.join(omarchyShell, "Ui"))) {
      if (name !== "KeyboardPanel.qml")
        fs.symlinkSync(path.join(omarchyShell, "Ui", name), path.join(ui, name))
    }
    fs.writeFileSync(path.join(ui, "KeyboardPanel.qml"), offscreenPanelWindow)
    const status = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/status-ready-live.json"), "utf8"))
    const shell = path.join(dir, "shell.qml")
    fs.writeFileSync(shell, phoneNameHarness(status))
    const env = {
      HOME: dir, PATH: dir, XDG_RUNTIME_DIR: runtime, XDG_CACHE_HOME: path.join(dir, "cache"),
      QT_QPA_PLATFORM: "offscreen", QT_QUICK_BACKEND: "software"
    }
    const qs = spawnSync("sh", ["-c", "command -v qs"], { encoding: "utf8" }).stdout.trim()
    const run = spawnSync(qs, ["--no-color", "-p", shell], { timeout: 8000, encoding: "utf8", env })
    const output = run.stdout + run.stderr
    assert.equal(run.status, 0, output)
    assert.doesNotMatch(output, /Unable to assign \[undefined\] to QColor/,
      "native panel color bindings must resolve to theme colors")
    const results = [...output.matchAll(/PHONE_NAME (\{[^\n]+\})/g)].map(([, json]) => JSON.parse(json))
    assert.deepEqual(results.map(result => result.label), ["Connected Device", "Configured Device", "Configured Device"], output)
    for (const { label, width, expectedWidth, truncated } of results) {
      assert.ok(expectedWidth > 0, `${label}: no Qt text layout`)
      assert.equal(width, expectedWidth, `${label}: the phone name did not lay out as literal text`)
      assert.equal(truncated, false, `${label}: the synthetic phone name should fit`)
    }

    const install = [...output.matchAll(/INSTALL_PANEL (\{[^\n]+\})/g)].map(([, json]) => JSON.parse(json))
    assert.deepEqual(install.map(result => result.mode), ["INSTALL REQUIRED", "UPGRADE REQUIRED"], output)
    for (const { mode, copyFits, text } of install) {
      assert.equal(copyFits, true, `${mode}: the copy action must fit`)
      const [title, instructions, command, upgrade] = text
      assert.equal(title.value, "One more step")
      assert.match(instructions.value, /run the copied command.*review the PKGBUILD.*Press q.*If you're satisfied, run:/)
      assert.equal(command.value, "makepkg --syncdeps --install")
      assert.equal(command.lines, 1, `${mode}: the install command should fit on its own line`)
      if (mode === "UPGRADE REQUIRED") {
        assert.match(upgrade.value, /No need to re-pair\. If the service was running, restart it after upgrading:\nsystemctl --user restart ancs-bridge\.service/)
      } else {
        assert.equal(upgrade, undefined, "a missing daemon does not require an upgrade restart")
      }
      for (const item of text) {
        assert.ok(item.width <= item.available && item.bottom <= item.copyTop,
          `${mode}: text should fit before the actions (${JSON.stringify(item)})`)
      }
    }
    const checkedUpgrade = output.match(/UPGRADE_PANEL (\{[^\n]+\})/)
    assert.ok(checkedUpgrade, output)
    const { message, noteFits, doneSelected, installStillVisible } = JSON.parse(checkedUpgrade[1])
    assert.match(message, /No need to re-pair.*restart it after upgrading:\nsystemctl --user restart ancs-bridge\.service/s)
    assert.equal(noteFits, true, "the post-check restart command fits before Done")
    assert.equal(doneSelected, true, "Done is keyboard-selected after Check again")
    assert.equal(installStillVisible, false, "the upgrade reminder does not ask users to review again")
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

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
    Commands,
    Quickshell: { execDetached: argv => actions.push(["launch-intercepted", argv]) },
    root: {
      setupStep: "install", setupActionIndex: 0, setupActionCount: 3,
      bridgeService: {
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
    ["launch-intercepted", ["wl-copy", Commands.INSTALL_INSTRUCTIONS]],
    ["launch-intercepted", ["omarchy", "launch", "terminal"]], ["check"],
    ["check"], ["cancel"]
  ]))
  assert.equal(context.root.setupActionIndex, 2)
})
