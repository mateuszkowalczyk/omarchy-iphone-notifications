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

test("recipe pins exact daemon source, checksum, locked build and inert package contents", () => {
  const recipe = read("packaging/ancs-bridge/PKGBUILD")
  assert.match(recipe, /pkgver=0\.1\.0\npkgrel=1/)
  assert.match(recipe, /_commit=c4544e07060245f939f0a2fc0dbe18de10be2ba4/)
  assert.match(recipe, /source=\("\$pkgname-\$_commit.tar.gz::\$url\/archive\/\$_commit.tar.gz"\)/)
  assert.match(recipe, /sha256sums=\('df3361c020b40c9650f2f3b3d24afc7df79b95a5da5963cc1c258dfa47150183'\)/)
  assert.match(recipe, /cargo fetch --locked --target/)
  assert.match(recipe, /cargo build --release --locked --frozen --offline/)
  assert.match(recipe, /cargo test --all-targets --locked --frozen --offline/)
  assert.match(recipe, /depends=\('bluez' 'dbus' 'wireplumber'\)/)
  assert.match(recipe, /makedepends=\('cargo' 'pkgconf'\)/)
  assert.match(recipe, /\$pkgdir\/usr\/bin\/ancs-bridge/)
  assert.match(recipe, /\$pkgdir\/usr\/lib\/systemd\/user\/ancs-bridge.service/)
  assert.doesNotMatch(recipe, /SKIP|refs\/heads|refs\/tags|install=|systemctl|sudo|setup|teardown/)
})

test("copy/open action never executes the build, including when all copied text is pasted", () => {
  assert.deepEqual(Commands.INSTALL_TERMINAL_ARGV, ["omarchy", "launch", "terminal"])
  assert.match(Commands.INSTALL_INSTRUCTIONS, /git clone https:\/\/github.com\/mateuszkowalczyk\/omarchy-iphone-notifications.git/)
  assert.match(Commands.INSTALL_INSTRUCTIONS, /less PKGBUILD/)
  assert.match(Commands.INSTALL_INSTRUCTIONS, /# Only after review, TYPE separately: makepkg --syncdeps --install/)
  const executable = Commands.INSTALL_INSTRUCTIONS.split("\n").filter(line => !line.startsWith("#")).join("\n")
  assert.doesNotMatch(executable, /makepkg|pacman|sudo|curl|cargo|systemctl|ancs-bridge setup/)
  const panel = read("Panel.qml")
  assert.match(panel, /Quickshell.execDetached\(\["wl-copy", Commands.INSTALL_INSTRUCTIONS\]\)/)
  assert.match(panel, /Quickshell.execDetached\(Commands.INSTALL_TERMINAL_ARGV\)/)
  assert.match(panel, /text: "Copy & open terminal"/)
  assert.match(panel, /Flow \{[\s\S]+text: "Copy & open terminal"/)
  assert.match(Setup.stepMessage("install"), /base-devel.*Rust\/cargo.*pkgconf/)
  assert.match(Setup.stepMessage("install"), /review PKGBUILD.*makepkg --syncdeps --install separately/)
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
