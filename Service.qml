import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Bluetooth
import "lib/Contract.js" as Contract
import "lib/Commands.js" as Commands
import "lib/Setup.js" as Setup
import "lib/PairingReset.js" as PairingReset
import "lib/IntegrationRemoval.js" as IntegrationRemoval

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
  property string serviceEnabledState: "unknown"
  property bool serviceDisabled: false
  property bool serviceStarting: false
  property bool serviceChanging: false
  property bool serviceDesiredActive: false
  property bool serviceControlChecking: false
  property string serviceControlAction: ""
  property string serviceControlError: ""
  property var status: null
  property string commandError: ""
  property string diagnosticCode: ""
  property bool refreshing: false
  property bool refreshPending: false
  property bool actionCheckQueued: false
  property bool setupActive: false
  property string setupStep: "idle"
  property string setupErrorCode: ""
  property bool setupDependencyPending: false
  property bool setupUpgradePending: false
  property bool setupPairingRequested: false
  property bool setupLaunchPending: false
  property string setupDeviceName: ""
  property string setupPasskey: ""
  property bool setupExistingBond: false
  property bool setupCompleteReceived: false
  property bool setupAllowConfirmed: false
  property bool setupCancelRequested: false
  property bool setupCleanupPending: false
  property bool setupHandoffAuthorized: false
  property bool setupHandoffCheckPending: false
  property int setupHandoffCheckAttempts: 0
  readonly property int setupHandoffMaxChecks: 5
  readonly property bool setupBusy: root.setupActive && ["pairingReset", "install", "allowNotifications", "error", "complete", "upgradeComplete"].indexOf(root.setupStep) === -1
  readonly property string setupTitle: root.setupStep === "confirmation" && root.setupExistingBond
    ? "Use the existing pairing?" : Setup.stepTitle(root.setupStep)
  readonly property string setupMessage: root.setupStep === "error"
    ? Setup.errorMessage(root.setupErrorCode) : Setup.stepMessage(root.setupStep)
  readonly property bool setupDoneAvailable: (root.setupStep === "complete" || root.setupStep === "upgradeComplete") && !setupProcess.running
    && !root.setupDependencyPending && !setupEnableProcess.running && !root.setupHandoffCheckPending
  property bool pairingResetActive: false
  property string pairingResetStep: "idle"
  property string pairingResetErrorCode: ""
  property string pairingResetTargetAddress: ""
  property bool pairingResetTeardownSucceeded: false
  property bool pairingResetTeardownAttempted: false
  property int pairingResetCheckAttempts: 0
  readonly property int pairingResetMaxChecks: 5
  readonly property bool pairingResetAvailable: PairingReset.eligible(root)
    && !root.setupActive && !root.serviceChanging && !root.pairingResetActive && !root.removalActive
  readonly property bool pairingResetBusy: root.pairingResetActive
    && ["checking", "cleaning", "verifying"].indexOf(root.pairingResetStep) !== -1
  readonly property string pairingResetTitle: PairingReset.stepTitle(root.pairingResetStep)
  readonly property string pairingResetMessage: PairingReset.stepMessage(root.pairingResetStep, root.pairingResetErrorCode)
  property bool removalActive: false
  property string removalStep: "idle"
  property bool removalRemovePackage: false
  property string removalErrorCode: ""
  property string removalTargetAddress: ""
  property bool removalTeardownAttempted: false
  property int removalCheckAttempts: 0
  readonly property int removalMaxChecks: 5
  property bool removalProcessStarted: false
  property double removalStartedAtMs: 0
  property double removalElapsedMs: 0
  property int removalExitCode: -1
  property int removalExitStatus: -1
  // A progress-notice deadline, never permission to kill or retry a live child.
  readonly property int removalNoticeAfterMs: 30000
  readonly property bool removalAvailable: IntegrationRemoval.eligible(root)
    && !root.setupActive && !root.serviceChanging && !root.pairingResetActive && !root.removalActive
  readonly property bool removalBusy: root.removalActive
    && ["checking", "cleaning", "verifying"].indexOf(root.removalStep) !== -1
  readonly property string removalTitle: IntegrationRemoval.stepTitle(root.removalStep, root.removalErrorCode)
  readonly property string removalMessage: IntegrationRemoval.stepMessage(
    root.removalStep, root.removalErrorCode, root.removalRemovePackage)
  property int powerAttempt: 0
  property double lastPowerCommandMs: 0
  readonly property int nextPowerRetryMs: Commands.backoffDelay(root.powerAttempt)
  readonly property bool serviceToggleAvailable: root.daemonAvailable && root.apiCompatible && !!root.status
    && (root.serviceState === "active" || root.serviceState === "inactive")
    && !root.setupActive && !root.pairingResetActive && !root.removalActive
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
    root.serviceControlError = ""
    root.serviceChanging = true
    root.serviceControlChecking = true
    root.requestActionRefresh()
    return true
  }

  function beginSetup() {
    if (root.setupActive || root.serviceChanging || root.pairingResetActive || root.removalActive) return false
    root.setupActive = true
    root.setupStep = "checking"
    root.setupErrorCode = ""
    root.setupUpgradePending = root.daemonAvailable && !root.apiCompatible
    root.setupDeviceName = ""
    root.setupPasskey = ""
    root.setupPairingRequested = false
    root.setupLaunchPending = false
    root.setupCompleteReceived = false
    root.setupAllowConfirmed = false
    root.setupCancelRequested = false
    root.setupCleanupPending = false
    root.setupHandoffAuthorized = false
    root.resetSetupHandoffCheck()
    root.startSetupChecks()
    return true
  }

  function startSetup() {
    return root.beginSetup()
  }

  function checkSetupDependency() {
    if (!root.setupActive || root.setupDependencyPending || setupDoctorProcess.running
      || (root.setupStep !== "install" && root.setupStep !== "checking"
        && !(root.setupStep === "complete" && root.setupHandoffAuthorized))) return false
    root.setupDependencyPending = true
    if (root.setupPairingRequested || root.setupHandoffAuthorized) root.requestActionRefresh()
    else if (!root.refreshing) root.refresh()
    return true
  }

  function startSetupChecks() {
    root.setupStep = root.apiCompatible ? "checking" : "install"
    if (root.setupStep === "install") setupInstallTimer.start()
    root.checkSetupDependency()
  }

  function continueSetup() {
    if (!root.setupActive || root.setupBusy) return false
    root.setupErrorCode = ""
    if (root.setupStep === "pairingReset") {
      root.setupPairingRequested = true
      root.setupStep = "checking"
      return root.checkSetupDependency()
    }
    if (root.setupStep === "allowNotifications") {
      root.setupAllowConfirmed = true
      root.setupStep = "complete"
      if (root.setupCompleteReceived && !setupProcess.running) root.requestSetupHandoff()
      return true
    }
    return false
  }

  function finishSetupDependencyCheck() {
    if (!root.setupDependencyPending || root.actionCheckQueued) return
    root.setupDependencyPending = false
    if (!root.setupActive || root.setupCancelRequested) return
    var pairingRequested = root.setupPairingRequested
    root.setupPairingRequested = false
    var launchPending = root.setupLaunchPending
    root.setupLaunchPending = false
    if (!root.apiCompatible) {
      if (root.daemonAvailable) root.setupUpgradePending = true
      root.setupStep = "install"
      setupInstallTimer.start()
      return
    }
    setupInstallTimer.stop()
    if (!root.status || root.commandError) {
      root.setupErrorCode = "status-unavailable"
      root.setupStep = "error"
    } else if (root.serviceState === "unknown" || root.serviceEnabledState === "unknown") {
      root.setupErrorCode = "service-status-unavailable"
      root.setupStep = "error"
    } else if (root.setupHandoffAuthorized) {
      if (root.status.state === "unconfigured" || !root.status.deviceAddress) {
        root.setupErrorCode = "service-start-failed"
        root.setupStep = "error"
      } else {
        root.setupStep = "complete"
        if (!root.serviceActive || root.serviceEnabledState !== "enabled")
          setupEnableProcess.running = true
      }
    } else if (root.status.state !== "unconfigured") {
      // Installing a replacement binary does not invalidate an existing setup.
      if (root.setupUpgradePending && root.serviceActive) {
        root.setupStep = "upgradeComplete"
        return
      }
      root.setupActive = false
      root.setupStep = "idle"
    } else if (launchPending) {
      if (root.serviceState === "inactive") setupProcess.running = true
      else {
        root.setupErrorCode = "service-stop-failed"
        root.setupStep = "error"
      }
    } else if (pairingRequested) {
      root.beginSetupProcess()
    } else {
      root.setupStep = "checking"
      setupDoctorProcess.startDocument()
    }
  }

  function handleDoctor(exitCode, output) {
    if (!root.setupActive) return
    if (!root.apiCompatible) {
      root.startSetupChecks()
      return
    }
    if (exitCode !== 0) {
      root.setupErrorCode = "doctor-failed"
      root.setupStep = "error"
      return
    }
    try {
      var doctor = Contract.parseDoctor(output)
      if (!doctor.ok) {
        root.setupErrorCode = "doctor-failed"
        root.setupStep = "error"
        return
      }
      root.setupStep = "pairingReset"
    } catch (error) {
      root.setupErrorCode = "doctor-failed"
      root.setupStep = "error"
    }
  }

  function beginSetupProcess() {
    if (!root.apiCompatible) {
      root.startSetupChecks()
      return
    }
    root.setupStep = "pairing"
    // Always stop the production unit first. An unconfigured enabled unit can
    // be in a restart loop even when the cached is-active result is false.
    // Starting setup without this stop lets the two daemon processes compete.
    setupStopProcess.running = true
  }

  function finishSetupStop(exitCode) {
    if (root.setupCancelRequested) {
      root.finishCanceledSetupIfReady()
      return
    }
    if (!root.setupActive) return
    if (exitCode !== 0) {
      root.setupErrorCode = "service-stop-failed"
      root.setupStep = "error"
      return
    }
    // The executable may have changed while systemd was stopping the unit.
    root.setupLaunchPending = true
    root.setupDependencyPending = true
    root.requestActionRefresh()
  }

  function handleSetupLine(line) {
    if (!root.setupActive || root.setupCancelRequested) return
    try {
      var event = Contract.parseSetupEvent(String(line).trim())
      if (event.event === "state") {
        if (event.state === "waiting-for-iphone") root.setupStep = "pairing"
        else if (event.state === "verifying-ancs" && root.setupStep !== "allowNotifications" && root.setupStep !== "complete") root.setupStep = "pairing"
        else if (event.state === "applying-configuration" && !root.setupAllowConfirmed) root.setupStep = "allowNotifications"
      } else if (event.event === "confirmation-request") {
        root.setupDeviceName = event.deviceName
        root.setupPasskey = event.passkey || ""
        root.setupExistingBond = event.kind === "existing-bond"
        root.setupStep = "confirmation"
      } else if (event.event === "complete") {
        root.setupCompleteReceived = true
        if (!root.setupAllowConfirmed) root.setupStep = "allowNotifications"
      } else if (event.event === "error") {
        root.setupErrorCode = event.code || "setup-failed"
        root.setupStep = "error"
      }
    } catch (error) {
      root.setupErrorCode = "invalid-setup-output"
      root.setupStep = "error"
      setupProcess.running = false
    }
  }

  function confirmPairing(accept) {
    if (!root.setupActive || root.setupStep !== "confirmation" || !setupProcess.running)
      return false
    if (accept && !root.apiCompatible) return false
    setupProcess.write(Commands.setupResponse(accept ? "confirm" : "reject"))
    root.setupStep = accept ? "allowNotifications" : "error"
    if (!accept) root.setupErrorCode = "pairing-rejected"
    return true
  }

  function retrySetup() {
    if (!root.setupActive || root.setupBusy) return false
    root.setupErrorCode = ""
    if (!root.setupHandoffAuthorized) {
      root.setupCompleteReceived = false
      root.setupAllowConfirmed = false
    }
    root.resetSetupHandoffCheck()
    root.startSetupChecks()
    return true
  }

  function cancelSetup() {
    if (!root.setupActive) return false
    root.setupCancelRequested = true
    var processWasRunning = setupProcess.running || setupStopProcess.running
      || setupDoctorProcess.running || setupEnableProcess.running
    if (setupProcess.running) {
      setupProcess.write(Commands.setupResponse("cancel"))
      setupProcess.running = false
    }
    setupStopProcess.running = false
    root.setupDependencyPending = false
    root.actionCheckQueued = false
    root.setupPairingRequested = false
    root.setupLaunchPending = false
    setupDoctorProcess.running = false
    setupEnableProcess.running = false
    setupInstallTimer.stop()
    root.setupCleanupPending = processWasRunning
    if (processWasRunning) {
      root.setupStep = "canceling"
    } else {
      root.resetCanceledSetup()
    }
    return true
  }

  function resetCanceledSetup() {
    root.setupActive = false
    root.setupStep = "idle"
    root.setupErrorCode = ""
    root.setupCompleteReceived = false
    root.setupAllowConfirmed = false
    root.setupCleanupPending = false
    root.setupHandoffAuthorized = false
    root.resetSetupHandoffCheck()
  }

  function finishCanceledSetupIfReady() {
    if (!root.setupCleanupPending) return
    if (setupProcess.running || setupStopProcess.running
      || setupDoctorProcess.running || setupEnableProcess.running) return
    root.resetCanceledSetup()
  }

  function finishSetup() {
    if (!root.setupDoneAvailable) return false
    root.setupActive = false
    root.setupStep = "idle"
    root.setupErrorCode = ""
    root.setupCompleteReceived = false
    root.setupAllowConfirmed = false
    root.setupHandoffAuthorized = false
    root.resetSetupHandoffCheck()
    root.refresh()
    return true
  }

  function requestSetupHandoff() {
    if (!root.setupActive || !root.setupCompleteReceived || !root.setupAllowConfirmed) return
    root.setupHandoffAuthorized = true
    if (!root.apiCompatible) root.startSetupChecks()
    else root.checkSetupDependency()
  }

  function finishSetupProcess(exitCode) {
    if (root.setupCancelRequested) {
      root.finishCanceledSetupIfReady()
      return
    }
    if (!root.setupActive) return
    if (exitCode === 0 && root.setupCompleteReceived) {
      if (root.setupAllowConfirmed) root.requestSetupHandoff()
      else root.setupStep = "allowNotifications"
    } else if (root.setupStep !== "error") {
      root.setupErrorCode = "setup-failed"
      root.setupStep = "error"
    }
  }

  function finishSetupEnable(exitCode) {
    if (root.setupCancelRequested) {
      root.finishCanceledSetupIfReady()
      return
    }
    if (!root.setupActive) return
    if (exitCode !== 0) root.setupHandoffCheckPending = true
    root.setupHandoffCheckAttempts = 0
    root.refresh()
  }

  function resetSetupHandoffCheck() {
    root.setupHandoffCheckPending = false
    root.setupHandoffCheckAttempts = 0
    setupHandoffTimer.stop()
  }

  function reconcileSetupHandoff() {
    if (!root.setupHandoffCheckPending) return
    if (!root.setupActive || root.setupStep !== "complete") {
      root.resetSetupHandoffCheck()
      return
    }
    if (root.apiCompatible && !root.commandError && root.serviceActive
      && root.serviceEnabledState === "enabled") {
      root.resetSetupHandoffCheck()
      return
    }
    root.setupHandoffCheckAttempts += 1
    if (root.setupHandoffCheckAttempts >= root.setupHandoffMaxChecks) {
      root.resetSetupHandoffCheck()
      root.setupErrorCode = "service-start-failed"
      root.setupStep = "error"
      return
    }
    setupHandoffTimer.restart()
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
    root.requestActionRefresh()
  }

  function finishServiceControlCheck() {
    root.serviceControlChecking = false
    if (!root.serviceToggleAvailable || root.serviceActive === root.serviceDesiredActive) {
      root.serviceChanging = false
      if (root.apiCompatible && root.serviceState === "unknown")
        root.serviceControlError = "service-check-failed"
      return
    }
    root.serviceControlAction = root.serviceDesiredActive ? "start" : "stop"
    root.serviceStarting = root.serviceDesiredActive
    serviceControlProcess.running = true
  }

  function beginPairingReset() {
    if (!root.pairingResetAvailable) return false
    root.pairingResetActive = true
    root.pairingResetTargetAddress = root.status.deviceAddress
    root.pairingResetTeardownSucceeded = false
    root.pairingResetTeardownAttempted = false
    root.pairingResetStep = "checking"
    root.pairingResetErrorCode = ""
    root.requestActionRefresh()
    return true
  }

  function beginRemoval() {
    if (!root.removalAvailable) return false
    root.removalActive = true
    root.removalTargetAddress = root.status.deviceAddress
    root.removalTeardownAttempted = false
    root.removalStep = "confirm"
    root.removalRemovePackage = false
    root.removalErrorCode = ""
    root.removalCheckAttempts = 0
    return true
  }

  function confirmRemoval(removePackage) {
    if (!root.removalActive || root.removalStep !== "confirm" || removalProcess.running)
      return false
    root.removalRemovePackage = removePackage === true
    root.removalStep = "checking"
    root.removalErrorCode = ""
    root.requestActionRefresh()
    return true
  }

  function cancelRemoval() {
    if (!root.removalActive || root.removalStep !== "confirm") return false
    root.resetRemovalState()
    return true
  }

  function retryRemoval() {
    if (!root.removalActive || root.removalStep !== "error" || removalProcess.running) return false
    root.removalStep = "checking"
    root.removalErrorCode = ""
    root.requestActionRefresh()
    return true
  }

  function launchRemovalTeardown() {
    root.removalStep = "cleaning"
    root.removalCheckAttempts = 0
    root.startRemovalMonitor()
    removalProcess.running = true
  }

  function backFromRemoval() {
    if (!root.removalActive || root.removalStep !== "error" || removalProcess.running) return false
    root.resetRemovalState()
    root.refresh()
    return true
  }

  function finishRemoval() {
    if (!root.removalActive || root.removalStep !== "complete") return false
    root.resetRemovalState()
    root.refresh()
    return true
  }

  function resetRemovalState() {
    removalTimer.stop()
    removalProcessTimer.stop()
    root.removalActive = false
    root.removalStep = "idle"
    root.removalRemovePackage = false
    root.removalErrorCode = ""
    root.removalTargetAddress = ""
    root.removalCheckAttempts = 0
    root.removalProcessStarted = false
    root.removalStartedAtMs = 0
    root.removalElapsedMs = 0
    root.removalExitCode = -1
    root.removalExitStatus = -1
  }

  function startRemovalMonitor() {
    root.removalProcessStarted = false
    root.removalStartedAtMs = Date.now()
    root.removalElapsedMs = 0
    root.removalExitCode = -1
    root.removalExitStatus = -1
    removalProcessTimer.restart()
  }

  function checkRemovalProcess() {
    if (!root.removalActive || root.removalStep !== "cleaning") return
    root.removalElapsedMs = Math.max(0, Date.now() - root.removalStartedAtMs)
    // Quickshell emits runningChanged but no exited on FailedToStart.
    // Defer signal checks so started/exited handlers settle before inspection.
    if (!removalProcess.running && !root.removalProcessStarted) {
      removalProcessTimer.stop()
      root.removalStep = "error"
      root.removalErrorCode = "teardown-start-failed"
    } else if (root.removalElapsedMs >= root.removalNoticeAfterMs) {
      // Even a missing exit callback cannot prove cleanup or free the workflow.
      root.removalErrorCode = "teardown-overdue"
    }
  }

  function handleRemovalExit(exitCode, exitStatus) {
    if (!root.removalActive || root.removalStep !== "cleaning") return
    removalProcessTimer.stop()
    root.removalElapsedMs = Math.max(0, Date.now() - root.removalStartedAtMs)
    root.removalExitCode = exitCode
    root.removalExitStatus = typeof exitStatus === "number" ? exitStatus : -1
    if (exitCode !== 0 || root.removalExitStatus !== 0) {
      root.removalStep = "error"
      root.removalErrorCode = "teardown-failed"
      return
    }
    root.removalStep = "verifying"
    root.removalErrorCode = ""
    root.removalCheckAttempts = 0
    root.requestActionRefresh()
  }

  function reconcileRemoval() {
    if (root.actionCheckQueued || !root.removalActive || root.removalStep !== "verifying") return
    var result = IntegrationRemoval.verificationResult(
      root.status, root.serviceState, root.serviceEnabledState, root.commandError)
    if (result === "success") {
      removalTimer.stop()
      root.removalStep = "complete"
      root.removalErrorCode = ""
      root.removalCheckAttempts = 0
      if (root.removalRemovePackage) {
        // Detached launch cannot confirm terminal or package-manager success.
        // Even a synchronous launch error must not undo verified cleanup.
        try {
          Quickshell.execDetached(Commands.REMOVE_TERMINAL_ARGV)
        } catch (error) {
          root.removalErrorCode = "terminal-launch-failed"
        }
      }
      return
    }
    root.removalCheckAttempts += 1
    if (result === "invalid" || root.removalCheckAttempts >= root.removalMaxChecks) {
      root.removalStep = "error"
      root.removalErrorCode = "removal-verification-failed"
      return
    }
    removalTimer.restart()
  }

  function retryPairingReset() {
    if (!root.pairingResetActive || root.pairingResetStep !== "error"
      || pairingResetProcess.running) return false
    root.pairingResetStep = "checking"
    root.pairingResetErrorCode = ""
    root.requestActionRefresh()
    return true
  }

  function finishTeardownCheck(reset) {
    var target = reset ? root.pairingResetTargetAddress : root.removalTargetAddress
    var priorSuccess = reset ? root.pairingResetTeardownSucceeded
      : root.removalExitCode === 0 && root.removalExitStatus === 0
    var attemptedTeardown = reset ? root.pairingResetTeardownAttempted : root.removalTeardownAttempted
    var eligible = reset ? PairingReset.eligible(root) : IntegrationRemoval.eligible(root)
    var error = ""
    var verifyOnly = false
    if (!root.apiCompatible) error = "compatible-daemon-required"
    else if (!root.commandError && root.status) {
      // Retry can verify an already successful teardown without launching it again.
      verifyOnly = priorSuccess && root.status.state === "unconfigured"
      // In 0.2.0 this stale result is synthesized from current configuration,
      // not taken from the runtime snapshot. It is safe only for an existing retry.
      var stoppedWithConfiguration = attemptedTeardown && root.serviceState === "inactive"
        && root.status.state === "error" && root.status.stale && root.status.pid === null
        && root.status.reasonCode === "daemon-not-running"
      if (!verifyOnly && ((!eligible && !stoppedWithConfiguration) || root.status.deviceAddress !== target))
        error = "cleanup-target-unavailable"
    } else error = "cleanup-target-unavailable"

    if (reset) {
      if (error) {
        root.pairingResetStep = "error"
        root.pairingResetErrorCode = error
      } else {
        root.pairingResetCheckAttempts = 0
        root.pairingResetStep = verifyOnly ? "verifying" : "cleaning"
        if (verifyOnly) root.reconcilePairingReset()
        else {
          root.pairingResetTeardownSucceeded = false
          pairingResetProcess.running = true
        }
      }
    } else if (error) {
      root.removalStep = "error"
      root.removalErrorCode = error
    } else if (verifyOnly) {
      root.removalStep = "verifying"
      root.removalCheckAttempts = 0
      root.reconcileRemoval()
    } else root.launchRemovalTeardown()
  }

  function backFromPairingReset() {
    if (!root.pairingResetActive || root.pairingResetBusy) return false
    pairingResetTimer.stop()
    root.pairingResetActive = false
    root.pairingResetStep = "idle"
    root.pairingResetErrorCode = ""
    root.pairingResetCheckAttempts = 0
    root.refresh()
    return true
  }

  function handlePairingResetExit(exitCode) {
    if (!root.pairingResetActive || root.pairingResetStep !== "cleaning") return
    if (exitCode !== 0) {
      root.pairingResetStep = "error"
      root.pairingResetErrorCode = "teardown-failed"
      return
    }
    root.pairingResetTeardownSucceeded = true
    root.pairingResetStep = "verifying"
    root.pairingResetCheckAttempts = 0
    root.requestActionRefresh()
  }

  function reconcilePairingReset() {
    if (root.actionCheckQueued || !root.pairingResetActive || root.pairingResetStep !== "verifying") return
    var result = PairingReset.verificationResult(
      root.status, root.serviceState, root.serviceEnabledState, root.commandError)
    if (result === "success") {
      pairingResetTimer.stop()
      root.pairingResetActive = false
      root.pairingResetStep = "idle"
      root.pairingResetErrorCode = ""
      root.pairingResetCheckAttempts = 0
      return
    }
    root.pairingResetCheckAttempts += 1
    if (result === "invalid" || root.pairingResetCheckAttempts >= root.pairingResetMaxChecks) {
      root.pairingResetStep = "error"
      root.pairingResetErrorCode = "reset-verification-failed"
      return
    }
    pairingResetTimer.restart()
  }

  property var _statusCandidate: null
  property int _statusLineCount: 0
  property bool _statusDone: false
  property bool _serviceDone: false
  property bool _serviceEnabledDone: false

  function requestActionRefresh() {
    // Never let a probe begun before an exclusive action authorize that action.
    root.actionCheckQueued = root.refreshing
    root.refresh()
  }

  function finishMutationCheck() {
    if (root.actionCheckQueued) return
    if (root.serviceControlChecking) root.finishServiceControlCheck()
    else if (root.pairingResetActive && root.pairingResetStep === "checking") root.finishTeardownCheck(true)
    else if (root.removalActive && root.removalStep === "checking") root.finishTeardownCheck(false)
  }

  function refresh() {
    if (root.refreshing) {
      root.refreshPending = true
      return
    }
    root.refreshing = true
    root.refreshPending = false
    root.actionCheckQueued = false
    root.commandError = ""
    root.diagnosticCode = ""
    versionProcess.startDocument()
  }

  function beginDataRefresh() {
    root._statusDone = false
    root._serviceDone = false
    root._serviceEnabledDone = false
    root._statusCandidate = null
    root._statusLineCount = 0
    statusProcess.running = true
    serviceProcess.running = true
    serviceEnabledProcess.running = true
  }

  function finishDataRefresh() {
    if (!root._statusDone || !root._serviceDone || !root._serviceEnabledDone) return
    root.refreshing = false
    if (!root.actionCheckQueued && root.serviceChanging
      && !root.serviceControlChecking && root.serviceControlAction === "") {
      var startedFresh = root.serviceDesiredActive && root.serviceActive && root.status && !root.status.stale
      var stopped = !root.serviceDesiredActive && root.serviceState === "inactive"
      if (startedFresh || stopped) {
        root.serviceChanging = false
        root.serviceStarting = false
      }
    }
    root.reconcileSetupHandoff()
    root.reconcilePairingReset()
    root.reconcileRemoval()
    root.finishMutationCheck()
    root.finishSetupDependencyCheck()
    root.startPendingRefresh()
  }

  function startPendingRefresh() {
    if (!root.refreshPending) return
    root.refreshPending = false
    Qt.callLater(root.refresh)
  }

  function parseVersionResult(exitCode, output) {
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
      var version = Contract.parseVersion(output)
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
    if (root._statusLineCount !== 1 || !root._statusCandidate) {
      root.commandError = "invalid-status-output"
      root.diagnosticCode = "invalid-status-output"
      root.status = null
      return
    }
    root.status = root._statusCandidate
    root.commandError = ""
    root.diagnosticCode = ""
  }

  function handleStatusLine(line) {
    var value = String(line || "").trim()
    if (value === "") return
    root._statusLineCount += 1
    if (root._statusLineCount !== 1) {
      root._statusCandidate = null
      return
    }
    try {
      root._statusCandidate = Contract.parseStatus(value)
    } catch (error) {
      root._statusCandidate = null
    }
  }

  function finishStatusCheck(exitCode) {
    root.parseStatusResult(exitCode)
    root._statusDone = true
    root.finishDataRefresh()
  }

  function finishServiceActiveCheck(exitCode) {
    root.serviceActive = exitCode === 0
    root.serviceState = exitCode === 0 ? "active" : (exitCode === 3 ? "inactive" : "unknown")
    root._serviceDone = true
    root.finishDataRefresh()
  }

  function finishServiceEnabledCheck(output) {
    var state = output.trim()
    root.serviceEnabledState = state === "enabled" ? "enabled" : (state === "disabled" ? "disabled" : "unknown")
    root._serviceEnabledDone = true
    root.finishDataRefresh()
  }

  function finishVersionCheck(exitCode, output) {
    if (root.parseVersionResult(exitCode, output)) {
      root.beginDataRefresh()
      return
    }
    root.refreshing = false
    if (!root.actionCheckQueued && root.serviceChanging
      && !root.serviceControlChecking && root.serviceControlAction === "") {
      root.serviceChanging = false
      root.serviceStarting = false
    }
    if (!root.actionCheckQueued && root.pairingResetActive && root.pairingResetStep === "verifying") {
      root.pairingResetStep = "error"
      root.pairingResetErrorCode = "reset-verification-failed"
    }
    if (!root.actionCheckQueued && root.removalActive && root.removalStep === "verifying") {
      root.removalStep = "error"
      root.removalErrorCode = "removal-verification-failed"
    }
    root.reconcileSetupHandoff()
    root.finishMutationCheck()
    root.finishSetupDependencyCheck()
    root.startPendingRefresh()
  }

  component LaunchCheckedProcess: Process {
    id: checkedProcess
    property bool didStart: false
    signal failedToStart()

    onStarted: checkedProcess.didStart = true
    onRunningChanged: {
      // Quickshell 0.3 emits no exited signal when the child cannot launch.
      if (running) return
      if (!checkedProcess.didStart) checkedProcess.failedToStart()
      checkedProcess.didStart = false
    }
  }

  component DocumentProcess: LaunchCheckedProcess {
    function startDocument() {
      stdout = documentCollector.createObject(this)
      running = true
    }

    function takeDocument(needed) {
      var collector = stdout
      var output = needed ? collector.text : ""
      // Collector text is read-only. Release the collector before publishing
      // any result, including failure or cancellation.
      stdout = null
      collector.destroy()
      return output
    }
  }

  Component {
    id: documentCollector
    StdioCollector { waitForEnd: true }
  }

  DocumentProcess {
    id: versionProcess
    command: Commands.daemon("version")
    onFailedToStart: {
      takeDocument(false)
      root.finishVersionCheck(127, "")
    }
    onExited: function(exitCode) {
      root.finishVersionCheck(exitCode, takeDocument(exitCode === 0))
    }
  }

  LaunchCheckedProcess {
    id: statusProcess
    command: Commands.daemon("status")
    stdout: SplitParser { onRead: function(line) { root.handleStatusLine(line) } }
    onFailedToStart: root.finishStatusCheck(127)
    onExited: function(exitCode) { root.finishStatusCheck(exitCode) }
  }

  LaunchCheckedProcess {
    id: serviceProcess
    command: Commands.systemd("is-active")
    onFailedToStart: root.finishServiceActiveCheck(127)
    onExited: function(exitCode, exitStatus) {
      root.finishServiceActiveCheck(exitStatus === 0 ? exitCode : 127)
    }
  }

  LaunchCheckedProcess {
    id: serviceEnabledProcess
    command: Commands.systemd("is-enabled")
    stdout: StdioCollector { id: serviceEnabledStdout; waitForEnd: true }
    onFailedToStart: root.finishServiceEnabledCheck("")
    onExited: root.finishServiceEnabledCheck(String(serviceEnabledStdout.text || ""))
  }

  LaunchCheckedProcess {
    id: serviceControlProcess
    command: root.serviceControlAction !== "" ? Commands.systemd(root.serviceControlAction) : []
    onFailedToStart: root.handleServiceControlExit(127)
    onExited: function(exitCode, exitStatus) {
      root.handleServiceControlExit(exitStatus === 0 ? exitCode : 127)
    }
  }

  Process {
    id: powerProcess
    command: Commands.bluetoothPowerOn()
    onExited: function(exitCode) { root.handlePowerExit(exitCode) }
  }

  LaunchCheckedProcess {
    id: pairingResetProcess
    command: Commands.daemon("teardown", { forgetDevice: true })
    onDidStartChanged: if (didStart) root.pairingResetTeardownAttempted = true
    onFailedToStart: root.handlePairingResetExit(127)
    onExited: function(exitCode, exitStatus) {
      root.handlePairingResetExit(exitStatus === 0 ? exitCode : 127)
    }
  }

  Process {
    id: removalProcess
    command: Commands.daemon("teardown", { forgetDevice: true })
    // No stdout/stderr parser: discard arbitrary daemon output, including errors.
    onStarted: {
      root.removalProcessStarted = true
      root.removalTeardownAttempted = true
    }
    onRunningChanged: Qt.callLater(function() { root.checkRemovalProcess() })
    onExited: function(exitCode, exitStatus) { root.handleRemovalExit(exitCode, exitStatus) }
  }

  DocumentProcess {
    id: setupDoctorProcess
    command: Commands.daemon("doctor")
    onFailedToStart: {
      takeDocument(false)
      if (root.setupCancelRequested) root.finishCanceledSetupIfReady()
      else root.handleDoctor(127, "")
    }
    onExited: function(exitCode) {
      var output = takeDocument(!root.setupCancelRequested && exitCode === 0)
      if (root.setupCancelRequested) root.finishCanceledSetupIfReady()
      else root.handleDoctor(exitCode, output)
    }
  }

  LaunchCheckedProcess {
    id: setupStopProcess
    command: Commands.systemd("stop")
    onFailedToStart: root.finishSetupStop(127)
    onExited: function(exitCode, exitStatus) {
      root.finishSetupStop(exitStatus === 0 ? exitCode : 127)
    }
  }

  Process {
    id: setupProcess
    command: Commands.daemon("setup")
    stdinEnabled: true
    stdout: SplitParser { onRead: function(line) { root.handleSetupLine(line) } }
    onExited: function(exitCode) { root.finishSetupProcess(exitCode) }
  }

  LaunchCheckedProcess {
    id: setupEnableProcess
    command: Commands.systemdEnableNow()
    onFailedToStart: root.finishSetupEnable(127)
    onExited: function(exitCode) { root.finishSetupEnable(exitCode) }
  }

  Timer {
    id: setupHandoffTimer
    interval: 1000
    repeat: false
    onTriggered: root.refresh()
  }

  Timer {
    id: pairingResetTimer
    interval: 1000
    repeat: false
    onTriggered: root.refresh()
  }

  Timer {
    id: removalTimer
    interval: 1000
    repeat: false
    onTriggered: root.refresh()
  }

  Timer {
    id: removalProcessTimer
    interval: 1000
    repeat: true
    onTriggered: root.checkRemovalProcess()
  }

  Timer {
    id: setupInstallTimer
    interval: 2000
    repeat: true
    onTriggered: root.checkSetupDependency()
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
