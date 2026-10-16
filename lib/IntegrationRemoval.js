var TITLES = {
  confirm: "Remove integration?",
  cleaning: "Removing integration",
  verifying: "Checking cleanup",
  error: "Removal failed",
  complete: "Integration removed"
}

var MESSAGES = {
  confirm: "This will unpair your iPhone and remove notification forwarding. You can also remove ancs-bridge.",
  cleaning: "Removing the bridge and its system changes…",
  verifying: "Waiting for cleanup to finish…"
}

var ERRORS = {
  "teardown-failed": "The integration could not be removed. Nothing has been reported as removed.",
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

function stepTitle(step) {
  return TITLES[step] || "Remove integration"
}

function stepMessage(step, errorCode, removePackage) {
  if (step === "error") return ERRORS[errorCode] || ERRORS["removal-verification-failed"]
  if (step === "complete") {
    var packageCopy = removePackage
      ? (errorCode === "terminal-launch-failed"
        ? " The package terminal could not be opened. Remove ancs-bridge separately in a terminal."
        : " Finish removing ancs-bridge in the package terminal. If it did not open or removal failed, remove the package separately. Package removal is not verified here.")
      : " ancs-bridge remains installed."
    return "The integration and Linux-side iPhone pairing were removed." + packageCopy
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
