import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

Panel {
  id: root
  moduleName: "mateuszkowalczyk.iphone-notifications"
  ipcTarget: "mateuszkowalczyk.iphone-notifications"
  manageIpc: false

  property var shell: null
  property var service: null
  readonly property var bridgeService: service || (shell && typeof shell.serviceFor === "function" ? shell.serviceFor(moduleName) : null)
  readonly property string title: bridgeService ? bridgeService.stateLabel : "Checking iPhone notifications"

  onOpenedChanged: if (root.opened && root.bridgeService && root.bridgeService.refresh) root.bridgeService.refresh()

  KeyboardPanel {
    id: panel
    anchorItem: root.anchorItem
    owner: root
    bar: root.bar
    open: root.opened
    contentWidth: panel.fittedContentWidth(Style.space(360))
    contentHeight: panel.fittedContentHeight(content.implicitHeight)

    ColumnLayout {
      id: content
      anchors.fill: parent
      anchors.margins: Style.space(18)
      spacing: Style.space(10)

      Text {
        text: root.title
        color: Color.foreground
        font.family: Style.font.family
        font.pixelSize: Style.font.title
        font.bold: true
        Layout.fillWidth: true
      }

      Text {
        text: root.bridgeService && root.bridgeService.runtimeState !== ""
          ? "Daemon state: " + root.bridgeService.runtimeState
          : "The shared service is checking the daemon."
        color: Color.muted
        font.family: Style.font.family
        font.pixelSize: Style.font.normal
        wrapMode: Text.WordWrap
        Layout.fillWidth: true
      }

      Text {
        visible: !!(root.bridgeService && root.bridgeService.phoneName)
        text: root.bridgeService ? "Phone: " + root.bridgeService.phoneName : ""
        color: Color.foreground
        font.family: Style.font.family
        font.pixelSize: Style.font.normal
        Layout.fillWidth: true
      }

      Text {
        text: "Setup and dashboard controls arrive in the next iteration."
        color: Color.muted
        font.family: Style.font.family
        font.pixelSize: Style.font.small
        wrapMode: Text.WordWrap
        Layout.fillWidth: true
      }
    }
  }
}
