import QtQuick
import Quickshell
import qs.Commons
import qs.Ui
import "lib/Dashboard.js" as Dashboard

Panel {
  id: root
  moduleName: "mateuszkowalczyk.iphone-notifications"
  ipcTarget: "mateuszkowalczyk.iphone-notifications"
  manageIpc: false

  property var shell: null
  property var service: null
  property Item anchorItem: null
  property Item focusRestoreItem: null
  property bool toggleFocused: false

  readonly property var effectiveBar: root.bar || (root.shell && root.shell.bar ? root.shell.bar : null)
  readonly property var resolvedBarWidget: root.effectiveBar && typeof root.effectiveBar.findPanelWidget === "function"
    ? root.effectiveBar.findPanelWidget(root.moduleName) : null
  readonly property var barIdentity: root.resolvedBarWidget || root
  readonly property Item resolvedAnchorItem: {
    if (root.anchorItem) return root.anchorItem
    var widget = root.resolvedBarWidget
    return widget && widget.panelAnchor ? widget.panelAnchor : null
  }
  readonly property color contentForeground: root.effectiveBar ? root.effectiveBar.foreground : Color.foreground
  readonly property color secondaryForeground: Qt.darker(root.contentForeground, 1.4)
  readonly property var bridgeService: service || (shell && typeof shell.serviceFor === "function" ? shell.serviceFor(moduleName) : null)
  readonly property var compact: Dashboard.compactModel(root.bridgeService)

  function refreshService() {
    if (root.bridgeService && root.bridgeService.refresh) root.bridgeService.refresh()
  }

  function toggleService() {
    if (root.bridgeService && root.bridgeService.toggleService)
      root.bridgeService.toggleService()
  }

  function captureFocusRestoreItem() {
    var activeWindow = Qt.application.activeWindow
    var activeItem = activeWindow && activeWindow.activeFocusItem
    if (activeItem && activeItem !== keyCatcher)
      root.focusRestoreItem = activeItem
  }

  onOpenedChanged: {
    if (root.opened) {
      root.toggleFocused = false
      root.captureFocusRestoreItem()
      Qt.callLater(function() { keyCatcher.forceActiveFocus() })
      root.refreshService()
    } else {
      Qt.callLater(function() {
        if (root.focusRestoreItem && root.focusRestoreItem.forceActiveFocus)
          root.focusRestoreItem.forceActiveFocus()
      })
    }
  }

  KeyboardPanel {
    id: panel
    anchorItem: root.resolvedAnchorItem || root
    owner: root.barIdentity
    bar: root.effectiveBar
    open: root.opened
    screen: root.resolvedAnchorItem && root.resolvedAnchorItem.QsWindow && root.resolvedAnchorItem.QsWindow.window
      ? root.resolvedAnchorItem.QsWindow.window.screen
      : (Quickshell.screens.length > 0 ? Quickshell.screens[0] : null)
    centerOnBar: !root.resolvedAnchorItem
    focusTarget: keyCatcher
    contentWidth: panel.fittedContentWidth(Style.space(380))
    contentHeight: panel.fittedContentHeight(column.implicitHeight)

    Column {
      id: column
      anchors.fill: parent
      spacing: Style.space(12)

      Item {
        width: parent.width
        implicitHeight: Math.max(heroIcon.implicitHeight, heroLabels.implicitHeight, serviceSwitch.implicitHeight)

        Text {
          id: heroIcon
          anchors.left: parent.left
          anchors.verticalCenter: parent.verticalCenter
          text: root.compact.icon
          color: root.contentForeground
          font.family: Style.font.family
          font.pixelSize: Style.font.display
        }

        Column {
          id: heroLabels
          anchors.left: heroIcon.right
          anchors.leftMargin: Style.space(14)
          anchors.right: serviceSwitch.left
          anchors.rightMargin: Style.space(12)
          anchors.verticalCenter: parent.verticalCenter
          spacing: Style.space(2)

          Text {
            text: "iPhone Notifications"
            color: root.contentForeground
            font.family: Style.font.family
            font.pixelSize: Style.font.title
            font.bold: true
            elide: Text.ElideRight
            width: parent.width
          }

          Item {
            width: Math.min(parent.width, heroStatus.implicitWidth)
            implicitHeight: heroStatus.implicitHeight

            Text {
              id: heroStatus
              anchors.fill: parent
              text: root.compact.status
              color: root.secondaryForeground
              font.family: Style.font.family
              font.pixelSize: Style.font.caption
              font.bold: true
              font.letterSpacing: 1.2
              elide: Text.ElideRight
            }

            HoverHandler { id: statusHover }

            PanelToolTip {
              visible: statusHover.hovered
              text: root.compact.tooltip
              fontFamily: Style.font.family
            }
          }
        }

        ToggleSwitch {
          id: serviceSwitch
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          checked: root.bridgeService && root.bridgeService.serviceToggleChecked
          busy: root.bridgeService && root.bridgeService.serviceChanging
          enabled: !!(root.bridgeService && root.bridgeService.serviceToggleAvailable)
          hasCursor: root.toggleFocused
          foreground: root.contentForeground
          accent: Color.accent
          onHovered: function(hovered) { if (hovered) root.toggleFocused = true }
          onToggled: root.toggleService()

          PanelToolTip {
            visible: serviceSwitch.containsMouse
            text: !root.bridgeService || !root.bridgeService.serviceToggleAvailable
              ? "Service control unavailable"
              : (serviceSwitch.checked ? "Stop ancs-bridge service" : "Start ancs-bridge service")
            fontFamily: Style.font.family
          }
        }
      }

      PanelSeparator {
        visible: root.compact.showConnectedDevice
        width: parent.width
        foreground: root.contentForeground
      }

      Item {
        visible: root.compact.showConnectedDevice
        width: parent.width
        implicitHeight: Math.max(deviceLabel.implicitHeight, deviceValue.implicitHeight)

        Text {
          id: deviceLabel
          anchors.left: parent.left
          anchors.verticalCenter: parent.verticalCenter
          text: "Connected Device"
          color: root.contentForeground
          opacity: 0.6
          font.family: Style.font.family
          font.pixelSize: Style.font.bodySmall
        }

        Text {
          id: deviceValue
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          width: Math.max(0, parent.width - deviceLabel.width - Style.space(12))
          text: root.compact.phone
          color: root.contentForeground
          font.family: Style.font.family
          font.pixelSize: Style.font.bodySmall
          horizontalAlignment: Text.AlignRight
          elide: Text.ElideRight
        }
      }
    }

    PanelKeyCatcher {
      id: keyCatcher
      anchors.fill: parent
      z: 10

      onMoveRequested: function(dx, dy) {
        if (dx > 0) root.toggleFocused = true
        else if (dx < 0) root.toggleFocused = false
      }
      onActivateRequested: root.toggleFocused ? root.toggleService() : root.refreshService()
      onCloseRequested: root.close()
      onTabRequested: function(direction) { root.toggleFocused = direction > 0 }
    }
  }
}
