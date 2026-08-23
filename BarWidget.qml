import QtQuick
import qs.Commons
import qs.Ui
import "lib/Dashboard.js" as Dashboard

BarWidget {
  id: root
  moduleName: "mateuszkowalczyk.iphone-notifications"

  readonly property var bridgeService: root.bar && root.bar.shell && typeof root.bar.shell.serviceFor === "function"
    ? root.bar.shell.serviceFor(root.moduleName) : null
  readonly property string widgetState: bridgeService ? bridgeService.uiState : "attention"
  readonly property string tooltip: Dashboard.barTooltip(bridgeService)
  readonly property string icon: Dashboard.barIcon(bridgeService)
  readonly property bool opened: root.bar && root.bar.shell && typeof root.bar.shell.isPluginOpen === "function"
    ? root.bar.shell.isPluginOpen(root.moduleName) : false
  readonly property Item panelAnchor: button

  function open() {
    if (root.bar && root.bar.shell && typeof root.bar.shell.summon === "function")
      root.bar.shell.summon(root.moduleName, "{}")
  }

  function close() {
    if (root.bar && root.bar.shell && typeof root.bar.shell.hide === "function")
      root.bar.shell.hide(root.moduleName)
  }

  function toggle() {
    if (root.bar && root.bar.shell && typeof root.bar.shell.toggle === "function")
      root.bar.shell.toggle(root.moduleName, "{}")
  }

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: root.icon
    tooltipText: ""
    onPressed: root.toggle()
  }
}
