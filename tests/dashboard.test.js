const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const test = require("node:test")
const Dashboard = require("../lib/Dashboard.js")

const timestamp = "2026-08-19T10:00:00Z"

function status(overrides = {}) {
  return {
    apiVersion: 1,
    state: "ready",
    reasonCode: null,
    adapter: "hci0",
    adapterAddress: null,
    deviceAddress: "AA:BB:CC:DD:EE:FF",
    deviceName: "iPhone",
    connected: true,
    servicesResolved: true,
    ancsAvailable: true,
    subscribed: true,
    lastErrorCode: null,
    lastTransitionAt: timestamp,
    lastNotificationAt: timestamp,
    pid: 1234,
    stale: false,
    ...overrides
  }
}

function service(overrides = {}) {
  return {
    daemonAvailable: true,
    apiCompatible: true,
    daemonVersion: "0.1.0",
    adapterAvailable: true,
    bluetoothEnabled: true,
    serviceActive: true,
    serviceState: "active",
    serviceDisabled: false,
    serviceStarting: false,
    uiState: "ready",
    commandError: "",
    status: status(),
    ...overrides
  }
}

test("renders every top-level dashboard state and fixed guidance", () => {
  const cases = [
    [null, "attention", "The shared service is not available yet."],
    [service({ daemonAvailable: false, apiCompatible: false, status: null, uiState: "attention" }), "attention", "Install ancs-bridge from a visible terminal before continuing."],
    [service({ apiCompatible: false, status: null, uiState: "attention" }), "attention", "Upgrade ancs-bridge to the supported machine API version."],
    [service({ status: status({ state: "unconfigured", deviceAddress: null, deviceName: null }), uiState: "setup-required" }), "setup-required", "No iPhone is configured. Start setup from the next setup workflow."],
    [service({ status: status({ state: "waiting-for-phone", connected: false }), uiState: "waiting" }), "waiting", "Waiting for the iPhone to reconnect."],
    [service({ status: status({ state: "waiting-for-authorization", connected: true, servicesResolved: true, ancsAvailable: false, subscribed: false }), uiState: "attention" }), "attention", "On the iPhone, enable notifications for this Bluetooth device."],
    [service(), "ready", "The bridge is connected and ready to forward notifications."],
    [service({ status: status({ state: "backoff", reasonCode: "subscribe-failed" }), uiState: "attention" }), "attention", "ANCS subscription is not ready yet. The bridge will retry."],
    [service({ status: status({ stale: true }), uiState: "attention" }), "attention", "The saved bridge status is stale. Check whether the user service is active."],
    [service({ serviceActive: false, serviceState: "inactive", uiState: "attention" }), "attention", "The ancs-bridge user service is inactive. Start it from the next recovery workflow."]
  ]

  for (const [input, expectedState, expectedGuidance] of cases) {
    const model = Dashboard.viewModel(input)
    assert.equal(model.state, expectedState)
    assert.equal(model.guidance, expectedGuidance)
    assert.ok(model.rows.length >= 11)
  }
})

test("keeps setup entry visible before the inactive service is enabled", () => {
  const model = Dashboard.compactModel(service({
    serviceActive: false,
    serviceState: "inactive",
    status: status({ state: "unconfigured", deviceAddress: null, deviceName: null }),
    uiState: "setup-required"
  }))

  assert.equal(model.status, "SETUP REQUIRED")
})

test("shows metadata and excludes notification payload content", () => {
  const model = Dashboard.viewModel(service({
    status: status({
      lastTransitionAt: "2026-08-19T10:02:00Z",
      lastNotificationAt: "2026-08-19T10:03:00Z",
      notificationTitle: "PAYLOAD_CANARY",
      notificationBody: "PAYLOAD_CANARY",
      appName: "PAYLOAD_CANARY",
      payload: "PAYLOAD_CANARY"
    })
  }))
  const serialized = JSON.stringify(model)

  assert.match(serialized, /ServicesResolved/)
  assert.match(serialized, /2026-08-19T10:03:00Z/)
  assert.doesNotMatch(serialized, /PAYLOAD_CANARY/)
  assert.doesNotMatch(serialized, /notificationTitle|notificationBody|appName|payload/)
  assert.match(model.controlNotice, /switch controls the ancs-bridge user service/)
})

test("maps stable error codes to fixed guidance and safe bar tooltips", () => {
  const serviceWithError = service({
    commandError: "status-command-failed",
    status: null,
    uiState: "attention"
  })
  const model = Dashboard.viewModel(serviceWithError)

  assert.equal(model.code, "status-command-failed")
  assert.equal(model.guidance, "The bridge status command failed. Check the user service.")
  assert.equal(Dashboard.barTooltip(serviceWithError), "iPhone notifications: The bridge status command failed. Check the user service.")
  assert.equal(Dashboard.statusTooltip(serviceWithError), "The bridge status command failed. Check the user service.")
  assert.equal(Dashboard.barTooltip(service({ status: status({ state: "waiting-for-authorization" }), uiState: "attention" })), "iPhone notifications: authorize notifications on iPhone")
  assert.equal(Dashboard.barTooltip(service({ status: status({ state: "ready" }) })), "iPhone notifications: ready")
})

test("renders a compact operational summary without notification payload fields", () => {
  const model = Dashboard.compactModel(service())

  assert.deepEqual(model, {
    icon: "󰄜",
    status: "READY",
    tooltip: "ready",
    phone: "iPhone",
    showConnectedDevice: true
  })
  assert.doesNotMatch(JSON.stringify(model), /notificationTitle|notificationBody|appName|payload/)
})

test("reports service control failures through fixed guidance", () => {
  const model = Dashboard.viewModel(service({ serviceControlError: "service-stop-failed" }))

  assert.equal(model.code, "service-stop-failed")
  assert.equal(model.guidance, "The ancs-bridge service could not be stopped.")
})

test("keeps a stopped service visible when daemon status is unavailable", () => {
  const model = Dashboard.compactModel(service({
    serviceActive: false,
    serviceState: "inactive",
    status: null,
    commandError: "status-command-failed",
    uiState: "attention"
  }))

  assert.equal(model.status, "STOPPED")
  assert.equal(Dashboard.viewModel(service({
    serviceActive: false,
    serviceState: "inactive",
    status: null,
    commandError: "status-command-failed",
    uiState: "attention"
  })).guidance, "The ancs-bridge user service is inactive. Start it from the next recovery workflow.")
})

test("uses the agreed Nerd Font phone glyphs for dashboard states", () => {
  const icons = [
    Dashboard.barIcon(service({ uiState: "ready" })),
    Dashboard.barIcon(service({ uiState: "waiting" })),
    Dashboard.barIcon(service({ uiState: "setup-required" })),
    Dashboard.barIcon(service({ uiState: "attention" }))
  ]

  assert.deepEqual(icons, ["󰄜", "󰥐", "󰥑", "󰽁"])
})

test("uses the crossed-out phone icon only after a user-disabled service", () => {
  const disabled = service({
    serviceActive: false,
    serviceState: "inactive",
    serviceDisabled: true,
    uiState: "attention"
  })
  const failed = service({
    serviceActive: false,
    serviceState: "inactive",
    serviceDisabled: false,
    commandError: "status-command-failed",
    uiState: "attention"
  })

  assert.equal(Dashboard.barIcon(disabled), "󰥐")
  assert.equal(Dashboard.barTooltip(disabled), "iPhone notifications: service disabled")
  assert.equal(Dashboard.barIcon(failed), "󰽁")

  assert.equal(Dashboard.barIcon(service({
    serviceActive: false,
    serviceState: "inactive",
    status: status({ state: "error", reasonCode: "daemon-not-running", stale: true }),
    uiState: "attention"
  })), "󰥐")
})

test("shows waiting while the service starts before fresh status arrives", () => {
  const starting = service({
    serviceActive: true,
    serviceChanging: true,
    serviceDesiredActive: true,
    serviceStarting: true,
    status: status({ stale: true }),
    uiState: "attention"
  })

  assert.equal(Dashboard.barIcon(starting), "󰥐")
  assert.equal(Dashboard.compactModel(starting).status, "WAITING")
  assert.equal(Dashboard.compactModel(starting).showConnectedDevice, false)
  assert.equal(Dashboard.barTooltip(starting), "iPhone notifications: starting service")
})

test("treats Bluetooth power-off as an attention state", () => {
  const bluetoothOff = service({
    bluetoothEnabled: false,
    status: status({ state: "waiting-for-adapter", connected: false }),
    uiState: "waiting"
  })

  assert.equal(Dashboard.barIcon(bluetoothOff), "󰽁")
  assert.equal(Dashboard.compactModel(bluetoothOff).status, "NEEDS ATTENTION")
  assert.equal(Dashboard.compactModel(bluetoothOff).showConnectedDevice, false)
  assert.equal(Dashboard.statusTooltip(bluetoothOff), "Bluetooth is powered off. Omarchy will keep trying to restore power.")
})

test("shows the connected device only for a ready service", () => {
  const notReady = Dashboard.compactModel(service({
    status: status({ state: "waiting-for-phone", connected: false }),
    uiState: "waiting"
  }))

  assert.equal(notReady.phone, "iPhone")
  assert.equal(notReady.showConnectedDevice, false)
})

test("bar and panel use shell service injection and panel routing", () => {
  const root = path.join(__dirname, "..")
  const barSource = fs.readFileSync(path.join(root, "BarWidget.qml"), "utf8")
  const panelSource = fs.readFileSync(path.join(root, "Panel.qml"), "utf8")

  for (const operation of ["serviceFor", "summon", "hide", "toggle", "isPluginOpen"])
    assert.match(barSource, new RegExp(operation))
  assert.match(barSource, /implicitWidth: button\.implicitWidth/)
  assert.match(barSource, /implicitHeight: button\.implicitHeight/)
  assert.match(barSource, /readonly property Item panelAnchor: button/)
  assert.doesNotMatch(barSource, /openPanelIndicatorWidth|openPanelIndicatorHeight/)
  assert.match(barSource, /tooltipText: ""/)
  assert.doesNotMatch(barSource, /activeColor:/)
  assert.doesNotMatch(barSource, /dimmed:/)
  assert.match(panelSource, /serviceFor\(moduleName\)/)
  assert.match(panelSource, /findPanelWidget\(root\.moduleName\)/)
  assert.match(panelSource, /readonly property var barIdentity: root\.resolvedBarWidget \|\| root/)
  assert.match(panelSource, /owner: root\.barIdentity/)
  assert.match(panelSource, /anchorItem: root\.resolvedAnchorItem \|\| root/)
  assert.match(panelSource, /focusTarget: keyCatcher/)
  assert.match(panelSource, /activeFocusItem/)
  assert.match(panelSource, /PanelSeparator/)
  assert.match(panelSource, /text: "iPhone Notifications"/)
  assert.match(panelSource, /ToggleSwitch/)
  assert.match(panelSource, /serviceToggleAvailable/)
  assert.match(panelSource, /toggleService\(\)/)
  assert.match(panelSource, /root\.compact\.phone/)
  assert.match(panelSource, /root\.compact\.showConnectedDevice/)
  assert.match(panelSource, /PanelSeparator \{\n        visible: root\.compact\.showConnectedDevice/)
  assert.match(panelSource, /root\.compact\.tooltip/)
  assert.match(panelSource, /HoverHandler/)
  assert.match(panelSource, /width: Math\.min\(parent\.width, heroStatus\.implicitWidth\)/)
  assert.match(panelSource, /Connected Device/)
  assert.match(panelSource, /horizontalAlignment: Text\.AlignRight/)
  assert.doesNotMatch(panelSource, /CONNECTION|NOTIFICATIONS|LAST NOTIFICATION/)
  assert.doesNotMatch(panelSource, /Color\.outline/)
  assert.match(panelSource, /onCloseRequested: root\.setupVisible \? root\.cancelSetup\(\) : root\.close\(\)/)
  assert.match(panelSource, /setupVisible/)
  assert.match(panelSource, /Start setup/)
  assert.match(panelSource, /Quickshell\.execDetached\(Commands\.INSTALL_TERMINAL_ARGV\)/)
  assert.match(panelSource, /Confirm/)
  assert.match(panelSource, /Confirm pairing/)
  assert.match(panelSource, /Reject/)
  assert.match(panelSource, /setupPasskey/)
  assert.match(panelSource, /Settings → Bluetooth/)
  assert.match(panelSource, /&quot;omarchy&quot;/)
  assert.match(panelSource, /root\.bridgeService\.setupMessage/)
  assert.match(panelSource, /pairingReset/)
  assert.doesNotMatch(panelSource, /checksReady/)
  assert.match(panelSource, /allowNotifications/)
  assert.match(panelSource, /root\.setupStep === "allowNotifications"\) \{\n      if \(root\.setupActionIndex === 0\) setup\.continueSetup\(\)/)
  assert.match(panelSource, /tap <b>Allow<\/b>/)
  assert.doesNotMatch(panelSource, /dependencyReady/)
  assert.doesNotMatch(panelSource, /systemReady/)
  assert.doesNotMatch(panelSource, /setupStep === "welcome"/)
  assert.doesNotMatch(panelSource, /root\.setupStep === "finishing"/)
})
