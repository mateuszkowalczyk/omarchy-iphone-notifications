const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const test = require("node:test")
const Commands = require("../lib/Commands.js")
const IntegrationRemoval = require("../lib/IntegrationRemoval.js")

const root = path.join(__dirname, "..")

function status(overrides = {}) {
  return {
    state: "ready",
    deviceAddress: "AA:BB:CC:DD:EE:FF",
    stale: false,
    ...overrides
  }
}

function service(overrides = {}) {
  return {
    daemonAvailable: true,
    apiCompatible: true,
    status: status(),
    ...overrides
  }
}

test("offers removal only for fresh configured compatible status", () => {
  assert.equal(IntegrationRemoval.eligible(service()), true)
  assert.equal(IntegrationRemoval.eligible(service({ status: status({ state: "waiting-for-phone" }) })), true)
  assert.equal(IntegrationRemoval.eligible(service({ status: status({ state: "error" }) })), true)

  const ineligible = [
    null,
    service({ daemonAvailable: false }),
    service({ apiCompatible: false }),
    service({ status: null }),
    service({ status: status({ stale: true }) }),
    service({ status: status({ state: "unconfigured", deviceAddress: null }) }),
    service({ status: status({ deviceAddress: null }) })
  ]
  for (const input of ineligible) assert.equal(IntegrationRemoval.eligible(input), false)
})

test("verifies removal only after daemon and service cleanup", () => {
  const unconfigured = status({ state: "unconfigured", deviceAddress: null })

  assert.equal(IntegrationRemoval.verificationResult(unconfigured, "inactive", "disabled", ""), "success")
  assert.equal(IntegrationRemoval.verificationResult(unconfigured, "active", "disabled", ""), "pending")
  assert.equal(IntegrationRemoval.verificationResult(unconfigured, "inactive", "enabled", ""), "pending")
  assert.equal(IntegrationRemoval.verificationResult(status(), "inactive", "disabled", ""), "pending")
  assert.equal(IntegrationRemoval.verificationResult(null, "inactive", "disabled", "invalid-status-output"), "invalid")
  assert.equal(IntegrationRemoval.verificationResult(null, "inactive", "disabled", "status-command-failed"), "invalid")
  assert.equal(IntegrationRemoval.verificationResult(unconfigured, "unknown", "disabled", ""), "invalid")
  assert.equal(IntegrationRemoval.verificationResult(unconfigured, "inactive", "unknown", ""), "invalid")
})

test("uses fixed removal commands and privacy-safe copy", () => {
  assert.deepEqual(Commands.daemon("teardown"), ["ancs-bridge", "teardown"])
  assert.deepEqual(Commands.daemon("teardown", { forgetDevice: true }), ["ancs-bridge", "teardown", "--forget-device"])
  assert.deepEqual(Commands.REMOVE_TERMINAL_ARGV,
    ["omarchy", "launch", "terminal"])
  assert.equal(Commands.REMOVE_INSTRUCTIONS, "sudo pacman -R ancs-bridge")

  const copy = [
    IntegrationRemoval.stepMessage("confirm"),
    IntegrationRemoval.stepMessage("cleaning"),
    IntegrationRemoval.stepMessage("error", "teardown-failed"),
    IntegrationRemoval.stepMessage("error", "removal-verification-failed"),
    IntegrationRemoval.stepMessage("complete", "", false),
    IntegrationRemoval.stepMessage("complete", "", true)
  ].join(" ")
  assert.match(copy, /unpair your iPhone and remove notification forwarding/)
  assert.match(copy, /pairing were removed/)
  assert.match(copy, /forget “omarchy” in iPhone Settings → Bluetooth/)
  assert.match(copy, /ancs-bridge remains installed/)
  assert.match(copy, /Run the command below to remove ancs-bridge/)
  assert.match(copy, /Package removal is not verified here/)
  assert.match(copy, /plugin remains installed/)
  assert.doesNotMatch(copy, /notification title|notification body|app name|payload|stderr|JSON/i)
})

test("package completion is concise without claiming the manual transaction succeeded", () => {
  const firstSentence = "Linux-side pairing and integration settings were removed."
  const guidance = " Run the command below to remove ancs-bridge. Package removal is not verified here."
    + " Forget “omarchy” in iPhone Settings → Bluetooth. The Omarchy plugin remains installed; remove it separately."
  const normal = IntegrationRemoval.stepMessage("complete", "", true)
  const failedTerminal = IntegrationRemoval.stepMessage("complete", "terminal-launch-failed", true)

  assert.equal(IntegrationRemoval.stepTitle("complete"), "Integration removed")
  assert.equal(normal, firstSentence + guidance)
  assert.equal(failedTerminal, firstSentence + " The terminal could not be opened." + guidance)
  for (const copy of [normal, failedTerminal]) {
    assert.doesNotMatch(copy, /review|open one|open a terminal|in a terminal|before confirming/i)
    assert.doesNotMatch(copy, /package (?:was|has been) removed|ancs-bridge (?:was|has been) removed/i)
  }
  const deviceOnly = "The integration and Linux-side iPhone pairing were removed. ancs-bridge remains installed."
    + " Also forget “omarchy” in iPhone Settings → Bluetooth. The Omarchy plugin remains installed."
  assert.equal(IntegrationRemoval.stepMessage("complete", "", false), deviceOnly)
  assert.equal(IntegrationRemoval.stepMessage("complete", "terminal-launch-failed", false), deviceOnly)
  assert.equal(Commands.REMOVE_INSTRUCTIONS, "sudo pacman -R ancs-bridge")
  assert.deepEqual(Commands.REMOVE_TERMINAL_ARGV, ["omarchy", "launch", "terminal"])
})

test("keeps removal confirmation, teardown, retry, and verification service-owned", () => {
  const source = fs.readFileSync(path.join(root, "Service.qml"), "utf8")

  assert.match(source, /removalAvailable: IntegrationRemoval\.eligible\(root\)[\s\S]+!root\.setupActive && !root\.serviceChanging && !root\.pairingResetActive && !root\.removalActive/)
  assert.match(source, /serviceToggleAvailable:[\s\S]+!root\.removalActive/)
  assert.match(source, /function beginRemoval\(\)[\s\S]+root\.removalStep = "confirm"[\s\S]+return true/)
  const beginRemoval = source.slice(source.indexOf("function beginRemoval"), source.indexOf("function confirmRemoval"))
  assert.doesNotMatch(beginRemoval, /removalProcess\.running = true/)
  assert.match(source, /function confirmRemoval\(removePackage\)[\s\S]+root\.removalRemovePackage = removePackage === true[\s\S]+root\.requestActionRefresh\(\)/)
  assert.match(source, /function retryRemoval\(\)[\s\S]+root\.requestActionRefresh\(\)/)
  assert.match(source, /function launchRemovalTeardown\(\)[\s\S]+removalProcess\.running = true/)
  assert.match(source, /command: Commands\.daemon\("teardown", \{ forgetDevice: true \}\)/)
  assert.match(source, /IntegrationRemoval\.verificationResult\([\s\S]+root\.status, root\.serviceState, root\.serviceEnabledState, root\.commandError/)
  assert.match(source, /result === "success"[\s\S]+root\.removalStep = "complete"/)
  assert.match(source, /result === "success"[\s\S]+if \(root\.removalRemovePackage\) \{[\s\S]+Quickshell\.execDetached\(Commands\.REMOVE_TERMINAL_ARGV\)/)
  assert.match(source, /result === "invalid" \|\| root\.removalCheckAttempts >= root\.removalMaxChecks/)
  assert.match(source, /root\.removalErrorCode = "teardown-failed"/)
  assert.match(source, /root\.removalErrorCode = "removal-verification-failed"/)
  assert.match(source, /if \(!root\.actionCheckQueued && root\.removalActive && root\.removalStep === "verifying"\)/)
  assert.doesNotMatch(source, /sudo|pkexec|bluetoothctl|org\.bluez\.Device1\.Connect/)
})

test("renders removal as a subdued accessible icon and persists every flow state", () => {
  const source = fs.readFileSync(path.join(root, "Panel.qml"), "utf8")

  assert.match(source, /id: deviceValue[\s\S]+anchors\.right: removalButton\.visible \? removalButton\.left : parent\.right[\s\S]+id: removalButton/)
  assert.match(source, /id: removalButton[\s\S]+text: "󰆴"[\s\S]+foreground: root\.secondaryForeground/)
  assert.match(source, /Accessible\.name: "Remove integration"/)
  assert.match(source, /HoverHandler \{ id: removalHover \}/)
  assert.doesNotMatch(source, /removalButton\.containsMouse/)
  assert.match(source, /PanelToolTip \{[\s\S]+text: "Remove integration"/)
  assert.doesNotMatch(source, /Button \{\n\s+text: "Remove integration"/)
  assert.match(source, /if \(root\.bridgeService && root\.bridgeService\.removalActive\) root\.removalMode = true/)
  assert.match(source, /root\.removalStep === "confirm"[\s\S]+removal\.confirmRemoval\(false\)[\s\S]+removal\.confirmRemoval\(true\)/)
  assert.match(source, /text: "Remove device"[\s\S]+text: "Remove device & service"[\s\S]+text: "Cancel"/)
  assert.match(source, /root\.removalStep === "error"[\s\S]+text: "Retry"[\s\S]+text: "Back"/)
  assert.match(source, /root\.removalStep === "complete"[\s\S]+text: "Done"/)
  assert.match(source, /removalConfirmationWidth: Math\.ceil\([\s\S]+removalActions\.implicitWidth \+ panel\.padding \* 2/)
  assert.match(source, /root\.removalVisible && root\.removalStep === "confirm"[\s\S]+root\.removalConfirmationWidth/)
  assert.match(source, /Row \{\n        id: removalActions/)
  assert.match(source, /root\.bridgeService\.removalBusy[\s\S]+root\.close\(\)/)
  assert.doesNotMatch(source, /Quickshell\.execDetached\(Commands\.REMOVE_TERMINAL_ARGV\)/)
  assert.match(source, /onCloseRequested: root\.removalVisible \? root\.closeRemoval\(\)/)
  assert.match(source, /onTabRequested:[\s\S]+root\.removalVisible[\s\S]+root\.moveRemovalAction\(direction\)/)
  assert.match(source, /activeFocusItem/)
})

test("does not retain notification content in removal implementation", () => {
  const files = ["lib/IntegrationRemoval.js", "Service.qml", "Panel.qml"]
  const source = files.map((file) => fs.readFileSync(path.join(root, file), "utf8")).join("\n")

  assert.doesNotMatch(source, /PAYLOAD_CANARY/)
  assert.doesNotMatch(source, /notificationTitle|notificationBody|appName|payload/)
  const serviceSource = fs.readFileSync(path.join(root, "Service.qml"), "utf8")
  const process = serviceSource.match(/  Process \{\n    id: removalProcess[\s\S]*?\n  \}/)[0]
  assert.doesNotMatch(process, /StdioCollector|SplitParser|stdout:|stderr:/)
})

test("progress distinguishes package retention, overdue exclusion and partial failure", () => {
  for (const mode of [false, true]) {
    const progress = IntegrationRemoval.stepMessage("cleaning", "", mode)
    assert.match(progress, /pairing and integration settings/)
    assert.match(progress, /stopping notification forwarding/)
    assert.match(progress, /ancs-bridge stays installed/)
    assert.equal(progress.includes("remove the package separately"), mode)
    const overdue = IntegrationRemoval.stepMessage("cleaning", "teardown-overdue", mode)
    assert.match(overdue, /do not start another cleanup/)
    assert.match(overdue, /settings may already have changed/)
    assert.equal(IntegrationRemoval.stepTitle("cleaning", "teardown-overdue"), "Cleanup taking longer")
  }
  const failure = IntegrationRemoval.stepMessage("error", "teardown-failed")
  assert.match(failure, /Some pairing or integration settings may already have changed/)
  assert.doesNotMatch(failure, /Nothing|undo|rolled back|were removed/)
  assert.match(IntegrationRemoval.stepMessage("error", "teardown-start-failed"), /could not start/)
})
