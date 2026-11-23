var TITLES = {
  confirm: "Remove integration?",
  checking: "Checking integration",
  cleaning: "Removing integration",
  verifying: "Checking cleanup",
  error: "Removal failed",
  complete: "Integration removed"
}

var MESSAGES = {
  confirm: "This will unpair your iPhone and remove notification forwarding. You can also remove ancs-bridge.",
  checking: "Checking the installed bridge and the selected iPhone before removing anything…",
  verifying: "Waiting for cleanup to finish…"
}

var ERRORS = {
  "compatible-daemon-required": "Cleanup requires ancs-bridge 0.2.0. Go back to install it, then try again.",
  "cleanup-target-unavailable": "The selected iPhone could not be verified. No new cleanup was started. Go back and check the current integration.",
  "teardown-start-failed": "Cleanup could not start. Check that ancs-bridge is installed before trying again.",
  "teardown-failed": "Cleanup did not finish. Some pairing or integration settings may already have changed. ancs-bridge has not been removed by this operation. Check the current integration before trying again.",
  "removal-verification-failed": "Cleanup could not be verified. Check the current integration before trying again."
}

function eligible(service) {
  var status = service && service.status
  return !!(service
    && service.daemonAvailable
    && service.apiCompatible
    && status
    && !status.stale
    && status.state !== "unconfigured"
    && status.deviceAddress)
}

function verificationResult(status, serviceState, serviceEnabledState, commandError) {
  if (commandError) return "invalid"
  if (serviceState === "unknown" || serviceEnabledState === "unknown") return "invalid"
  if (status && status.state === "unconfigured"
    && serviceState === "inactive" && serviceEnabledState === "disabled")
    return "success"
  return "pending"
}

function stepTitle(step, errorCode) {
  if (step === "cleaning" && errorCode === "teardown-overdue") return "Cleanup taking longer"
  return TITLES[step] || "Remove integration"
}

function stepMessage(step, errorCode, removePackage) {
  if (step === "error") return ERRORS[errorCode] || ERRORS["removal-verification-failed"]
  if (step === "cleaning") {
    var progress = errorCode === "teardown-overdue"
      ? "Still waiting for cleanup to exit. Some settings may already have changed. Keep waiting; do not start another cleanup."
      : "Removing your iPhone pairing and integration settings, and stopping notification forwarding…"
    return progress + (removePackage
      ? " ancs-bridge stays installed until cleanup is verified and you remove the package separately."
      : " ancs-bridge stays installed.")
  }
  if (step === "complete") {
    if (removePackage) {
      var terminalFailure = errorCode === "terminal-launch-failed"
        ? " The terminal could not be opened." : ""
      return "Linux-side pairing and integration settings were removed." + terminalFailure
        + " Run the command below to remove ancs-bridge. Package removal is not verified here."
        + " Forget “omarchy” in iPhone Settings → Bluetooth. The Omarchy plugin remains installed; remove it separately."
    }
    return "The integration and Linux-side iPhone pairing were removed. ancs-bridge remains installed."
      + " Also forget “omarchy” in iPhone Settings → Bluetooth. The Omarchy plugin remains installed."
  }
  return MESSAGES[step] || ""
}

if (typeof module !== "undefined") {
  module.exports = {
    eligible: eligible,
    verificationResult: verificationResult,
    stepTitle: stepTitle,
    stepMessage: stepMessage
  }
}
