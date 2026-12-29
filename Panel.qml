import QtQuick
import Quickshell
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "lib/Commands.js" as Commands
import "lib/Dashboard.js" as Dashboard
import "lib/Setup.js" as Setup

Panel {
  id: root
  moduleName: "mateuszkowalczyk.iphone-notifications"
  ipcTarget: "mateuszkowalczyk.iphone-notifications"

  property Item focusRestoreItem: null
  property int dashboardActionIndex: 0
  property bool setupMode: false
  property int setupActionIndex: 0
  property bool pairingResetMode: false
  property int pairingResetActionIndex: 0
  property bool removalMode: false
  property int removalActionIndex: 0

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: Dashboard.barIcon(root.bridgeService)
    tooltipText: ""
    onPressed: {
      if (root.bar && root.bar.shell && typeof root.bar.shell.toggle === "function")
        root.bar.shell.toggle(root.moduleName)
      else
        root.toggle()
    }
  }

  readonly property color contentForeground: root.bar ? root.bar.foreground : Commons.Color.foreground
  readonly property color secondaryForeground: Qt.darker(root.contentForeground, 1.4)
  readonly property var bridgeService: root.bar && root.bar.shell && typeof root.bar.shell.serviceFor === "function"
    ? root.bar.shell.serviceFor(moduleName) : null
  readonly property var compact: Dashboard.compactModel(root.bridgeService)
  readonly property var dashboard: Dashboard.viewModel(root.bridgeService)
  readonly property string setupStep: root.bridgeService && root.bridgeService.setupActive
    ? root.bridgeService.setupStep : "idle"
  onSetupStepChanged: if (root.setupStep === "upgradeComplete") root.setupActionIndex = 0
  readonly property bool setupVisible: root.setupMode && !!root.bridgeService && root.bridgeService.setupActive
  readonly property string pairingResetStep: root.bridgeService && root.bridgeService.pairingResetActive
    ? root.bridgeService.pairingResetStep : "idle"
  readonly property bool pairingResetVisible: root.pairingResetMode && !!root.bridgeService
    && root.bridgeService.pairingResetActive
  readonly property string removalStep: root.bridgeService && root.bridgeService.removalActive
    ? root.bridgeService.removalStep : "idle"
  readonly property bool removalVisible: root.removalMode && !!root.bridgeService
    && root.bridgeService.removalActive
  readonly property bool removalPackageReady: root.removalVisible
    && root.removalStep === "complete" && root.bridgeService.removalRemovePackage
  readonly property bool setupEntryAvailable: ["SETUP REQUIRED", "INSTALL REQUIRED", "UPGRADE REQUIRED"].indexOf(root.compact.status) !== -1
  readonly property var dashboardActions: {
    var actions = []
    if (root.setupEntryAvailable) actions.push("setup")
    else if (root.bridgeService && root.bridgeService.pairingResetAvailable) actions.push("pairingReset")
    else actions.push("refresh")
    if (root.bridgeService && root.bridgeService.serviceToggleAvailable) actions.push("service")
    if (root.bridgeService && root.bridgeService.removalAvailable) actions.push("removal")
    return actions
  }
  readonly property string dashboardAction: root.dashboardActions.length > 0
    ? root.dashboardActions[Math.min(root.dashboardActionIndex, root.dashboardActions.length - 1)] : "refresh"
  readonly property int removalConfirmationWidth: Math.ceil(
    removalActions.implicitWidth + panel.padding * 2 + Style.space(4))
  readonly property int setupInstallWidth: Math.ceil(
    setupInstallActions.implicitWidth + panel.padding * 2 + Style.space(4))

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

  function startRemoval() {
    if (!root.bridgeService || !root.bridgeService.beginRemoval) return
    if (root.bridgeService.beginRemoval()) {
      root.removalMode = true
      root.removalActionIndex = 0
      Qt.callLater(function() { keyCatcher.forceActiveFocus() })
    }
  }

  function activateRemovalAction() {
    var removal = root.bridgeService
    if (!removal) return
    if (root.removalStep === "confirm") {
      if (root.removalActionIndex === 0) removal.confirmRemoval(false)
      else if (root.removalActionIndex === 1) removal.confirmRemoval(true)
      else root.closeRemoval()
    } else if (root.removalStep === "error") {
      if (root.removalActionIndex === 0) removal.retryRemoval()
      else root.closeRemoval()
    } else if (root.removalStep === "complete") {
      if (root.removalPackageReady && root.removalActionIndex === 0)
        Quickshell.execDetached(["wl-copy", Commands.REMOVE_INSTRUCTIONS])
      else if (removal.finishRemoval()) root.removalMode = false
    }
  }

  function closeRemoval() {
    if (!root.bridgeService) return
    if (root.bridgeService.removalBusy) {
      root.close()
      return
    }
    var closed = false
    if (root.removalStep === "confirm") closed = root.bridgeService.cancelRemoval()
    else if (root.removalStep === "error") closed = root.bridgeService.backFromRemoval()
    else if (root.removalStep === "complete") closed = root.bridgeService.finishRemoval()
    if (closed) {
      root.removalMode = false
      root.removalActionIndex = 0
    }
  }

  function moveRemovalAction(delta) {
    if (root.removalActionCount <= 0) return
    root.removalActionIndex = Math.max(0, Math.min(
      root.removalActionCount - 1, root.removalActionIndex + delta))
  }

  readonly property int removalActionCount: {
    if (!root.removalVisible) return 0
    if (root.removalStep === "confirm") return 3
    if (root.removalStep === "error") return 2
    if (root.removalStep === "complete") return root.removalPackageReady ? 2 : 1
    return 0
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
        Quickshell.execDetached(["wl-copy", Commands.INSTALL_INSTRUCTIONS])
        Quickshell.execDetached(Commands.INSTALL_TERMINAL_ARGV)
        setup.checkSetupDependency()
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
    } else if (root.setupStep === "complete" || root.setupStep === "upgradeComplete") {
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
    return 1
  }

  function selectDashboardAction(action) {
    var index = root.dashboardActions.indexOf(action)
    if (index >= 0) root.dashboardActionIndex = index
  }

  function moveDashboardAction(delta) {
    root.dashboardActionIndex = Math.max(0, Math.min(
      root.dashboardActions.length - 1, root.dashboardActionIndex + delta))
  }

  function activateDashboardAction() {
    if (root.dashboardAction === "setup") root.startSetup()
    else if (root.dashboardAction === "pairingReset") root.startPairingReset()
    else if (root.dashboardAction === "service") root.toggleService()
    else if (root.dashboardAction === "removal") root.startRemoval()
    else root.refreshService()
  }

  function captureFocusRestoreItem() {
    var activeWindow = Qt.application.activeWindow
    var activeItem = activeWindow && activeWindow.activeFocusItem
    if (activeItem && activeItem !== keyCatcher)
      root.focusRestoreItem = activeItem
  }

  onOpenedChanged: {
    if (root.opened) {
      root.dashboardActionIndex = 0
      if (root.bridgeService && root.bridgeService.setupActive) root.setupMode = true
      if (root.bridgeService && root.bridgeService.pairingResetActive) root.pairingResetMode = true
      if (root.bridgeService && root.bridgeService.removalActive) root.removalMode = true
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
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    focusTarget: keyCatcher
    contentWidth: panel.fittedContentWidth(root.setupVisible && root.setupStep === "install"
      ? Math.max(Style.space(380), root.setupInstallWidth)
      : (root.removalVisible && root.removalStep === "confirm"
        ? root.removalConfirmationWidth : Style.space(380)))
    contentHeight: panel.fittedContentHeight(root.setupVisible ? setupColumn.implicitHeight
      : (root.pairingResetVisible ? pairingResetColumn.implicitHeight
        : (root.removalVisible ? removalColumn.implicitHeight : column.implicitHeight)))

    Column {
      id: column
      anchors.fill: parent
      visible: !root.setupVisible && !root.pairingResetVisible && !root.removalVisible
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
          hasCursor: root.dashboardAction === "service"
          foreground: root.contentForeground
          accent: Commons.Color.accent
          onHovered: function(hovered) { if (hovered) root.selectDashboardAction("service") }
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
          hasCursor: root.dashboardAction === "setup"
          onHovered: function(hovered) { if (hovered) root.selectDashboardAction("setup") }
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
          hasCursor: root.dashboardAction === "pairingReset"
          onHovered: function(hovered) { if (hovered) root.selectDashboardAction("pairingReset") }
          onClicked: root.startPairingReset()
        }
      }

      PanelSeparator {
        visible: root.compact.showConnectedDevice
          || !!(root.bridgeService && root.bridgeService.removalAvailable)
        width: parent.width
        foreground: root.contentForeground
      }

      Item {
        visible: root.compact.showConnectedDevice
          || !!(root.bridgeService && root.bridgeService.removalAvailable)
        width: parent.width
        implicitHeight: Math.max(deviceLabel.implicitHeight, deviceValue.implicitHeight, removalButton.implicitHeight)

        Text {
          id: deviceLabel
          anchors.left: parent.left
          anchors.verticalCenter: parent.verticalCenter
          text: root.compact.showConnectedDevice ? "Connected Device" : "Configured Device"
          color: root.contentForeground
          opacity: 0.6
          font.family: Style.font.family
          font.pixelSize: Style.font.bodySmall
        }

        Text {
          id: deviceValue
          anchors.right: removalButton.visible ? removalButton.left : parent.right
          anchors.rightMargin: removalButton.visible ? Style.space(8) : 0
          anchors.verticalCenter: parent.verticalCenter
          width: Math.max(0, parent.width - deviceLabel.width - Style.space(12)
            - (removalButton.visible ? removalButton.width + Style.space(8) : 0))
          text: root.compact.phone
          textFormat: Text.PlainText
          color: root.contentForeground
          font.family: Style.font.family
          font.pixelSize: Style.font.bodySmall
          horizontalAlignment: Text.AlignRight
          elide: Text.ElideRight
        }

        Button {
          id: removalButton
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          visible: !!(root.bridgeService && root.bridgeService.removalAvailable)
          text: "󰆴"
          foreground: root.secondaryForeground
          fontFamily: Style.font.family
          hasCursor: root.dashboardAction === "removal"
          opacity: hasCursor || removalHover.hovered ? 0.85 : 0.55
          Accessible.name: "Remove integration"
          onHovered: function(hovered) { if (hovered) root.selectDashboardAction("removal") }
          onClicked: root.startRemoval()

          HoverHandler { id: removalHover }

          PanelToolTip {
            visible: removalHover.hovered
            text: "Remove integration"
            fontFamily: Style.font.family
          }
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
        visible: root.setupStep === "install"
        width: parent.width
        text: "makepkg --syncdeps --install"
        color: root.contentForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.Wrap
      }

      Text {
        visible: root.setupStep === "install" && root.compact.status === "UPGRADE REQUIRED"
        width: parent.width
        text: Setup.stepMessage("upgradeComplete")
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.Wrap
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
        visible: root.setupStep === "confirmation" && !root.bridgeService.setupExistingBond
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
        text: root.bridgeService && root.bridgeService.setupExistingBond
          ? "Confirm to use the existing Bluetooth pairing with your iPhone."
          : "<b>First</b> tap &quot;Pair&quot; on your iPhone, <b>after that</b> confirm here."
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

      Flow {
        id: setupActions
        width: parent.width
        visible: root.setupStep !== "install"
        spacing: Style.space(8)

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
          visible: root.setupStep === "complete" || root.setupStep === "upgradeComplete"
          enabled: !!(root.bridgeService && root.bridgeService.setupDoneAvailable)
          text: "Done"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          visible: root.setupStep === "pairingReset"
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

      Row {
        id: setupInstallActions
        visible: root.setupStep === "install"
        width: parent.width
        spacing: Style.space(8)

        Button {
          text: "Copy & open terminal"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 0 }
          onClicked: root.activateSetupAction()
        }

        Button {
          text: "Check again"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.setupActionIndex === 1
          onHovered: function(hovered) { if (hovered) root.setupActionIndex = 1 }
          onClicked: root.activateSetupAction()
        }

        Button {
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

    Column {
      id: removalColumn
      anchors.fill: parent
      visible: root.removalVisible
      spacing: Style.space(12)

      Text {
        width: parent.width
        text: root.bridgeService ? root.bridgeService.removalTitle : "Remove integration"
        color: root.contentForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.title
        font.bold: true
        wrapMode: Text.WordWrap
      }

      Text {
        width: parent.width
        text: root.bridgeService ? root.bridgeService.removalMessage : ""
        color: root.secondaryForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WordWrap
      }

      Item { visible: !root.removalPackageReady; width: parent.width; implicitHeight: Style.space(4) }

      Text {
        visible: root.removalPackageReady
        width: parent.width
        text: root.removalPackageReady ? Commands.REMOVE_INSTRUCTIONS : ""
        textFormat: Text.PlainText
        color: root.contentForeground
        font.family: Style.font.family
        font.pixelSize: Style.font.body
        wrapMode: Text.WrapAnywhere
      }

      Item { visible: root.removalPackageReady; width: parent.width; implicitHeight: Style.space(4) }

      Row {
        id: removalActions
        width: parent.width
        spacing: Style.space(8)

        Button {
          visible: root.removalStep === "confirm"
          text: "Remove device"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.removalActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.removalActionIndex = 0 }
          onClicked: root.activateRemovalAction()
        }

        Button {
          visible: root.removalStep === "confirm"
          text: "Remove device & service"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.removalActionIndex === 1
          onHovered: function(hovered) { if (hovered) root.removalActionIndex = 1 }
          onClicked: root.activateRemovalAction()
        }

        Button {
          visible: root.removalStep === "confirm"
          text: "Cancel"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.removalActionIndex === 2
          onHovered: function(hovered) { if (hovered) root.removalActionIndex = 2 }
          onClicked: root.closeRemoval()
        }

        Button {
          visible: root.removalStep === "error"
          text: "Retry"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.removalActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.removalActionIndex = 0 }
          onClicked: root.activateRemovalAction()
        }

        Button {
          visible: root.removalStep === "error"
          text: "Back"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.removalActionIndex === 1
          onHovered: function(hovered) { if (hovered) root.removalActionIndex = 1 }
          onClicked: root.closeRemoval()
        }

        Button {
          visible: root.removalPackageReady
          text: "Copy command"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.removalActionIndex === 0
          onHovered: function(hovered) { if (hovered) root.removalActionIndex = 0 }
          onClicked: root.activateRemovalAction()
        }

        Button {
          visible: root.removalStep === "complete"
          text: "Done"
          foreground: root.contentForeground
          fontFamily: Style.font.family
          hasCursor: root.removalActionIndex === (root.removalPackageReady ? 1 : 0)
          onHovered: function(hovered) { if (hovered) root.removalActionIndex = root.removalPackageReady ? 1 : 0 }
          onClicked: root.activateRemovalAction()
        }
      }
    }

    PanelKeyCatcher {
      id: keyCatcher
      anchors.fill: parent
      z: 10

      onMoveRequested: function(dx, dy) {
        if (root.removalVisible) {
          if (dx !== 0) root.moveRemovalAction(dx)
          return
        }
        if (root.pairingResetVisible) {
          if (dx !== 0) root.movePairingResetAction(dx)
          return
        }
        if (root.setupVisible) {
          if (dx !== 0) root.moveSetupAction(dx)
          return
        }
        if (dx !== 0) root.moveDashboardAction(dx)
      }
      onActivateRequested: root.removalVisible ? root.activateRemovalAction()
        : root.pairingResetVisible ? root.activatePairingResetAction()
        : root.setupVisible ? root.activateSetupAction()
        : root.activateDashboardAction()
      onCloseRequested: root.removalVisible ? root.closeRemoval()
        : root.pairingResetVisible ? root.closePairingReset()
        : (root.setupVisible && root.setupStep !== "upgradeComplete" ? root.cancelSetup() : root.close())
      onTabRequested: function(direction) {
        if (root.removalVisible) root.moveRemovalAction(direction)
        else if (root.pairingResetVisible) root.movePairingResetAction(direction)
        else if (root.setupVisible) root.moveSetupAction(direction)
        else root.moveDashboardAction(direction)
      }
    }
  }

}
