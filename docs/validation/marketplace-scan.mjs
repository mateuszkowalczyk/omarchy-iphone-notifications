// Offline transport for the unmodified upstream marketplace static scanner.
// See marketplace-security.md for the pinned source, isolation and exact inputs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runSecurityBaseline } from '/upstream/security-baseline-scanner.mjs'

const [candidate, listing, commit, treeSha] = process.argv.slice(2)
assert.match(commit, /^[0-9a-f]{40}$/)
assert.match(treeSha, /^[0-9a-f]{40}$/)
const status = readFileSync('/proc/self/status', 'utf8')
assert.match(status, /^CapEff:\s+0+$/m)
assert.match(status, /^NoNewPrivs:\s+1$/m)
assert.equal(process.env.GITHUB_TOKEN, undefined)
const repository = 'mateuszkowalczyk/omarchy-iphone-notifications'
const pluginId = 'mateuszkowalczyk.iphone-notifications'
const files = new Map()
const tree = readFileSync(listing, 'utf8').split('\0').filter(Boolean).map(line => {
  const match = /^(100644) (blob) ([a-f0-9]{40}) +([0-9]+)\t([\w./-]+)$/.exec(line)
  assert.ok(match, 'The reviewed export must contain only non-executable regular files')
  const [, mode, type, sha, size, file] = match
  const data = readFileSync(join(candidate, file))
  assert.equal(data.length, Number(size))
  assert.equal(createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex'), sha)
  files.set(file, data)
  return { mode, type, sha, size: data.length, path: file }
})
const consumed = new Set()
const api = `https://api.github.com/repos/${repository}`
const raw = `https://raw.githubusercontent.com/${repository}/${commit}/`
const transport = async (url, options) => {
  // These are local adapter responses, not claims about GitHub eligibility.
  if (url === api) return Response.json({ private: false, disabled: false, archived: false, default_branch: 'master' })
  if (url === `${api}/commits/${commit}`) return Response.json({ sha: commit, commit: { tree: { sha: treeSha } } })
  if (url === `${api}/git/trees/${treeSha}?recursive=1`) return Response.json({ truncated: false, tree })
  assert.ok(url.startsWith(raw), 'Unexpected scanner request (no network fallback)')
  const file = decodeURIComponent(url.slice(raw.length))
  const data = files.get(file)
  assert.ok(data, 'Scanner requested a file outside the exact tree')
  assert.equal(options.headers.Range, undefined, 'This source-only snapshot needs no binary probes')
  consumed.add(file)
  return new Response(data, { headers: { 'content-length': String(data.length) } })
}
const result = await runSecurityBaseline(`https://github.com/${repository}`, commit, {
  fetchImpl: transport, token: '', requiredPaths: ['manifest.json', 'Panel.qml', 'Service.qml'],
})
const sanitize = items => items.map(({ id, evidence }) => ({
  id, evidence: evidence.map(({ path, line }) => `${path}:${line}`),
}))
console.log(JSON.stringify({ ...result, findings: sanitize(result.findings),
  capabilities: sanitize(result.capabilities), filesRead: [...consumed].sort() }, null, 2))
