import QtQuick
import Quickshell
import qs.Commons
import qs.Ui
import "lib/Commands.js" as Commands
import "lib/Dashboard.js" as Dashboard
import "lib/Setup.js" as Setup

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
  property bool setupMode: false
  property int setupActionIndex: 0
  property bool pairingResetMode: false
  property int pairingResetActionIndex: 0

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
  readonly property var dashboard: Dashboard.viewModel(root.bridgeService)
  readonly property string setupStep: root.bridgeService && root.bridgeService.setupActive
    ? root.bridgeService.setupStep : "idle"
  readonly property bool setupVisible: root.setupMode && !!root.bridgeService && root.bridgeService.setupActive
  readonly property string pairingResetStep: root.bridgeService && root.bridgeService.pairingResetActive
    ? root.bridgeService.pairingResetStep : "idle"
  readonly property bool pairingResetVisible: root.pairingResetMode && !!root.bridgeService
    && root.bridgeService.pairingResetActive
  readonly property bool setupEntryAvailable: ["SETUP REQUIRED", "INSTALL REQUIRED", "UPGRADE REQUIRED"].indexOf(root.compact.status) !== -1

  function refreshService() {
    if (root.bridgeService && root.bridgeService.refresh) root.bridgeService.refresh()
  }

  function toggleService() {
    if (root.bridgeService && root.bridgeService.toggleService)
      root.bridgeService.toggleService()
  }

  function startSetup() {
    if (!root.bridgeService || !root.bridgeService.beginSetup) return
    if (root.bridgeService.beginSetup()) {
      root.setupMode = true
      root.setupActionIndex = 0
      Qt.callLater(function() { keyCatcher.forceActiveFocus() })
    }
  }

  function startPairingReset() {
    if (!root.bridgeService || !root.bridgeService.beginPairingReset) return
    if (root.bridgeService.beginPairingReset()) {
      root.pairingResetMode = true
      root.pairingResetActionIndex = 0
      Qt.callLater(function() { keyCatcher.forceActiveFocus() })
    }
  }

  function activatePairingResetAction() {
    var reset = root.bridgeService
    if (!reset) return
    if (root.pairingResetStep === "error") {
      if (root.pairingResetActionIndex === 0) reset.retryPairingReset()
      else root.closePairingReset()
    }
  }

  function closePairingReset() {
    if (!root.bridgeService) return
    if (root.bridgeService.pairingResetBusy) {
      root.close()
      return
    }
    if (root.bridgeService.backFromPairingReset) root.bridgeService.backFromPairingReset()
    root.pairingResetMode = false
    root.pairingResetActionIndex = 0
  }

  function movePairingResetAction(delta) {
    if (root.pairingResetActionCount <= 0) return
    root.pairingResetActionIndex = Math.max(0, Math.min(
      root.pairingResetActionCount - 1, root.pairingResetActionIndex + delta))
  }

  readonly property int pairingResetActionCount: root.pairingResetVisible
    && root.pairingResetStep === "error" ? 2 : 0

  function activateSetupAction() {
    var setup = root.bridgeService
    if (!setup) return
    if (root.setupStep === "install") {
      if (root.setupActionIndex === 0) {
        Quickshell.execDetached(Commands.INSTALL_TERMINAL_ARGV)
        setup.waitForInstallation()
      } else if (root.setupActionIndex === 1) setup.checkSetupDependency()
      else root.cancelSetup()
    } else if (root.setupStep === "pairingReset") {
      if (root.setupActionIndex === 0) setup.continueSetup()
      else root.cancelSetup()
    } else if (root.setupStep === "allowNotifications") {
      if (root.setupActionIndex === 0) setup.continueSetup()
      else root.cancelSetup()
    } else if (root.setupStep === "confirmation") {
      if (root.setupActionIndex === 0) setup.confirmPairing(true)
      else if (root.setupActionIndex === 1) setup.confirmPairing(false)
      else root.cancelSetup()
    } else if (root.setupStep === "complete") {
      if (setup.finishSetup()) root.setupMode = false
    } else if (root.setupStep === "error") {
      if (root.setupActionIndex === 0) setup.retrySetup()
      else root.cancelSetup()
    } else {
      root.cancelSetup()
    }
  }

  function cancelSetup() {
    if (root.bridgeService && root.bridgeService.cancelSetup) root.bridgeService.cancelSetup()
    root.setupMode = false
    root.setupActionIndex = 0
  }

  function moveSetupAction(delta) {
    var count = root.setupActionCount
    if (count <= 0) return
    root.setupActionIndex = Math.max(0, Math.min(count - 1, root.setupActionIndex + delta))
  }

  readonly property int setupActionCount: {
    if (!root.setupVisible) return 0
    if (root.setupStep === "pairingReset") return 2
    if (root.setupStep === "install") return 3
    if (root.setupStep === "allowNotifications") return 2
    if (root.setupStep === "confirmation") return 3
    if (root.setupStep === "error") return 2
    if (root.setupStep === "complete") return 1
    return 1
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
      if (root.bridgeService && root.bridgeService.setupActive) root.setupMode = true
      if (root.bridgeService && root.bridgeService.pairingResetActive) root.pairingResetMode = true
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
    contentHeight: panel.fittedContentHeight(root.setupVisible ? setupColumn.implicitHeight
      : (root.pairingResetVisible ? pairingResetColumn.implicitHeight : column.implicitHeight))

    Column {
      id: column
      anchors.fill: parent
      visible: !root.setupVisible && !root.pairingResetVisible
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

      Row {
        visible: root.setupEntryAvailable
        width: parent.width
        spacing: Style.space(8)

        Button {
          text: "Start setup"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.startSetup()
        }
      }

      Text {
        visible: !!(root.bridgeService && root.bridgeService.pairingResetAvailable)
        width: parent.width
        text: root.dashboard.guidance
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WordWrap
      }

      Row {
        visible: !!(root.bridgeService && root.bridgeService.pairingResetAvailable)
        width: parent.width
        spacing: Style.space(8)

        Button {
          text: "Set up again"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: !root.toggleFocused
          onHovered: function(hovered) { if (hovered) root.toggleFocused = false }
          onClicked: root.startPairingReset()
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

    Column {
      id: setupColumn
      anchors.fill: parent
      visible: root.setupVisible
      spacing: Style.space(12)

      Text {
        width: parent.width
        text: root.bridgeService ? root.bridgeService.setupTitle : "Set up iPhone notifications"
        color: root.contentForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.title
        font.bold: true
        wrapMode: Text.WordWrap
      }

      Text {
        width: parent.width
        visible: root.setupStep !== "pairing" && root.setupStep !== "confirmation" && root.setupStep !== "allowNotifications"
        text: root.bridgeService ? root.bridgeService.setupMessage : "Connect your iPhone for desktop notifications."
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WordWrap
      }

      Text {
        visible: root.setupStep === "pairing"
        width: parent.width
        text: "On your iPhone, open <b>Settings → Bluetooth</b> and choose <b>&quot;omarchy&quot;</b>."
        textFormat: Text.RichText
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WordWrap
      }

      Text {
        visible: root.setupStep === "confirmation"
        width: parent.width
        text: root.bridgeService ? root.bridgeService.setupPasskey : ""
        color: root.contentForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.display
        font.bold: true
        horizontalAlignment: Text.AlignHCenter
      }

      Text {
        visible: root.setupStep === "confirmation"
        width: parent.width
        text: "<b>First</b> tap &quot;Pair&quot; on your iPhone, <b>after that</b> confirm here."
        textFormat: Text.RichText
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WordWrap
      }

      Text {
        visible: root.setupStep === "allowNotifications"
        width: parent.width
        text: "On your iPhone, tap <b>Allow</b> to allow notification forwarding, then continue here."
        textFormat: Text.RichText
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WordWrap
      }

      Item { width: parent.width; implicitHeight: Style.space(4) }

      Row {
        width: parent.width
        spacing: Style.space(8)

        Button {
          visible: root.setupStep === "install"
          text: "Open terminal"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "install"
          text: "Check again"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 1
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 1 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "allowNotifications"
          text: "I tapped Allow"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "pairingReset"
          text: "Continue"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "confirmation"
          text: "Confirm pairing"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "confirmation"
          text: "Reject"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 1
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 1 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "error"
          text: "Retry"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "complete"
          text: "Done"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "install"
            || root.setupStep === "pairingReset"
            || root.setupStep === "allowNotifications"
            || root.setupStep === "confirmation" || root.setupStep === "error"
            || root.setupStep === "checking"
            || root.setupStep === "pairing"
          text: "Cancel"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === (root.setupActionCount - 1)
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = root.setupActionCount - 1 }
          onClicked: root.cancelSetup()
        }
      }
    }

    Column {
      id: pairingResetColumn
      anchors.fill: parent
      visible: root.pairingResetVisible
      spacing: Style.space(12)

      Text {
        width: parent.width
        text: root.bridgeService ? root.bridgeService.pairingResetTitle : "Set up again"
        color: root.contentForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.title
        font.bold: true
        wrapMode: Text.WordWrap
      }

      Text {
        width: parent.width
        text: root.bridgeService ? root.bridgeService.pairingResetMessage : ""
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WordWrap
      }

      Item { width: parent.width; implicitHeight: Style.space(4) }

      Row {
        width: parent.width
        spacing: Style.space(8)

        Button {
          visible: root.pairingResetStep === "error"
          text: "Retry"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.pairingResetActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.pairingResetActionIndex = 0 }
          onClicked: root.activatePairingResetAction()
        }

        Button {
          visible: root.pairingResetStep === "error"
          text: "Back"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.pairingResetActionIndex === 1
          onHovered: function(hovered) { if (hovered) root.pairingResetActionIndex = 1 }
          onClicked: root.closePairingReset()
        }
      }
    }

    PanelKeyCatcher {
      id: keyCatcher
      anchors.fill: parent
      z: 10

      onMoveRequested: function(dx, dy) {
        if (root.pairingResetVisible) {
          if (dx !== 0) root.movePairingResetAction(dx)
          return
        }
        if (root.setupVisible) {
          if (dx !== 0) root.moveSetupAction(dx)
          return
        }
        if (dx > 0) root.toggleFocused = true
        else if (dx < 0) root.toggleFocused = false
      }
      onActivateRequested: root.pairingResetVisible ? root.activatePairingResetAction()
        : root.setupVisible ? root.activateSetupAction()
        : (root.setupEntryAvailable && !root.toggleFocused
          ? root.startSetup()
          : (root.bridgeService && root.bridgeService.pairingResetAvailable && !root.toggleFocused
            ? root.startPairingReset() : (root.toggleFocused ? root.toggleService() : root.refreshService())))
      onCloseRequested: root.pairingResetVisible ? root.closePairingReset()
        : (root.setupVisible ? root.cancelSetup() : root.close())
      onTabRequested: function(direction) {
        if (root.pairingResetVisible) root.movePairingResetAction(direction)
        else if (root.setupVisible) root.moveSetupAction(direction)
        else root.toggleFocused = direction > 0
      }
    }
  }

}
