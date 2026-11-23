var TITLES = {
  checking: "Checking old setup",
  cleaning: "Removing old setup",
  verifying: "Checking cleanup",
  error: "Setup reset failed"
}

var MESSAGES = {
  checking: "Checking the installed bridge and the missing iPhone pairing before resetting…",
  cleaning: "Removing the old pairing and bridge settings…",
  verifying: "Waiting for cleanup to finish…"
}

var ERRORS = {
  "compatible-daemon-required": "Reset requires ancs-bridge 0.2.0. Go back to install it, then try again.",
  "cleanup-target-unavailable": "The missing iPhone pairing could not be verified. No new cleanup was started. Go back and check the current setup.",
  "teardown-failed": "The old setup could not be removed. Nothing has been reported as reset.",
  "reset-verification-failed": "Cleanup could not be verified. Check the current setup before trying again."
}

function eligible(service) {
  var status = service && service.status
  return !!(service
    && service.daemonAvailable
    && service.apiCompatible
    && status
    && !status.stale
    && status.state === "error"
    && status.reasonCode === "configured-device-not-bonded"
    && status.deviceAddress)
}

function verificationResult(status, serviceState, serviceEnabledState, commandError) {
  if (commandError === "invalid-status-output" || commandError === "status-command-failed")
    return "invalid"
  if (serviceState === "unknown" || serviceEnabledState === "unknown") return "invalid"
  if (status && status.state === "unconfigured"
    && serviceState === "inactive" && serviceEnabledState === "disabled")
    return "success"
  return "pending"
}

function stepTitle(step) {
  return TITLES[step] || "Set up again"
}

function stepMessage(step, errorCode) {
  if (step === "error") return ERRORS[errorCode] || ERRORS["reset-verification-failed"]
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
