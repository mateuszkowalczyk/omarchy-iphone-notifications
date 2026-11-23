// Run only in the disposable namespace described in marketplace-security.md.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const candidate = process.argv[2]
const status = fs.readFileSync('/proc/self/status', 'utf8')
assert.match(status, /^CapEff:\s+0+$/m)
assert.match(status, /^NoNewPrivs:\s+1$/m)
assert.deepEqual(fs.readdirSync('/run'), [])
assert.ok(!process.env.DBUS_SESSION_BUS_ADDRESS && !process.env.DBUS_SYSTEM_BUS_ADDRESS)

const marker = 'auditmarker' + 'contentz'
const namespace = fs.mkdtempSync('/tmp/marketplace-fixtures-')
const source = fs.readFileSync(path.join(candidate, 'Service.qml'), 'utf8')
const Contract = require(path.join(candidate, 'lib/Contract.js'))
const fixture = name => fs.readFileSync(path.join(candidate, 'tests/fixtures', name), 'utf8')
const additive = {
  title: marker + 'title', body: marker + 'body', appIdentifier: marker + 'app',
  future: { payload: [marker + 'payload'] },
}
const parse = (method, value) => Contract[method](JSON.stringify(value))
const ready = JSON.parse(fixture('status-ready-live.json'))
const unconfigured = JSON.parse(fixture('status-unconfigured.json'))
const version = JSON.parse(fixture('version.json'))
const doctor = JSON.parse(fixture('doctor-pass.json'))
for (const check of doctor.checks) Object.assign(check, additive)
const confirmation = fixture('setup-events.jsonl').split('\n').map(s => s && JSON.parse(s))
  .find(e => e && e.event === 'confirmation-request' && e.kind === 'pairing')
const hasMarker = value => JSON.stringify(value).includes(marker)
assert.deepEqual(parse('parseStatus', { ...ready, ...additive }), parse('parseStatus', ready))
assert.deepEqual(parse('parseVersion', { ...version, ...additive }), version)
assert.deepEqual(parse('parseSetupEvent', { ...confirmation, ...additive }), confirmation)
assert.equal(hasMarker(parse('parseDoctor', { ...doctor, ...additive })), true)
assert.throws(() => parse('parseVersion', { ...version, apiVersion: 2 }))
assert.throws(() => parse('parseStatus', { ...ready, subscribed: 'invalid' }))
assert.throws(() => parse('parseSetupEvent', { ...confirmation, v: 2 }))

// Only the observation timer is added to an isolated copy of the candidate Service.
// All its launch commands resolve to fixture-only aliases. Nothing uses the host bus.
const observation = `
  property int auditPhase: 0
  property var auditResult: ({})
  Timer {
    interval: 25
    running: true
    repeat: true
    onTriggered: {
      const mode = Quickshell.env("AUDIT_CASE")
      const marker = Quickshell.env("AUDIT_MARKER")
      if (root.refreshing) return
      if (root.auditPhase === 0 && root.status) {
        root.auditResult.statusProjected = !JSON.stringify(root.status).includes(marker)
        root.auditResult.timestampPresent = root.lastNotificationAt !== ""
        root.auditResult.versionBuffer = root._versionOutput.includes(marker)
        root.auditResult.statusStderrBuffer = statusStderr.text.includes(marker)
        if (mode === "setup") {
          root.auditResult.setupAccepted = root.beginSetup()
        } else {
          root.auditResult.toggleInitiallyAvailable = root.serviceToggleAvailable
          root.auditResult.toggleAccepted = root.toggleService()
          root.auditResult.removalBlockedDuringToggle = !root.beginRemoval()
        }
        root.auditPhase++
      } else if (root.auditPhase === 1 && mode === "setup" && root.setupStep === "pairingReset") {
        root.auditResult.preparationMessageClean = !root.setupMessage.includes(marker)
        root.auditResult.doctorBuffer = setupDoctorStdout.text.includes(marker)
        root.auditResult.continueAccepted = root.continueSetup()
        root.auditPhase++
      } else if (root.auditPhase === 2 && root.setupStep === "confirmation") {
        root.auditResult.setupMetadataClean = ![root.setupPasskey, root.setupDeviceName, root.setupTitle, root.setupMessage].join(" ").includes(marker)
        root.auditResult.confirmAccepted = root.confirmPairing(true)
        root.auditPhase++
      } else if (root.auditPhase === 3 && root.setupErrorCode === "invalid-setup-output") {
        root.auditResult.setupErrorClean = !root.setupMessage.includes(marker)
        root.auditResult.permissionNotConfirmed = !root.setupAllowConfirmed
        console.log("AUDIT_RESULT " + JSON.stringify(root.auditResult))
        Qt.quit()
      } else if (root.auditPhase === 1 && mode !== "setup" && !root.serviceChanging) {
        root.auditResult.statusRejected = root.status === null
        root.auditResult.compatibleAfterRefresh = root.apiCompatible
        root.auditResult.unitStateAfterRefresh = root.serviceState
        root.auditResult.statusError = root.commandError
        root.auditResult.serviceError = root.serviceControlError
        root.auditResult.toggleAvailableAfterRefresh = root.serviceToggleAvailable
        console.log("AUDIT_RESULT " + JSON.stringify(root.auditResult))
        Qt.quit()
      }
    }
  }
`
const instrumented = source.replace(/\n}\s*$/, observation + '}\n')
assert.notEqual(instrumented, source)

// This executable exists only in the disposable sandbox scratch directory.
// It emits synthetic fixture bytes and records literal argv/stdin; no program
// under test can resolve the real systemctl, daemon, Omarchy CLI or wl-copy.
const fake = `#!/usr/bin/node
const fs = require('node:fs')
const path = require('node:path')
const base = process.env.AUDIT_DIR
const mode = process.env.AUDIT_CASE
const tool = path.basename(process.argv[1])
const args = process.argv.slice(2)
const record = args => fs.appendFileSync(base + '/calls', JSON.stringify(args) + '\\n')
record([tool, ...args])
function send(name) { process.stdout.write(fs.readFileSync(base + '/' + name)) }
function count(name) {
  const file = base + '/count-' + name
  const next = fs.existsSync(file) ? Number(fs.readFileSync(file)) + 1 : 1
  fs.writeFileSync(file, String(next))
  return next
}
if (tool === 'systemctl') {
  if (args[0] !== '--user' || args.at(-1) !== 'ancs-bridge.service') process.exit(99)
  if (args[1] === 'is-active') process.exit(count('active') > 1 && mode === 'unavailable' ? 4 : (mode === 'setup' ? 3 : 0))
  if (args[1] === 'is-enabled') { console.log(mode === 'setup' ? 'disabled' : 'enabled'); process.exit(0) }
  process.exit(args[1] === 'stop' ? (mode === 'setup' ? 0 : 1) : 99)
}
if (tool !== 'ancs-bridge' || args.length !== 1) process.exit(99)
if (args[0] === 'version') send(count('version') > 1 && mode === 'incompatible' ? 'wrong-version' : 'version-output')
else if (args[0] === 'status') {
  send(count('status') > 1 && mode === 'malformed' ? 'malformed-status' : 'status-output')
  process.stderr.write(process.env.AUDIT_MARKER + 'stderr\\n')
} else if (args[0] === 'doctor') send('doctor-output')
else if (args[0] === 'setup') {
  send('confirmation-output')
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', line => {
    record(['setup-stdin', JSON.parse(line)])
    process.stdout.write(JSON.stringify({ v: 2, event: 'state', state: 'waiting-for-iphone', future: process.env.AUDIT_MARKER }) + '\\n')
  })
} else process.exit(99)
`

function markerFiles(dir, prefix = '') {
  const results = []
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const relative = prefix + item.name
    const absolute = path.join(dir, item.name)
    if (item.isDirectory()) results.push(...markerFiles(absolute, relative + '/'))
    else if (item.isFile() && fs.readFileSync(absolute).includes(marker)) results.push(relative)
  }
  return results
}

try {
  for (const mode of ['malformed', 'incompatible', 'unavailable', 'setup']) {
    const dir = path.join(namespace, mode)
    for (const part of ['', 'fake-bin', 'home', 'runtime', 'cache', 'config', 'data'])
      fs.mkdirSync(path.join(dir, part), { mode: 0o700 })
    fs.cpSync(path.join(candidate, 'lib'), path.join(dir, 'lib'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'Service.qml'), instrumented)
    fs.writeFileSync(path.join(dir, 'shell.qml'), 'import Quickshell\nShellRoot { Service {} }\n')
    const data = {
      'version-output': { ...version, ...additive },
      'wrong-version': { ...version, apiVersion: 2, ...additive },
      'status-output': { ...(mode === 'setup' ? unconfigured : ready), ...additive },
      'malformed-status': { ...ready, connected: marker + 'wrongtype', ...additive },
      'doctor-output': { ...doctor, ...additive },
      'confirmation-output': { ...confirmation, ...additive },
    }
    for (const [name, value] of Object.entries(data)) fs.writeFileSync(path.join(dir, name), JSON.stringify(value) + '\n')
    for (const tool of ['ancs-bridge', 'systemctl', 'omarchy', 'wl-copy'])
      fs.writeFileSync(path.join(dir, 'fake-bin', tool), fake, { mode: 0o700 })
    const output = spawnSync('/usr/bin/qs', ['--no-color', '-p', path.join(dir, 'shell.qml')], {
      cwd: dir, encoding: 'utf8', timeout: 10000, env: {
        PATH: path.join(dir, 'fake-bin'), HOME: path.join(dir, 'home'),
        XDG_RUNTIME_DIR: path.join(dir, 'runtime'), XDG_CACHE_HOME: path.join(dir, 'cache'),
        XDG_CONFIG_HOME: path.join(dir, 'config'), XDG_DATA_HOME: path.join(dir, 'data'),
        QT_QPA_PLATFORM: 'offscreen', AUDIT_DIR: dir, AUDIT_CASE: mode, AUDIT_MARKER: marker,
      },
    })
    const logs = output.stdout + output.stderr
    assert.equal(output.status, 0, `${mode}: Quickshell failed (${output.error?.code ?? output.status})\n${logs.replaceAll(marker, '[marker]')}`)
    const result = JSON.parse(logs.match(/AUDIT_RESULT (\{[^\n]+\})/)[1])
    const calls = fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n').map(JSON.parse)
    const mutations = calls.filter(([tool, first, second]) =>
      (tool === 'systemctl' && !['is-active', 'is-enabled'].includes(second))
      || (tool === 'ancs-bridge' && ['setup', 'teardown'].includes(first))
      || ['omarchy', 'wl-copy', 'setup-stdin'].includes(tool))
    const persisted = ['home', 'runtime', 'cache', 'config', 'data'].flatMap(part => markerFiles(path.join(dir, part), part + '/'))
    assert.equal(result.statusProjected, true)
    assert.equal(result.timestampPresent, mode !== 'setup')
    assert.equal(logs.includes(marker), false, `${mode}: synthetic marker found in captured process output`)
    assert.deepEqual(persisted, [], `${mode}: synthetic marker found in scratch-generated files`)
    if (mode === 'setup') {
      assert.deepEqual(mutations, [['systemctl', '--user', 'stop', 'ancs-bridge.service'], ['ancs-bridge', 'setup'], ['setup-stdin', { v: 1, command: 'confirm' }]])
      for (const flag of ['setupAccepted', 'preparationMessageClean', 'continueAccepted', 'setupMetadataClean', 'confirmAccepted', 'setupErrorClean', 'permissionNotConfirmed'])
        assert.equal(result[flag], true, `${mode}: ${flag}`)
    } else {
      assert.equal(result.toggleInitiallyAvailable && result.toggleAccepted && result.removalBlockedDuringToggle, true)
      assert.equal(result.statusRejected, mode !== 'unavailable')
      assert.equal(result.compatibleAfterRefresh, mode !== 'incompatible')
      assert.equal(result.toggleAvailableAfterRefresh, mode === 'malformed')
      assert.deepEqual(mutations, mode === 'malformed' ? [['systemctl', '--user', 'stop', 'ancs-bridge.service']] : [])
    }
    console.log(`${mode}: ${JSON.stringify({ ...result, mutationCount: mutations.length, logMatches: 0, fileMatches: 0 })}`)
  }
  console.log('Helper projections: status/version/setup additive markers omitted; doctor keeps additive check fields.')
} finally {
  fs.rmSync(namespace, { recursive: true, force: true })
}
