var CODE_GUIDANCE = {
  "daemon-missing": "Install ancs-bridge from a visible terminal before continuing.",
  "unsupported-api-version": "Use the setup panel to install ancs-bridge 0.2.0 (machine API 1).",
  "invalid-version-output": "ancs-bridge returned an invalid version response.",
  "status-command-failed": "The bridge status command failed. Check the user service.",
  "invalid-status-output": "The bridge returned invalid status data. No action was taken.",
  "bluez-unavailable": "BlueZ is unavailable. Check Bluetooth and try again.",
  "adapter-powered-off": "Bluetooth is powered off. Turn it on in Omarchy to reconnect your iPhone.",
  "configured-device-not-bonded": "The saved iPhone pairing is missing. Use Set up again to remove the old setup and pair again.",
  "subscribe-failed": "ANCS subscription is not ready yet. The bridge will retry.",
  "status-publish-failed": "The bridge could not publish its latest status.",
  "bluez-registrations-lost": "The Bluetooth session was lost. The bridge will rebuild it.",
  "desktop-delivery-recovered": "Desktop notification delivery recovered.",
  "service-check-failed": "The start or stop request was not sent because the service state could not be checked. Try again after refreshing.",
  "service-start-failed": "The ancs-bridge service could not be started.",
  "service-stop-failed": "The ancs-bridge service could not be stopped."
}

var RUNTIME_GUIDANCE = {
  "waiting-for-bluez": "Waiting for BlueZ to become available.",
  "waiting-for-adapter": "Waiting for the Bluetooth adapter.",
  "advertising": "The bridge is advertising and waiting for the iPhone.\nIf it stays this way for a while, restart Bluetooth on your iPhone.",
  "waiting-for-phone": "The bridge is advertising and waiting for the iPhone.\nIf it stays this way for a while, restart Bluetooth on your iPhone.",
  "waiting-for-services": "The iPhone is connected; waiting for its services.",
  "waiting-for-authorization": "On the iPhone, enable notifications for this Bluetooth device.",
  "subscribing": "ANCS is available; subscribing to notification updates.",
  "backoff": "The bridge is recovering and will retry automatically."
}

var BAR_ICONS = {
  "ready": "󰄜",          // md-cellphone
  "setup-required": "󰥑", // md-cellphone-cog
  "disabled": "󰥐",       // md-cellphone-off
  "attention": "󰽁"       // md-cellphone-information
}

var UNKNOWN_SERVICE_GUIDANCE = "The notification service status is unknown. Refresh to check again."

function stringOr(value, fallback) {
  return typeof value === "string" && value.length > 0 ? value : fallback
}

function stateOf(service) {
  return service ? stringOr(service.uiState, "attention") : "attention"
}

function barIcon(service) {
  if (serviceStateUnknown(service)) return BAR_ICONS.attention
  if (bluetoothIsOff(service)) return BAR_ICONS.attention
  if (serviceIsStarting(service)) return BAR_ICONS.disabled
  if (serviceIsDisabled(service)) return BAR_ICONS.disabled
  if (stateOf(service) === "waiting") return BAR_ICONS.disabled
  return BAR_ICONS[stateOf(service)] || BAR_ICONS.attention
}

function serviceIsStarting(service) {
  return !!(service && (service.serviceStarting || (service.serviceChanging && service.serviceDesiredActive)))
}

function serviceStateUnknown(service) {
  return !!service && service.serviceState === "unknown"
}

function serviceIsDisabled(service) {
  if (!service || service.serviceState !== "inactive") return false
  if (service.serviceDisabled) return true
  var status = statusOf(service)
  return !!(status && status.stale === true && status.reasonCode === "daemon-not-running")
}

function bluetoothIsOff(service) {
  return !!(service && service.adapterAvailable && service.bluetoothEnabled === false)
}

function compactStatus(service) {
  var state = stateOf(service)
  var status = statusOf(service)
  if (!service) return "UNAVAILABLE"
  if (!service.daemonAvailable) return "INSTALL REQUIRED"
  if (!service.apiCompatible) return "UPGRADE REQUIRED"
  if (serviceStateUnknown(service)) return "SERVICE UNKNOWN"
  if (service.serviceControlError) return "NEEDS ATTENTION"
  if (bluetoothIsOff(service)) return "NEEDS ATTENTION"
  if (serviceIsStarting(service)) return "WAITING"
  if (state === "setup-required") return "SETUP REQUIRED"
  if (service.serviceState === "inactive") return "STOPPED"
  if (!status) return "CHECKING"
  if (status.stale) return "STALE"
  if (status.state === "waiting-for-authorization") return "AUTHORIZE ON IPHONE"
  if (state === "ready") return "READY"
  if (state === "waiting") return "WAITING"
  return "NEEDS ATTENTION"
}

function compactModel(service) {
  var status = statusOf(service)
  var compactState = compactStatus(service)
  return {
    icon: barIcon(service),
    status: compactState,
    tooltip: statusTooltip(service),
    phone: status && status.deviceName ? status.deviceName : "Not configured",
    showConnectedDevice: compactState === "READY" && !!(status && status.deviceName)
  }
}

function statusOf(service) {
  return service && service.status ? service.status : null
}

function codeOf(service, status) {
  if (service && service.serviceControlError) return String(service.serviceControlError)
  if (service && service.commandError) return String(service.commandError)
  if (status && status.reasonCode) return String(status.reasonCode)
  if (status && status.lastErrorCode) return String(status.lastErrorCode)
  return ""
}

function codeGuidance(code) {
  if (!code) return ""
  return CODE_GUIDANCE[code] || "The bridge reported a recoverable issue. Review the daemon status before taking action."
}

function guidanceFor(service, state, status, code) {
  if (!service) return "The shared service is not available yet."
  if (!service.daemonAvailable) return CODE_GUIDANCE["daemon-missing"]
  if (!service.apiCompatible) return CODE_GUIDANCE["unsupported-api-version"]
  if (serviceStateUnknown(service))
    return service.serviceControlError === "service-check-failed" ? codeGuidance(code) : UNKNOWN_SERVICE_GUIDANCE
  if (service.serviceControlError) return codeGuidance(code)
  if (bluetoothIsOff(service)) return CODE_GUIDANCE["adapter-powered-off"]
  if (service.serviceState === "inactive") return "The ancs-bridge user service is inactive. Start it from the next recovery workflow."
  if (!status) return codeGuidance(code) || "The bridge status is not available yet."
  if (status.stale) return "The saved bridge status is stale. Check whether the user service is active."
  if (state === "setup-required") return "No iPhone is configured. Start setup from the next setup workflow."
  if (state === "ready") return "The bridge is connected and ready to forward notifications."
  if (status.state === "waiting-for-authorization") return RUNTIME_GUIDANCE[status.state]
  if (state === "waiting") return RUNTIME_GUIDANCE[status.state] || "The bridge is waiting for a usable Bluetooth session."
  return codeGuidance(code) || "The bridge needs attention. Review the daemon status before taking action."
}

function titleFor(service, state, status) {
  if (!service || !service.daemonAvailable) return "Install ancs-bridge"
  if (!service.apiCompatible) return "Upgrade ancs-bridge"
  if (serviceStateUnknown(service)) return "Notification service status unknown"
  if (!status) return "Checking iPhone notifications"
  if (state === "setup-required") return "Set up iPhone notifications"
  if (state === "ready") return "iPhone notifications ready"
  if (state === "waiting") return "Waiting for iPhone"
  return "iPhone notifications need attention"
}

function statusTooltip(service) {
  var state = stateOf(service)
  var status = statusOf(service)
  if (!service) return "shared service unavailable"
  if (!service.daemonAvailable) return "install ancs-bridge"
  if (!service.apiCompatible) return "upgrade ancs-bridge"
  if (serviceStateUnknown(service))
    return service.serviceControlError === "service-check-failed" ? codeGuidance(service.serviceControlError) : UNKNOWN_SERVICE_GUIDANCE
  if (service.serviceControlError) return stringOr(codeGuidance(codeOf(service, status)), "attention required")
  if (bluetoothIsOff(service)) return CODE_GUIDANCE["adapter-powered-off"]
  if (serviceIsStarting(service)) return "starting service"
  if (serviceIsDisabled(service)) return "service disabled"
  if (!status) return stringOr(codeGuidance(codeOf(service, status)), "checking daemon status")
  if (status.stale) return "stale daemon status"
  if (state === "setup-required") return "setup required"
  if (status.state === "waiting-for-authorization") return "authorize notifications on iPhone"
  if (state === "ready") return "ready"
  if (state === "waiting") return stringOr(RUNTIME_GUIDANCE[status.state], "waiting")
  return stringOr(codeGuidance(codeOf(service, status)), "attention required")
}

function barTooltip(service) {
  return "iPhone notifications: " + statusTooltip(service)
}

function yesNoUnknown(value) {
  return value === true ? "Yes" : value === false ? "No" : "Unknown"
}

function serviceStateLabel(value) {
  if (value === "active") return "Active"
  if (value === "inactive") return "Inactive"
  return "Unknown"
}

function row(label, value, tone) {
  return { label: label, value: String(value), tone: tone || "neutral" }
}

function viewModel(service) {
  var state = stateOf(service)
  var status = statusOf(service)
  var code = codeOf(service, status)
  var adapterName = service && service.adapterName
    ? service.adapterName : (status && status.adapter ? status.adapter : "Not detected")
  var adapterPower = !service || !service.adapterAvailable
    ? "Not detected"
    : service.bluetoothEnabled ? "On" : "Off"
  var phoneName = status && status.deviceName ? status.deviceName : "Not configured"
  var phoneAddress = status && status.deviceAddress ? status.deviceAddress : "Not configured"
  var connection = status ? (status.connected ? "Connected" : "Disconnected") : "Unknown"
  var authorization = status && status.state === "waiting-for-authorization"
    ? "Required"
    : status && status.ancsAvailable ? "Available" : (status ? "Unavailable" : "Unknown")
  var rows = [
    row("Adapter", adapterName, service && service.adapterAvailable ? "good" : "bad"),
    row("Bluetooth power", adapterPower, adapterPower === "On" ? "good" : "warn"),
    row("Phone", phoneName, phoneName === "Not configured" ? "muted" : "neutral"),
    row("Phone address", phoneAddress, phoneAddress === "Not configured" ? "muted" : "neutral"),
    row("Connection", connection, connection === "Connected" ? "good" : "warn"),
    row("User service", serviceStateLabel(service && service.serviceState), service && service.serviceActive ? "good" : "warn"),
    row("ServicesResolved", yesNoUnknown(status && status.servicesResolved), status && status.servicesResolved ? "good" : "warn"),
    row("ANCS authorization", authorization, authorization === "Available" ? "good" : "warn"),
    row("Subscriptions", status && status.subscribed ? "Ready" : (status ? "Not ready" : "Unknown"), status && status.subscribed ? "good" : "warn"),
    row("Last state transition", status && status.lastTransitionAt ? status.lastTransitionAt : "Never recorded", "neutral"),
    row("Last notification", status && status.lastNotificationAt ? status.lastNotificationAt : "Never recorded", "neutral")
  ]
  if (code) rows.push(row("Stable daemon code", code, "warn"))
  return {
    state: state,
    title: titleFor(service, state, status),
    guidance: guidanceFor(service, state, status, code),
    code: code,
    rows: rows,
    controlNotice: "The switch controls the ancs-bridge user service. Setup and recovery controls will be added separately.",
    daemonVersion: service && service.daemonVersion ? service.daemonVersion : "Unknown"
  }
}

if (typeof module !== "undefined") {
  module.exports = {
    viewModel: viewModel,
    barIcon: barIcon,
    compactModel: compactModel,
    barTooltip: barTooltip,
    statusTooltip: statusTooltip,
    guidanceFor: guidanceFor,
    CODE_GUIDANCE: CODE_GUIDANCE,
    RUNTIME_GUIDANCE: RUNTIME_GUIDANCE
  }
}
