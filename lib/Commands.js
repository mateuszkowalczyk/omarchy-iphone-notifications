var DAEMON = "ancs-bridge"
var UNIT = "ancs-bridge.service"
// Open only a terminal. The user reviews and runs the copied instructions.
var INSTALL_TERMINAL_ARGV = ["omarchy", "launch", "terminal"]
// Recipe revision is separate from its pinned daemon source revision.
var INSTALL_RECIPE_COMMIT = "2eb58959d155f14677d49a656f5665a7ac3cebd0"
var INSTALL_INSTRUCTIONS = [
  "git clone --no-checkout https://github.com/mateuszkowalczyk/ancs-bridge.git ancs-bridge-build",
  "cd ancs-bridge-build",
  "git checkout --detach " + INSTALL_RECIPE_COMMIT,
  "less PKGBUILD"
].join(" && ")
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

function setupResponse(command) {
  if (command !== "confirm" && command !== "reject" && command !== "cancel")
    throw new Error("unsupported setup command")
  return JSON.stringify({ v: 1, command: command }) + "\n"
}

if (typeof module !== "undefined") {
  module.exports = {
    daemon: daemon,
    systemd: systemd,
    systemdEnableNow: systemdEnableNow,
    setupResponse: setupResponse,
    INSTALL_TERMINAL_ARGV: INSTALL_TERMINAL_ARGV,
    INSTALL_RECIPE_COMMIT: INSTALL_RECIPE_COMMIT,
    INSTALL_INSTRUCTIONS: INSTALL_INSTRUCTIONS,
    REMOVE_TERMINAL_ARGV: REMOVE_TERMINAL_ARGV,
    REMOVE_INSTRUCTIONS: REMOVE_INSTRUCTIONS,
    UNIT: UNIT
  }
}
