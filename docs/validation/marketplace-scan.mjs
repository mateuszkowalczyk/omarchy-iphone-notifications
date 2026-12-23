// Local transport only; never use this result as live repository eligibility.
// Run inside the networkless namespace documented in marketplace-security.md.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { runSecurityBaseline } from '/upstream/security-baseline-scanner.mjs'

const [candidate, listing, commit, treeSha] = process.argv.slice(2)
for (const sha of [commit, treeSha]) assert.match(sha, /^[0-9a-f]{40}$/)
const isolation = readFileSync('/proc/self/status', 'utf8')
assert.match(isolation, /^CapEff:\s+0+$/m)
assert.match(isolation, /^NoNewPrivs:\s+1$/m)
assert.deepEqual(readdirSync('/run'), [])
assert.equal(process.env.GITHUB_TOKEN, undefined)
const repository = 'mateuszkowalczyk/omarchy-iphone-notifications'
const files = new Map()
const tree = readFileSync(listing, 'utf8').split('\0').filter(Boolean).map(line => {
  const match = /^(100644) (blob) ([a-f0-9]{40}) +([0-9]+)\t([\w./-]+)$/.exec(line)
  assert.ok(match, 'Expected only non-executable regular files in this candidate')
  const [, mode, type, sha, size, path] = match
  const bytes = readFileSync(join(candidate, path))
  assert.equal(bytes.length, Number(size))
  assert.equal(createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'), sha)
  files.set(path, bytes)
  return { mode, type, sha, size: bytes.length, path }
})
const consumed = new Set()
const api = `https://api.github.com/repos/${repository}`
const raw = `https://raw.githubusercontent.com/${repository}/${commit}/`
const fetchImpl = async (url, options) => {
  // Synthetic resolver input only. GitHub reports the real repository PRIVATE.
  // No metadata is fetched, changed, or asserted about public eligibility here.
  if (url === api) return Response.json({ private: false, disabled: false, archived: false, default_branch: 'master' })
  if (url === `${api}/commits/${commit}`) return Response.json({ sha: commit, commit: { tree: { sha: treeSha } } })
  if (url === `${api}/git/trees/${treeSha}?recursive=1`) return Response.json({ truncated: false, tree })
  assert.ok(url.startsWith(raw), 'Unexpected scanner request: no network fallback')
  const path = decodeURIComponent(url.slice(raw.length))
  const bytes = files.get(path)
  assert.ok(bytes, 'Requested file is outside the verified export')
  assert.equal(options.headers.Range, undefined, 'This candidate needs no binary probes')
  consumed.add(path)
  return new Response(bytes, { headers: { 'content-length': String(bytes.length) } })
}
const result = await runSecurityBaseline(`https://github.com/${repository}`, commit, {
  fetchImpl, token: '', requiredPaths: ['manifest.json', 'Panel.qml', 'Service.qml'],
})
const sanitize = items => items.map(({ id, ruleId, evidence }) => ({
  ...(ruleId ? { ruleId } : { id }), evidence: evidence.map(({ path, line }) => `${path}:${line}`),
}))
console.log(JSON.stringify({ analysisMode: 'offline transport; NOT live intake or eligibility',
  ...result, findings: sanitize(result.findings), capabilities: sanitize(result.capabilities),
  filesRead: [...consumed].sort(), verifiedBlobs: files.size }, null, 2))
