// Synthetic inputs only; run in the namespace documented in marketplace-security.md.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const candidate = process.argv[2]
const isolation = fs.readFileSync('/proc/self/status', 'utf8')
assert.match(isolation, /^CapEff:\s+0+$/m)
assert.match(isolation, /^NoNewPrivs:\s+1$/m)
assert.deepEqual(fs.readdirSync('/run'), [])
assert.ok(!process.env.DBUS_SESSION_BUS_ADDRESS && !process.env.DBUS_SYSTEM_BUS_ADDRESS)
const marker = 'synthetic' + 'privacycanary'
const scratch = fs.mkdtempSync('/tmp/marketplace-canaries-')
const source = fs.readFileSync(path.join(candidate, 'Service.qml'), 'utf8')
const Contract = require(path.join(candidate, 'lib/Contract.js'))
const fixture = name => JSON.parse(fs.readFileSync(path.join(candidate, 'tests/fixtures', name + '.json'), 'utf8'))
const ready = fixture('status-ready-live')
const unconfigured = fixture('status-unconfigured')
const version = fixture('version')
const doctor = fixture('doctor-pass')
const confirmation = fs.readFileSync(path.join(candidate, 'tests/fixtures/setup-events.jsonl'), 'utf8')
  .trim().split('\n').map(JSON.parse).find(e => e.event === 'confirmation-request' && e.kind === 'pairing')
const additive = { title: marker, body: marker, appIdentifier: marker, future: { payload: [marker] } }
const parse = (method, value) => Contract[method](JSON.stringify(value))
assert.deepEqual(parse('parseStatus', { ...ready, ...additive }), parse('parseStatus', ready))
assert.deepEqual(parse('parseVersion', { ...version, ...additive }), parse('parseVersion', version))
assert.deepEqual(parse('parseSetupEvent', { ...confirmation, ...additive }), parse('parseSetupEvent', confirmation))
const extendedDoctor = { ...doctor, ...additive, checks: doctor.checks.map(check => ({ ...check, ...additive })) }
assert.deepEqual(parse('parseDoctor', extendedDoctor), { ok: true })
assert.throws(() => parse('parseVersion', { ...version, apiVersion: 2 }))
assert.throws(() => parse('parseStatus', { ...ready, connected: 'invalid' }))
assert.throws(() => parse('parseSetupEvent', { ...confirmation, v: 2 }))

// Only the observer and an in-memory adapter substitute are added. Candidate
// Process commands, parsers, lifecycle handlers and normal poll timer stay intact.
const observer = `
  property QtObject fixtureAdapter: QtObject { property bool enabled: false; property string name: "fixture" }
  property int auditPhase: 0
  property var auditResult: ({})
  function retainsCanary() {
    var snapshot = [root["_versionOutput"], root.status, root._statusCandidate,
      root.daemonVersion, root.commandError, root.diagnosticCode, root.setupDeviceName,
      root.setupPasskey, root.setupTitle, root.setupMessage, root.setupErrorCode]
    for (var child of [versionProcess, statusProcess, setupDoctorProcess, serviceEnabledProcess, setupProcess]) {
      for (var parser of [child.stdout, child.stderr]) if (parser) snapshot.push(parser["text"])
    }
    return JSON.stringify(snapshot).includes(Quickshell.env("AUDIT_MARKER"))
  }
  function reportAudit() {
    root.auditResult.retainedCanary = root.retainsCanary()
    root.auditResult.unitCollectorCanary = !!serviceEnabledProcess.stdout
      && String(serviceEnabledProcess.stdout["text"] || "").includes(Quickshell.env("AUDIT_MARKER"))
    root.auditResult.unitEnabledState = root.serviceEnabledState
    root.auditResult.statusProjected = !JSON.stringify([root.status, root._statusCandidate]).includes(Quickshell.env("AUDIT_MARKER"))
    root.auditResult.permissionNotConfirmed = !root.setupAllowConfirmed
    console.log("AUDIT_RESULT " + JSON.stringify(root.auditResult))
    Qt.quit()
  }
  FileView {
    id: auditReady
    path: Quickshell.env("AUDIT_DIR") + "/ready"
    blockLoading: true
    blockAllReads: true
  }
  Timer {
    interval: 20; running: true; repeat: true
    onTriggered: {
      var mode = Quickshell.env("AUDIT_CASE")
      if (root.refreshing) return
      if (root.auditPhase === 0) {
        root.auditResult.retainedInitially = root.retainsCanary()
        if (mode.indexOf("version-") === 0) { root.reportAudit(); return }
        if (!root.status) { Qt.exit(2); return }
        if (["setup", "doctor-invalid", "doctor-exit", "cancel"].indexOf(mode) !== -1) {
          root.auditResult.setupAccepted = root.beginSetup()
          root.auditPhase = 1
        } else if (mode === "bluetooth" || mode === "unit-invalid") {
          root.auditPhase = 1
          root.refresh()
        } else {
          root.auditResult.toggleInitiallyAvailable = root.serviceToggleAvailable
          root.auditResult.toggleAccepted = root.toggleService()
          root.auditResult.removalBlockedDuringToggle = !root.beginRemoval()
          root.auditPhase = 1
        }
      } else if (mode === "bluetooth") {
        if (root.auditPhase < 3) {
          if (root.bluetoothEnabled) { Qt.exit(3); return }
          root.auditPhase++
          root.refresh()
        } else if (root.auditPhase === 3) {
          root.fixtureAdapter.enabled = true
          root.auditPhase = 4
          root.refresh()
        } else {
          root.auditResult.bluetoothRestored = root.bluetoothEnabled && root.uiState === "ready"
          root.reportAudit()
        }
      } else if (["doctor-invalid", "doctor-exit"].indexOf(mode) !== -1) {
        if (root.setupStep !== "error") return
        root.auditResult.errorCode = root.setupErrorCode
        root.reportAudit()
      } else if (mode === "cancel") {
        if (root.auditPhase === 1) {
          auditReady.reload()
          if (!setupDoctorProcess.running || auditReady.text() !== "sent") return
          root.auditResult.cancelAccepted = root.cancelSetup()
          root.auditPhase = 2
        } else if (root.setupStep === "idle") root.reportAudit()
      } else if (mode === "setup") {
        if (root.auditPhase === 1 && root.setupStep === "pairingReset") {
          root.auditResult.doctorReleased = setupDoctorProcess.stdout === null
          root.auditResult.preparationClean = !root.retainsCanary()
          root.auditResult.continueAccepted = root.continueSetup()
          root.auditPhase = 2
        } else if (root.auditPhase === 2 && root.setupStep === "confirmation") {
          root.auditResult.setupMetadataClean = !root.retainsCanary()
          root.auditResult.confirmAccepted = root.confirmPairing(true)
          root.auditPhase = 3
        } else if (root.auditPhase === 3 && root.setupErrorCode === "invalid-setup-output" && !setupProcess.running) root.reportAudit()
      } else if (!root.serviceChanging) {
        root.auditResult.statusRejected = root.status === null
        root.auditResult.compatibleAfterRefresh = root.apiCompatible
        root.auditResult.toggleAvailableAfterRefresh = root.serviceToggleAvailable
        root.auditResult.commandError = root.commandError
        root.auditResult.unitState = root.serviceState
        root.reportAudit()
      }
    }
  }
  Timer { interval: 5000; running: true; onTriggered: Qt.exit(4) }
`
const instrumented = source.replace('import Quickshell.Bluetooth\n', '')
  .replace('Bluetooth.defaultAdapter', 'root.fixtureAdapter').replace(/\n}\s*$/, observer + '}\n')
assert.notEqual(instrumented, source)
const fake = `#!/usr/bin/node
const fs = require('node:fs')
const path = require('node:path')
const base = process.env.AUDIT_DIR
const mode = process.env.AUDIT_CASE
const marker = process.env.AUDIT_MARKER
const tool = path.basename(process.argv[1])
const args = process.argv.slice(2)
const record = value => fs.appendFileSync(base + '/calls', JSON.stringify(value) + '\\n')
record([tool, ...args])
process.stderr.write(marker + ' stderr\\n')
function send(name) { process.stdout.write(fs.readFileSync(base + '/' + name)) }
function count(name) {
  const file = base + '/count-' + name
  const n = fs.existsSync(file) ? Number(fs.readFileSync(file)) + 1 : 1
  fs.writeFileSync(file, String(n)); return n
}
const setupMode = ['setup', 'doctor-invalid', 'doctor-exit', 'cancel'].includes(mode)
if (tool === 'systemctl') {
  if (args[0] !== '--user' || args.at(-1) !== 'ancs-bridge.service') process.exit(99)
  if (args[1] === 'is-active') process.exit(count('active') > 1 && mode === 'unavailable' ? 4 : (setupMode ? 3 : 0))
  if (args[1] === 'is-enabled') { console.log(mode === 'unit-invalid' && count('enabled') > 1 ? marker : (setupMode ? 'disabled' : 'enabled')); process.exit(0) }
  if (args[1] === 'stop' && mode === 'setup') process.exit(0)
  process.exit(99)
}
if (tool !== 'ancs-bridge' || args.length !== 1) process.exit(99)
if (args[0] === 'version') {
  send((count('version') > 1 && mode === 'incompatible') || mode === 'version-invalid' ? 'wrong-version' : 'version-output')
  if (mode === 'version-exit') process.exit(7)
} else if (args[0] === 'status') {
  const n = count('status')
  if (n > 1 && mode === 'missing') process.exit(0)
  send(n > 1 && mode === 'malformed' ? 'malformed-status' : 'status-output')
} else if (args[0] === 'doctor') {
  send('doctor-output')
  if (mode === 'doctor-invalid') process.stdout.write(marker)
  if (mode === 'doctor-exit') process.exit(7)
  if (mode === 'cancel') {
    process.on('SIGTERM', () => process.exit(0))
    fs.writeFileSync(base + '/ready', 'sent')
    setInterval(() => {}, 1000)
  }
} else if (args[0] === 'setup') {
  send('confirmation-output')
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', line => {
    record(['setup-stdin', JSON.parse(line)])
    process.stdout.write(JSON.stringify({ v: 2, event: 'state', state: 'waiting-for-iphone', future: marker }) + '\\n')
  })
} else process.exit(99)
`
function markerFiles(dir) {
  let matches = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) matches += markerFiles(file)
    else if (entry.isFile() && fs.readFileSync(file).includes(marker)) matches++
  }
  return matches
}
try {
  for (const mode of ['malformed', 'missing', 'incompatible', 'unavailable', 'setup', 'version-invalid', 'version-exit', 'doctor-invalid', 'doctor-exit', 'cancel', 'bluetooth', 'unit-invalid']) {
    const dir = path.join(scratch, mode)
    for (const part of ['', 'bin', 'home', 'runtime', 'cache', 'config', 'data', 'state']) fs.mkdirSync(path.join(dir, part), { mode: 0o700 })
    fs.cpSync(path.join(candidate, 'lib'), path.join(dir, 'lib'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'ready'), 'waiting')
    fs.writeFileSync(path.join(dir, 'Service.qml'), instrumented)
    fs.writeFileSync(path.join(dir, 'shell.qml'), 'import Quickshell\nShellRoot { Service {} }\n')
    const setupMode = ['setup', 'doctor-invalid', 'doctor-exit', 'cancel'].includes(mode)
    const data = {
      'version-output': { ...version, ...additive }, 'wrong-version': { ...version, apiVersion: 2, ...additive },
      'status-output': { ...(setupMode ? unconfigured : ready), ...additive },
      'malformed-status': { ...ready, connected: 'invalid', ...additive },
      'doctor-output': extendedDoctor, 'confirmation-output': { ...confirmation, ...additive },
    }
    // Inputs intentionally contain canaries and are not output artifacts.
    for (const [name, value] of Object.entries(data)) fs.writeFileSync(path.join(dir, name), JSON.stringify(value) + '\n')
    for (const tool of ['ancs-bridge', 'systemctl', 'omarchy', 'wl-copy']) fs.writeFileSync(path.join(dir, 'bin', tool), fake, { mode: 0o700 })
    const run = spawnSync('/usr/bin/qs', ['--no-color', '-p', path.join(dir, 'shell.qml')], {
      cwd: dir, timeout: 7000, encoding: 'utf8', env: {
        PATH: path.join(dir, 'bin'), HOME: path.join(dir, 'home'),
        XDG_RUNTIME_DIR: path.join(dir, 'runtime'), XDG_CACHE_HOME: path.join(dir, 'cache'),
        XDG_CONFIG_HOME: path.join(dir, 'config'), XDG_DATA_HOME: path.join(dir, 'data'), XDG_STATE_HOME: path.join(dir, 'state'),
        QT_QPA_PLATFORM: 'offscreen', QT_QUICK_BACKEND: 'software', AUDIT_DIR: dir, AUDIT_CASE: mode, AUDIT_MARKER: marker,
      },
    })
    const logs = run.stdout + run.stderr
    assert.equal(run.status, 0, `${mode}: inert QML exit ${run.status}; ${logs.replaceAll(marker, '[canary]')}`)
    const match = logs.match(/AUDIT_RESULT (\{[^\n]+\})/)
    assert.ok(match, `${mode}: no observation`)
    const result = JSON.parse(match[1])
    const calls = fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n').map(JSON.parse)
    const mutations = calls.filter(([tool, first, second]) => tool === 'systemctl' ? !['is-active', 'is-enabled'].includes(second) : tool !== 'ancs-bridge' || !['version', 'status', 'doctor'].includes(first))
    assert.equal(result.statusProjected, true)
    assert.equal(logs.includes(marker), false, `${mode}: canary in captured process output`)
    const fileMatches = ['home', 'runtime', 'cache', 'config', 'data', 'state'].reduce((n, name) => n + markerFiles(path.join(dir, name)), 0)
    assert.equal(fileMatches, 0, `${mode}: canary in generated scratch files`)
    // Report retention, do not encode an unobserved privacy pass as an assertion.
    if (mode === 'setup') {
      assert.deepEqual(mutations, [['systemctl', '--user', 'stop', 'ancs-bridge.service'], ['ancs-bridge', 'setup'], ['setup-stdin', { v: 1, command: 'confirm' }]])
      for (const key of ['setupAccepted', 'doctorReleased', 'preparationClean', 'continueAccepted', 'setupMetadataClean', 'confirmAccepted', 'permissionNotConfirmed']) assert.equal(result[key], true, `${mode}: ${key}`)
    } else assert.deepEqual(mutations, [], `${mode}: unexpected mutation`)
    if (['malformed', 'missing', 'incompatible', 'unavailable'].includes(mode)) {
      for (const key of ['toggleInitiallyAvailable', 'toggleAccepted', 'removalBlockedDuringToggle']) assert.equal(result[key], true, `${mode}: ${key}`)
      assert.equal(result.toggleAvailableAfterRefresh, false)
    }
    if (mode === 'bluetooth') assert.equal(result.bluetoothRestored, true)
    if (mode === 'cancel') assert.equal(result.cancelAccepted, true)
    if (mode.startsWith('doctor-')) assert.equal(result.errorCode, 'doctor-failed')
    console.log(`${mode}: ${JSON.stringify({ ...result, mutationCount: mutations.length, logMatches: 0, fileMatches })}`)
  }
  // Use the exact candidate identity Text block, not a rewritten sink. This is
  // an inert QtQuick rendering check, NOT a successful full native-panel load.
  const panel = fs.readFileSync(path.join(candidate, 'Panel.qml'), 'utf8')
  const identity = panel.match(/        Text \{\n          id: deviceValue\n[\s\S]*?\n        \}/)[0]
  const name = '<b>Fixture Phone</b>'
  const identityDir = path.join(scratch, 'identity')
  fs.mkdirSync(identityDir)
  fs.mkdirSync(path.join(identityDir, 'runtime'), { mode: 0o700 })
  fs.writeFileSync(path.join(identityDir, 'Style.js'), 'var font = { family: "Sans Serif", bodySmall: 14 }; function space(value) { return value }')
  fs.writeFileSync(path.join(identityDir, 'shell.qml'), `import QtQuick
import Quickshell
import "Style.js" as Style
ShellRoot {
  Item {
    id: root
    width: 800; height: 100
    property var compact: ({ phone: ${JSON.stringify(name)} })
    property color contentForeground: "white"
    Item { id: deviceLabel; width: 50 }
    Item { id: removalButton; visible: false }
${identity}
    Text { id: reference; text: root.compact.phone; textFormat: Text.PlainText; font.family: Style.font.family; font.pixelSize: Style.font.bodySmall }
    Timer { interval: 50; running: true; onTriggered: {
      console.log("IDENTITY_RESULT " + JSON.stringify({ plainText: deviceValue.textFormat === Text.PlainText,
        literalLayout: deviceValue.contentWidth === reference.contentWidth && reference.contentWidth > 0 }))
      Qt.quit()
    } }
  }
}
`)
  const run = spawnSync('/usr/bin/qs', ['--no-color', '-p', path.join(identityDir, 'shell.qml')], {
    timeout: 2000, encoding: 'utf8', env: { PATH: identityDir, HOME: identityDir, XDG_RUNTIME_DIR: path.join(identityDir, 'runtime'), QT_QPA_PLATFORM: 'offscreen' },
  })
  assert.equal(run.status, 0, (run.stdout + run.stderr).replaceAll(marker, '[canary]'))
  const identityResult = JSON.parse((run.stdout + run.stderr).match(/IDENTITY_RESULT (\{[^\n]+\})/)[1])
  assert.deepEqual(identityResult, { plainText: true, literalLayout: true })
  console.log('identity-sink: ' + JSON.stringify(identityResult))
  console.log('projections: status/version/setup additive canaries discarded; doctor projects only ok')
} finally { fs.rmSync(scratch, { recursive: true, force: true }) }
