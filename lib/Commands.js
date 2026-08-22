var DAEMON = "ancs-bridge"
var UNIT = "ancs-bridge.service"

function daemon(command, options) {
  var args = [DAEMON, command]
  if (command === "setup" && options && options.repair === true) args.push("--repair")
  if (command === "teardown" && options && options.forgetDevice === true) args.push("--forget-device")
  return args
}

function systemd(action) {
  return ["systemctl", "--user", action, UNIT]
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
    bluetoothPowerOn: bluetoothPowerOn,
    backoffDelay: backoffDelay,
    UNIT: UNIT
  }
}
