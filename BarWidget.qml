import QtQuick
import qs.Commons
import qs.Ui

BarWidget {
  id: root
  moduleName: "mateuszkowalczyk.iphone-notifications"

  readonly property var bridgeService: root.bar && root.bar.shell && typeof root.bar.shell.serviceFor === "function"
    ? root.bar.shell.serviceFor(root.moduleName) : null
  readonly property string widgetState: bridgeService ? bridgeService.uiState : "attention"
  readonly property string tooltip: bridgeService
    ? bridgeService.stateLabel : "Checking iPhone notifications"
  readonly property string icon: widgetState === "ready" ? "󰂱"
    : widgetState === "waiting" ? "󰂯"
    : widgetState === "setup-required" ? "󰄰"
    : "󰂲"
  readonly property bool opened: panelLoader.item ? panelLoader.item.opened === true : false

  function injectPanel() {
    var target = panelLoader.item
    if (!target) return
    if ("bar" in target) target.bar = root.bar
    if ("shell" in target) target.shell = root.bar ? root.bar.shell : null
    if ("service" in target) target.service = root.bridgeService
    if ("anchorItem" in target) target.anchorItem = button
    if ("hostWidget" in target) target.hostWidget = root
  }

  function open() {
    if (panelLoader.item && panelLoader.item.open) panelLoader.item.open("{}")
  }

  function close() {
    if (panelLoader.item && panelLoader.item.close) panelLoader.item.close()
  }

  function toggle() {
    if (root.opened) root.close()
    else root.open()
  }

  onBarChanged: injectPanel()

  Loader {
    id: panelLoader
    active: true
    source: Qt.resolvedUrl("Panel.qml")
    visible: false
    onLoaded: {
      root.injectPanel()
      Qt.callLater(root.injectPanel)
    }
  }

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: root.icon
    active: root.widgetState === "ready"
    tooltipText: root.tooltip
    onPressed: root.toggle()
  }
}
