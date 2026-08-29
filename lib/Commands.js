var DAEMON = "ancs-bridge"
var UNIT = "ancs-bridge.service"
var INSTALL_TERMINAL_ARGV = ["omarchy", "launch", "terminal", "omarchy", "pkg", "aur", "add", "ancs-bridge"]
var REMOVE_TERMINAL_ARGV = ["omarchy", "launch", "terminal", "omarchy", "pkg", "drop", "ancs-bridge"]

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
    REMOVE_TERMINAL_ARGV: REMOVE_TERMINAL_ARGV,
    UNIT: UNIT
  }
}
