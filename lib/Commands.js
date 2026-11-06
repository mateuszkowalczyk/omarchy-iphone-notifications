var DAEMON = "ancs-bridge"
var UNIT = "ancs-bridge.service"
// Open only a terminal. The user reviews and runs the copied instructions.
var INSTALL_TERMINAL_ARGV = ["omarchy", "launch", "terminal"]
// Recipe revision is separate from its pinned daemon source revision.
var INSTALL_RECIPE_COMMIT = "9063449e9d0da31df9b5c4860308d8ffcbaebd85"
var INSTALL_INSTRUCTIONS = [
  "# Requires base-devel, git, rust (cargo), pkgconf and less.",
  "# Use a new directory; stop if any command fails.",
  "git clone --no-checkout https://github.com/mateuszkowalczyk/ancs-bridge.git ancs-bridge-build &&",
  "cd ancs-bridge-build &&",
  "git checkout --detach " + INSTALL_RECIPE_COMMIT + " &&",
  "# Review the recipe BEFORE running makepkg (q exits less).",
  "less PKGBUILD",
  "# Only after review, TYPE separately: makepkg --syncdeps --install",
  "# Return to the panel; installation does not pair or start the service."
].join("\n")
var REMOVE_TERMINAL_ARGV = ["omarchy", "launch", "terminal"]
// Display/copy only: the user reviews and runs this, with normal confirmation.
var REMOVE_INSTRUCTIONS = "sudo pacman -R ancs-bridge"

function daemon(command, options) {
  var args = [DAEMON, command]
  if (command === "setup" && options && options.repair === true) args.push("--repair")
  if (command === "teardown" && options && options.forgetDevice === true) args.push("--forget-device")
  return args
}

function systemd(action) {
  return ["systemctl", "--user", action, UNIT]
}

function systemdEnableNow() {
  return ["systemctl", "--user", "enable", "--now", UNIT]
}

function setupResponse(command, requestId, accept) {
  if (command === "cancel") return JSON.stringify({ v: 1, command: "cancel" }) + "\n"
  if (requestId) {
    return JSON.stringify({
      v: 1,
      command: "confirm",
      requestId: String(requestId),
      accept: command === "confirm" ? !!accept : false
    }) + "\n"
  }
  return JSON.stringify({ v: 1, command: command === "confirm" && accept === false ? "reject" : command }) + "\n"
}

function bluetoothPowerOn() {
  return ["omarchy", "bluetooth", "power", "on"]
}

function backoffDelay(attempt) {
  var delays = [1000, 2000, 5000, 10000, 30000]
  var index = Math.max(0, Math.min(delays.length - 1, Number(attempt) || 0))
  return delays[index]
}

if (typeof module !== "undefined") {
  module.exports = {
    daemon: daemon,
    systemd: systemd,
    systemdEnableNow: systemdEnableNow,
    setupResponse: setupResponse,
    bluetoothPowerOn: bluetoothPowerOn,
    backoffDelay: backoffDelay,
    INSTALL_TERMINAL_ARGV: INSTALL_TERMINAL_ARGV,
    INSTALL_RECIPE_COMMIT: INSTALL_RECIPE_COMMIT,
    INSTALL_INSTRUCTIONS: INSTALL_INSTRUCTIONS,
    REMOVE_TERMINAL_ARGV: REMOVE_TERMINAL_ARGV,
    REMOVE_INSTRUCTIONS: REMOVE_INSTRUCTIONS,
    UNIT: UNIT
  }
}
