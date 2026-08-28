var API_VERSION = 1

var RUNTIME_STATES = [
  "unconfigured",
  "waiting-for-bluez",
  "waiting-for-adapter",
  "advertising",
  "waiting-for-phone",
  "waiting-for-services",
  "waiting-for-authorization",
  "subscribing",
  "ready",
  "backoff",
  "error"
]

var WAITING_STATES = [
  "waiting-for-bluez",
  "waiting-for-adapter",
  "advertising",
  "waiting-for-phone",
  "waiting-for-services",
  "subscribing",
  "backoff"
]

var DOCTOR_CHECKS = [
  "bluez-version",
  "adapter-power",
  "adapter-roles",
  "le-advertising",
  "existing-pairing",
  "wireplumber",
  "ancs-readiness"
]

var DOCTOR_STATUSES = ["pass", "warn", "fail"]
var SETUP_STATES = [
  "checking-environment",
  "waiting-for-iphone",
  "verifying-ancs",
  "applying-configuration"
]
var SETUP_EVENTS = ["state", "confirmation-request", "complete", "error"]
var CONFIRMATION_KINDS = ["pairing", "existing-bond"]

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function fail(message) {
  throw new Error(message)
}

function requireObject(value, label) {
  if (!isObject(value)) fail(label + " must be an object")
  return value
}

function requireExactVersion(value, field) {
  if (!Number.isInteger(value) || value !== API_VERSION)
    fail("unsupported " + field + " API version")
}

function requireString(value, field, allowEmpty) {
  if (typeof value !== "string" || (!allowEmpty && value.length === 0))
    fail(field + " must be a non-empty string")
  return value
}

function requireBoolean(value, field) {
  if (typeof value !== "boolean") fail(field + " must be boolean")
  return value
}

function optionalString(value, field) {
  if (value !== null && typeof value !== "string") fail(field + " must be string or null")
  if (typeof value === "string" && value.length === 0) fail(field + " cannot be empty")
  return value
}

function validateCode(value, field) {
  if (value === null) return null
  optionalString(value, field)
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) fail(field + " has invalid code shape")
  return value
}

function validateAddress(value, field) {
  if (value === null) return null
  requireString(value, field, false)
  if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(value)) fail(field + " is not a Bluetooth address")
  return value.toUpperCase()
}

function validateTimestamp(value, field) {
  if (value === null) return null
  requireString(value, field, false)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value))
    fail(field + " is not RFC 3339")
  if (!Number.isFinite(Date.parse(value))) fail(field + " is not a valid timestamp")
  return value
}

function parseJsonObject(text, label) {
  if (typeof text !== "string" || text.trim() === "") fail(label + " is empty")
  var value
  try { value = JSON.parse(text) } catch (error) { fail(label + " is not valid JSON") }
  return requireObject(value, label)
}

function parseVersion(text) {
  var value = parseJsonObject(text, "version output")
  requireExactVersion(value.apiVersion, "machine")
  requireString(value.version, "version", false)
  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(value.version)) fail("version is not semantic")
  return { apiVersion: API_VERSION, version: value.version }
}

function parseStatus(text, allowMissingStale) {
  var value = parseJsonObject(text, "status output")
  requireExactVersion(value.apiVersion, "runtime status")
  requireString(value.state, "state", false)
  if (RUNTIME_STATES.indexOf(value.state) === -1) fail("unknown runtime state")
  validateCode(value.reasonCode, "reasonCode")
  validateAddress(value.adapterAddress, "adapterAddress")
  validateAddress(value.deviceAddress, "deviceAddress")
  optionalString(value.adapter, "adapter")
  optionalString(value.deviceName, "deviceName")
  ;["connected", "servicesResolved", "ancsAvailable", "subscribed"].forEach(function(field) {
    requireBoolean(value[field], field)
  })
  validateCode(value.lastErrorCode, "lastErrorCode")
  validateTimestamp(value.lastTransitionAt, "lastTransitionAt")
  validateTimestamp(value.lastNotificationAt, "lastNotificationAt")
  if (value.pid !== null && (!Number.isInteger(value.pid) || value.pid < 1)) fail("pid must be positive or null")
  if (value.stale === undefined) {
    if (!allowMissingStale) fail("stale is required")
  } else {
    requireBoolean(value.stale, "stale")
  }
  if (value.state === "unconfigured") {
    if (value.deviceAddress !== null || value.deviceName !== null) fail("unconfigured status has a device")
  }
  return {
    apiVersion: API_VERSION,
    state: value.state,
    reasonCode: value.reasonCode,
    adapter: value.adapter,
    adapterAddress: validateAddress(value.adapterAddress, "adapterAddress"),
    deviceAddress: validateAddress(value.deviceAddress, "deviceAddress"),
    deviceName: value.deviceName,
    connected: value.connected,
    servicesResolved: value.servicesResolved,
    ancsAvailable: value.ancsAvailable,
    subscribed: value.subscribed,
    lastErrorCode: value.lastErrorCode,
    lastTransitionAt: value.lastTransitionAt,
    lastNotificationAt: value.lastNotificationAt,
    pid: value.pid,
    stale: value.stale === undefined ? false : value.stale
  }
}

function parseDoctor(text) {
  var value = parseJsonObject(text, "doctor output")
  requireExactVersion(value.apiVersion, "doctor")
  requireBoolean(value.ok, "ok")
  if (!Array.isArray(value.checks) || value.checks.length !== DOCTOR_CHECKS.length)
    fail("doctor checks are incomplete")
  var seen = {}
  value.checks.forEach(function(check) {
    requireObject(check, "doctor check")
    requireString(check.id, "doctor check id", false)
    if (DOCTOR_CHECKS.indexOf(check.id) === -1 || seen[check.id]) fail("unknown or duplicate doctor check")
    seen[check.id] = true
    if (DOCTOR_STATUSES.indexOf(check.status) === -1) fail("unknown doctor check status")
    validateCode(check.code, "doctor check code")
  })
  DOCTOR_CHECKS.forEach(function(id) { if (!seen[id]) fail("missing doctor check " + id) })
  return { apiVersion: API_VERSION, ok: value.ok, checks: value.checks }
}

function parseSetupEvent(text) {
  var value = parseJsonObject(text, "setup event")
  requireExactVersion(value.v, "setup")
  requireString(value.event, "event", false)
  if (SETUP_EVENTS.indexOf(value.event) === -1) fail("unknown setup event")
  if (value.event === "state") {
    if (SETUP_STATES.indexOf(value.state) === -1) fail("unknown setup state")
    return { v: API_VERSION, event: value.event, state: value.state }
  }
  if (value.event === "confirmation-request") {
    if (CONFIRMATION_KINDS.indexOf(value.kind) === -1) fail("unknown confirmation kind")
    var requestId = null
    if (value.requestId !== undefined) {
      requireString(value.requestId, "requestId", false)
      if (value.requestId.length > 256) fail("requestId is too long")
      requestId = value.requestId
    }
    requireString(value.deviceName, "deviceName", false)
    var address = validateAddress(value.address, "address")
    if (value.passkey !== null && !/^\d{6}$/.test(String(value.passkey))) fail("passkey must be six digits or null")
    return { v: API_VERSION, event: value.event, kind: value.kind, requestId: requestId, deviceName: value.deviceName, address: address, passkey: value.passkey }
  }
  if (value.event === "complete") return { v: API_VERSION, event: value.event, address: validateAddress(value.address, "address") }
  return { v: API_VERSION, event: value.event, code: validateCode(value.code, "code"), recoverable: requireBoolean(value.recoverable, "recoverable") }
}

function parseSetupLines(text) {
  if (typeof text !== "string") fail("setup output must be text")
  var lines = text.split(/\r?\n/).filter(function(line) { return line.trim() !== "" })
  return lines.map(parseSetupEvent)
}

function uiStateFor(status, daemonAvailable, apiCompatible, serviceActive, commandError) {
  if (!daemonAvailable) return "attention"
  if (!apiCompatible || commandError) return "attention"
  if (!status) return "attention"
  if (status.state === "unconfigured") return "setup-required"
  if (status.stale || !serviceActive) return "attention"
  if (status.state === "ready") return "ready"
  if (WAITING_STATES.indexOf(status.state) !== -1) return "waiting"
  return "attention"
}

function uiLabel(state, status, daemonAvailable, apiCompatible) {
  if (!daemonAvailable) return "Install ancs-bridge"
  if (!apiCompatible) return "Upgrade ancs-bridge"
  if (!status) return "Checking ancs-bridge"
  if (state === "setup-required") return "Set up iPhone notifications"
  if (state === "ready") return "iPhone notifications ready"
  if (state === "waiting") return "Waiting for iPhone connection"
  return "iPhone notifications need attention"
}

function statusForFixture(value) { return parseStatus(JSON.stringify(value), false) }

if (typeof module !== "undefined") {
  module.exports = {
    API_VERSION: API_VERSION,
    RUNTIME_STATES: RUNTIME_STATES,
    parseVersion: parseVersion,
    parseStatus: parseStatus,
    parseDoctor: parseDoctor,
    parseSetupEvent: parseSetupEvent,
    parseSetupLines: parseSetupLines,
    uiStateFor: uiStateFor,
    uiLabel: uiLabel,
    statusForFixture: statusForFixture,
    validateAddress: validateAddress
  }
}
