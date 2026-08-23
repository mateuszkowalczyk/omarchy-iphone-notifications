import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Bluetooth
import "lib/Contract.js" as Contract
import "lib/Commands.js" as Commands

Item {
  id: root

  property var shell: null
  readonly property string daemonUnit: Commands.UNIT
  readonly property int refreshIntervalMs: 10000
  readonly property var adapter: Bluetooth.defaultAdapter
  readonly property bool adapterAvailable: !!root.adapter
  readonly property bool bluetoothEnabled: !!(root.adapter && root.adapter.enabled)
  readonly property string adapterName: status && status.adapter ? status.adapter : (root.adapter && root.adapter.name ? String(root.adapter.name) : "")
  readonly property string adapterAddress: status && status.adapterAddress ? status.adapterAddress : ""

  property bool daemonAvailable: false
  property bool apiCompatible: false
  property string daemonVersion: ""
  property bool serviceActive: false
  property string serviceState: "unknown"
  property bool serviceDisabled: false
  property bool serviceStarting: false
  property bool serviceChanging: false
  property bool serviceDesiredActive: false
  property string serviceControlAction: ""
  property string serviceControlError: ""
  property var status: null
  property string commandError: ""
  property string diagnosticCode: ""
  property bool refreshing: false
  property bool refreshPending: false
  property int powerAttempt: 0
  property double lastPowerCommandMs: 0
  readonly property int nextPowerRetryMs: Commands.backoffDelay(root.powerAttempt)
  readonly property bool serviceToggleAvailable: root.daemonAvailable && root.apiCompatible
  readonly property bool serviceToggleChecked: root.serviceChanging ? root.serviceDesiredActive : root.serviceActive

  readonly property string uiState: Contract.uiStateFor(status, daemonAvailable, apiCompatible, serviceActive, commandError)
  readonly property string stateLabel: Contract.uiLabel(uiState, status, daemonAvailable, apiCompatible)
  readonly property string runtimeState: status ? status.state : ""
  readonly property string reasonCode: status && status.reasonCode ? status.reasonCode : ""
  readonly property string lastErrorCode: status && status.lastErrorCode ? status.lastErrorCode : ""
  readonly property string phoneName: status && status.deviceName ? status.deviceName : ""
  readonly property string phoneAddress: status && status.deviceAddress ? status.deviceAddress : ""
  readonly property string lastTransitionAt: status && status.lastTransitionAt ? status.lastTransitionAt : ""
  readonly property string lastNotificationAt: status && status.lastNotificationAt ? status.lastNotificationAt : ""
  readonly property bool servicesResolved: !!(status && status.servicesResolved)
  readonly property bool ancsAvailable: !!(status && status.ancsAvailable)
  readonly property bool subscribed: !!(status && status.subscribed)

  function requestBluetoothPowerOn() {
    if (root.bluetoothEnabled || powerProcess.running) return false
    var now = Date.now()
    if (now - root.lastPowerCommandMs < root.nextPowerRetryMs) return false
    root.lastPowerCommandMs = now
    powerProcess.running = true
    return true
  }

  function handlePowerExit(exitCode) {
    if (exitCode === 0) root.powerAttempt = 0
    else root.powerAttempt = Math.min(root.powerAttempt + 1, 4)
  }

  function toggleService() {
    if (!root.serviceToggleAvailable || root.serviceChanging) return false
    root.serviceDesiredActive = !root.serviceActive
    root.serviceControlAction = root.serviceDesiredActive ? "start" : "stop"
    root.serviceStarting = root.serviceDesiredActive
    root.serviceControlError = ""
    root.serviceChanging = true
    serviceControlProcess.running = true
    return true
  }

  function handleServiceControlExit(exitCode) {
    var action = root.serviceControlAction
    root.serviceControlAction = ""
    if (exitCode !== 0) {
      root.serviceChanging = false
      root.serviceStarting = false
      root.serviceDesiredActive = root.serviceActive
      root.serviceControlError = action === "start" ? "service-start-failed" : "service-stop-failed"
      return
    }
    root.serviceControlError = ""
    root.serviceDisabled = action === "stop"
    root.serviceStarting = action === "start"
    root.serviceChanging = true
    root.refresh()
  }

  property string _versionOutput: ""
  property string _statusOutput: ""
  property bool _statusDone: false
  property bool _serviceDone: false

  function refresh() {
    if (root.refreshing) {
      root.refreshPending = true
      return
    }
    root.refreshing = true
    root.refreshPending = false
    root.commandError = ""
    root.diagnosticCode = ""
    root._versionOutput = ""
    versionProcess.running = true
  }

  function beginDataRefresh() {
    root._statusDone = false
    root._serviceDone = false
    root._statusOutput = ""
    statusProcess.running = true
    serviceProcess.running = true
  }

  function finishDataRefresh() {
    if (!root._statusDone || !root._serviceDone) return
    root.refreshing = false
    if (root.serviceChanging && root.serviceControlAction === "") {
      var startedFresh = root.serviceDesiredActive && root.serviceActive && root.status && !root.status.stale
      var stopped = !root.serviceDesiredActive && !root.serviceActive
      if (startedFresh || stopped) {
        root.serviceChanging = false
        root.serviceStarting = false
      }
    }
    root.startPendingRefresh()
  }

  function startPendingRefresh() {
    if (!root.refreshPending) return
    root.refreshPending = false
    Qt.callLater(root.refresh)
  }

  function parseVersionResult(exitCode) {
    if (exitCode !== 0) {
      root.daemonAvailable = false
      root.apiCompatible = false
      root.daemonVersion = ""
      root.commandError = "daemon-missing"
      root.diagnosticCode = "version-command-failed"
      root.status = null
      return false
    }
    try {
      var version = Contract.parseVersion(root._versionOutput)
      root.daemonAvailable = true
      root.apiCompatible = true
      root.daemonVersion = version.version
      return true
    } catch (error) {
      root.daemonAvailable = true
      root.apiCompatible = false
      root.daemonVersion = ""
      root.commandError = "unsupported-api-version"
      root.diagnosticCode = "invalid-version-output"
      root.status = null
      return false
    }
  }

  function parseStatusResult(exitCode) {
    if (exitCode !== 0) {
      root.commandError = "status-command-failed"
      root.diagnosticCode = "status-command-failed"
      root.status = null
      return
    }
    try {
      root.status = Contract.parseStatus(root._statusOutput)
      root.commandError = ""
      root.diagnosticCode = ""
    } catch (error) {
      root.commandError = "invalid-status-output"
      root.diagnosticCode = "invalid-status-output"
      root.status = null
    }
  }

  Process {
    id: versionProcess
    command: Commands.daemon("version")
    stdout: StdioCollector { id: versionStdout; waitForEnd: true; onStreamFinished: root._versionOutput = text }
    stderr: StdioCollector { id: versionStderr; waitForEnd: true }
    onExited: function(exitCode) {
      root._versionOutput = String(versionStdout.text || root._versionOutput || "")
      if (root.parseVersionResult(exitCode)) root.beginDataRefresh()
      else {
        root.refreshing = false
        root.startPendingRefresh()
      }
    }
  }

  Process {
    id: statusProcess
    command: Commands.daemon("status")
    stdout: StdioCollector { id: statusStdout; waitForEnd: true; onStreamFinished: root._statusOutput = text }
    stderr: StdioCollector { id: statusStderr; waitForEnd: true }
    onExited: function(exitCode) {
      root._statusOutput = String(statusStdout.text || root._statusOutput || "")
      root.parseStatusResult(exitCode)
      root._statusDone = true
      root.finishDataRefresh()
    }
  }

  Process {
    id: serviceProcess
    command: Commands.systemd("is-active")
    stderr: StdioCollector { id: serviceStderr; waitForEnd: true }
    onExited: function(exitCode) {
      root.serviceActive = exitCode === 0
      root.serviceState = exitCode === 0 ? "active" : (exitCode === 3 ? "inactive" : "unknown")
      root._serviceDone = true
      root.finishDataRefresh()
    }
  }

  Process {
    id: serviceControlProcess
    command: root.serviceControlAction !== "" ? Commands.systemd(root.serviceControlAction) : []
    onExited: function(exitCode) { root.handleServiceControlExit(exitCode) }
  }

  Process {
    id: powerProcess
    command: Commands.bluetoothPowerOn()
    onExited: function(exitCode) { root.handlePowerExit(exitCode) }
  }

  Timer {
    interval: root.refreshIntervalMs
    running: true
    repeat: true
    onTriggered: root.refresh()
  }

  Component.onCompleted: root.refresh()

  onServiceActiveChanged: {
    if (!root.serviceChanging) {
      root.serviceDesiredActive = root.serviceActive
      if (root.serviceActive) root.serviceDisabled = false
    }
  }
}
