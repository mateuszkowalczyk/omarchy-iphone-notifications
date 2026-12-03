var STEP_LABELS = {
  checking: "Checking your setup",
  pairingReset: "Prepare for pairing",
  install: "One more step",
  pairing: "Waiting for your iPhone...",
  confirmation: "Check the pairing code",
  allowNotifications: "Allow notifications",
  canceling: "Stopping setup",
  error: "Setup could not continue",
  complete: "All set!"
}

var STEP_MESSAGES = {
  checking: "Checking that iPhone notifications can be set up.",
  pairingReset: "If you paired this iPhone before, remove the old Bluetooth pairing on Omarchy and your iPhone, then continue.\n\nSetup always hides this iPhone from Omarchy’s Bluetooth audio devices and stops any phone from using Omarchy as a Bluetooth speaker or headset. WirePlumber may restart, briefly interrupting audio.",
  install: "Review the copied PKGBUILD in the terminal, then type makepkg --syncdeps --install separately. After an upgrade, restart the user service if it was running. Keep your existing iPhone pairing and return here.",
  pairing: "On your iPhone, open Settings → Bluetooth and choose \"omarchy\".",
  confirmation: "First tap Pair on your iPhone, after that confirm here.",
  allowNotifications: "On your iPhone, tap Allow to allow notification forwarding, then continue here.",
  canceling: "Cleaning up before returning to the dashboard.",
  error: "Try again, or cancel setup and return to the dashboard.",
  complete: "Your iPhone will connect shortly."
}

var STATE_LABELS = {
  "checking-environment": "Checking your setup",
  "waiting-for-iphone": "Waiting for your iPhone...",
  "verifying-ancs": "Checking your iPhone",
  "applying-configuration": "Completing setup"
}

function stepTitle(step) {
  return STEP_LABELS[step] || STEP_LABELS.error
}

function stepMessage(step) {
  return STEP_MESSAGES[step] || STEP_MESSAGES.error
}

function stateLabel(state) {
  return STATE_LABELS[state] || "Working on setup"
}

function errorMessage(code) {
  var messages = {
    "unsupported-api-version": "This version of ancs-bridge needs an update.",
    "doctor-failed": "Your system is not ready yet. Check Bluetooth and try again.",
    "status-unavailable": "The bridge could not check the saved iPhone setup. Try again.",
    "service-status-unavailable": "The panel could not check the notification service. Try again.",
    "service-stop-failed": "The current notification service could not be paused.",
    "service-start-failed": "The notification service could not be started.",
    "service-not-ready": "Your iPhone did not connect yet. Check Bluetooth and try again.",
    "pairing-rejected": "Pairing was rejected. Try setup again when you are ready.",
    "invalid-setup-output": "Setup returned an unexpected response. Try again.",
    "setup-failed": "Setup could not finish. Try again.",
    "environment-unavailable": "Your system is not ready yet. Check Bluetooth and try again."
  }
  return messages[code] || "Setup could not continue. Try again, or cancel setup and return to the dashboard."
}

if (typeof module !== "undefined") {
  module.exports = {
    stepTitle: stepTitle,
    stepMessage: stepMessage,
    stateLabel: stateLabel,
    errorMessage: errorMessage
  }
}
