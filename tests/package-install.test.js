const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const test = require("node:test")
const Commands = require("../lib/Commands.js")
const Contract = require("../lib/Contract.js")
const Setup = require("../lib/Setup.js")

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")
const service = read("Service.qml")

// Execute the actual QML controller methods with inert processes/timers. No
// daemon, systemd, Bluetooth, clipboard or package-manager process is launched.
function controller(overrides = {}) {
  const context = { Contract, Commands, root: {
    setupActive: true, daemonAvailable: false, setupStep: "install",
    setupBusy: false, resetSetupHandoffCheck() {}, ...overrides
  } }
  for (const name of ["setupVersionProcess", "setupDoctorProcess", "setupProcess",
    "setupStopProcess", "setupEnableProcess"])
    context[name] = { running: false }
  context.setupInstallTimer = {
    running: false,
    restart() { this.running = true },
    stop() { this.running = false }
  }
  vm.createContext(context)
  for (const name of ["startSetupChecks", "waitForInstallation", "checkSetupDependency",
    "handleSetupDependency", "handleDoctor", "retrySetup", "cancelSetup", "resetCanceledSetup",
    "finishCanceledSetupIfReady"]) {
    const start = service.indexOf(`  function ${name}(`)
    assert.notEqual(start, -1)
    const end = service.indexOf("\n  }", start) + 4
    vm.runInContext(service.slice(start, end), context)
    context.root[name] = context[name]
  }
  return context
}

test("public recipe is pinned separately from daemon source with no duplicate recipe", () => {
  assert.equal(fs.existsSync(path.join(__dirname, "../packaging/ancs-bridge/PKGBUILD")), false)
  const guide = read("docs/daemon-package.md")
  assert.match(guide, /c4544e07060245f939f0a2fc0dbe18de10be2ba4/)
  assert.match(guide, /0\.1\.0-2/)
  assert.match(guide, new RegExp(Commands.INSTALL_RECIPE_COMMIT))
  assert.match(Commands.INSTALL_RECIPE_COMMIT, /^[a-f0-9]{40}$/)
  assert.notEqual(Commands.INSTALL_RECIPE_COMMIT, "c4544e07060245f939f0a2fc0dbe18de10be2ba4")
  assert.ok(Commands.INSTALL_INSTRUCTIONS.includes("git checkout --detach " + Commands.INSTALL_RECIPE_COMMIT + " &&"))
  assert.doesNotMatch(Commands.INSTALL_INSTRUCTIONS, /omarchy-iphone-notifications\.git|refs\/heads|refs\/tags|git pull/)
})

test("copy/open action never executes the build, including when all copied text is pasted", () => {
  assert.deepEqual(Commands.INSTALL_TERMINAL_ARGV, ["omarchy", "launch", "terminal"])
  assert.match(Commands.INSTALL_INSTRUCTIONS, /git clone --no-checkout https:\/\/github.com\/mateuszkowalczyk\/ancs-bridge.git ancs-bridge-build &&/)
  assert.match(Commands.INSTALL_INSTRUCTIONS, /less PKGBUILD/)
  assert.match(Commands.INSTALL_INSTRUCTIONS, /# Only after review, TYPE separately: makepkg --syncdeps --install/)
  const executable = Commands.INSTALL_INSTRUCTIONS.split("\n").filter(line => !line.startsWith("#")).join("\n")
  assert.doesNotMatch(executable, /makepkg|pacman|sudo|curl|cargo|systemctl|ancs-bridge setup/)
  const panel = read("Panel.qml")
  assert.match(panel, /Quickshell.execDetached\(\["wl-copy", Commands.INSTALL_INSTRUCTIONS\]\)/)
  assert.match(panel, /Quickshell.execDetached\(Commands.INSTALL_TERMINAL_ARGV\)/)
  assert.match(panel, /text: "Copy & open terminal"/)
  assert.match(panel, /Flow \{\s+id: setupActions\s+width: parent\.width\s+visible: root\.setupStep !== "install"/)
  assert.match(panel, /Row \{\s+id: setupInstallActions\s+visible: root\.setupStep === "install"[\s\S]+text: "Copy & open terminal"[\s\S]+text: "Check again"[\s\S]+text: "Cancel"/)
  assert.match(panel, /setupInstallActions\.implicitWidth \+ panel\.padding \* 2 \+ Style\.space\(4\)/)
  assert.match(panel, /root\.setupVisible && root\.setupStep === "install"[\s\S]+root\.setupInstallWidth/)
  assert.match(panel, /if \(root\.setupStep === "install"\) return 3/)
  assert.match(panel, /else if \(root\.setupActionIndex === 1\) setup\.checkSetupDependency\(\)\n      else root\.cancelSetup\(\)/)
  assert.equal(Setup.stepMessage("install"), "Paste the copied steps into the terminal and review the PKGBUILD. Then type and run makepkg --syncdeps --install separately. Return here afterward.")
  assert.doesNotMatch(Setup.stepMessage("install"), /base-devel|Rust|cargo|pkgconf|less|dependency/i)
})

test("missing/failed/incomplete installs remain pending and poll without declaring success", () => {
  const c = controller()
  c.root.startSetupChecks()
  assert.equal(c.root.setupStep, "install")
  assert.equal(c.setupInstallTimer.running, true)
  assert.equal(c.setupVersionProcess.running, true)
  assert.equal(c.root.checkSetupDependency(), false)
  c.setupVersionProcess.running = false
  c.root.handleSetupDependency(127, "")
  assert.equal(c.root.setupStep, "install")
  assert.equal(c.setupInstallTimer.running, true)
  assert.equal(c.setupDoctorProcess.running, false)
  assert.equal(c.root.checkSetupDependency(), true)
})

test("incompatible/malformed installs stop polling and allow retry, then detect a compatible install", () => {
  for (const output of ['{"apiVersion":2,"version":"0.1.0"}', "", "not JSON"]) {
    const c = controller()
    c.setupInstallTimer.restart()
    c.root.handleSetupDependency(0, output)
    assert.equal(c.root.setupStep, "error")
    assert.equal(c.root.setupErrorCode, "unsupported-api-version")
    assert.equal(c.setupInstallTimer.running, false)
    assert.equal(c.root.checkSetupDependency(), false)
    assert.equal(c.setupDoctorProcess.running, false)
    c.root.daemonAvailable = true
    c.root.retrySetup()
    assert.equal(c.root.setupStep, "checking")
    assert.equal(c.root.setupErrorCode, "")
    c.setupVersionProcess.running = false
    c.root.handleSetupDependency(0, read("tests/fixtures/version.json"))
    assert.equal(c.setupDoctorProcess.running, true)
    assert.equal(c.root.checkSetupDependency(), false)
    c.setupDoctorProcess.running = false
    c.root.handleDoctor(0, read("tests/fixtures/doctor-pass.json"))
    assert.equal(c.root.setupStep, "pairingReset")
    assert.equal(c.setupProcess.running, false)
    assert.equal(c.setupEnableProcess.running, false)
  }
})

test("cancel stops install detection and ignores later results", () => {
  const c = controller()
  c.setupInstallTimer.restart()
  assert.equal(c.root.cancelSetup(), true)
  assert.equal(c.root.setupActive, false)
  assert.equal(c.setupInstallTimer.running, false)
  c.root.handleSetupDependency(0, read("tests/fixtures/version.json"))
  assert.equal(c.root.setupStep, "idle")
  assert.equal(c.setupDoctorProcess.running, false)
  assert.equal(c.root.checkSetupDependency(), false)
})

test("cancelling an in-flight version check waits for process cleanup and cannot resume polling", () => {
  const c = controller()
  c.root.startSetupChecks()
  assert.equal(c.root.cancelSetup(), true)
  assert.equal(c.root.setupStep, "canceling")
  assert.equal(c.setupVersionProcess.running, false)
  assert.equal(c.setupInstallTimer.running, false)
  assert.equal(c.root.checkSetupDependency(), false)
  assert.match(service, /id: setupVersionProcess[\s\S]*?if \(root.setupCancelRequested\) root.finishCanceledSetupIfReady\(\)\n      else root.handleSetupDependency/)
  c.root.finishCanceledSetupIfReady()
  assert.equal(c.root.setupStep, "idle")
  assert.equal(c.root.setupActive, false)
})
