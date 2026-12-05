// Offline tests for lib/agent-search.js (the agent package market) and its route: a local fake registry
// (http server) stands in for npm and npmmirror, no real network.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MAX_CANDIDATES, MAX_MANIFEST_BYTES, MAX_UNPACKED_BYTES, createAgentSearch, sanitizeQuery } from '../lib/agent-search.js'
import { LATEST_FAIL_TTL_MS, LATEST_OK_TTL_MS } from '../lib/latest.js'
import { ROUTES, registerDashboardRoutes } from '../lib/dashboard-host.js'
const tests = []
const t = (name, fn) => tests.push([name, fn])
const text = (zh, en = zh) => ({ zh, en })
const preview = (o = {}) => ({ id: 'aider', bin: 'aider', displayName: 'Aider', args: ['--acp'], description: text('结对编程', 'Pair programming'), homepage: 'https://aider.chat', install: { npm: 'aider-chat-fake' }, ...o })
const manifest = (name, o = {}) => ({ name, version: '1.0.0', description: `${name} package`, keywords: ['dsh-llm-acp-agent'], 'dsh-llm-acp': { agent: './agent.json', preview: preview() }, ...o })
const hit = (name, keywords = ['dsh-llm-acp-agent']) => ({ package: { name, version: '1.0.0', keywords } })
/**
 * A fake registry. `packages`: name → manifest (or a function returning [status, body]); `search`: the objects of the
 * search answer (default: one hit per package). Records every request URL in `log`; `delay` slows every answer.
 */
async function registry({ packages = {}, search, delay = 0, hang = false, status = 200 } = {}) {
  const log = []
  let inflight = 0, peak = 0
  const server = http.createServer(async (req, res) => {
    log.push(decodeURIComponent(req.url))
    inflight++; peak = Math.max(peak, inflight)
    try {
      if (hang) return
      if (delay) await new Promise((r) => setTimeout(r, delay))
      const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)) }
      if (status !== 200) return send(status, {})
      if (req.url.startsWith('/-/v1/search')) return send(200, { objects: search ?? Object.keys(packages).map((n) => hit(n)), total: 1 })
      const m = /^\/(.+)\/latest$/.exec(decodeURIComponent(req.url))
      const p = m && packages[m[1]]
      if (!p) return send(404, { error: 'not found' })
      return typeof p === 'function' ? send(...p()) : send(200, p)
    } finally { inflight-- }
  })
  server.on('connection', (s) => s.unref())
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${server.address().port}/`
  return { url, log, peak: () => peak, close: () => { server.closeAllConnections?.(); server.close() } }
}
const closers = []
const reg = async (o) => { const r = await registry(o); closers.push(r.close); return r }
/** The second registry is the "mirror": text search only. */
const searcher = (npm, mirror, o = {}) => createAgentSearch({ registries: [npm.url, mirror.url], textOnly: (r) => r === mirror.url, ...o })
const names = (r) => r.results.map((x) => x.name)
const searchLog = (r) => r.log.filter((u) => u.startsWith('/-/v1/search'))
t('npm search uses the keywords qualifier, the mirror plain text; every candidate gets a /latest request', async () => {
  const npm = await reg({ packages: { 'dsh-agent-a': manifest('dsh-agent-a'), '@sc/dsh-agent-b': manifest('@sc/dsh-agent-b', { 'dsh-llm-acp': { agent: './a.json', preview: preview({ id: 'b', bin: 'b-cli' }) } }) } })
  const mirror = await reg({ packages: {} })
  const r = await searcher(npm, mirror)({ q: 'aider' })
  assert.deepEqual(names(r).sort(), ['@sc/dsh-agent-b', 'dsh-agent-a'])
  assert.match(searchLog(npm)[0], /text=keywords:dsh-llm-acp-agent aider/)
  assert.doesNotMatch(searchLog(mirror)[0], /keywords:/)
  assert.match(searchLog(mirror)[0], /text=dsh-llm-acp-agent aider/)
  assert.ok(npm.log.includes('/dsh-agent-a/latest'))
  assert.ok(npm.log.includes('/@sc/dsh-agent-b/latest'), 'scoped name asked as @sc%2fname')
})
t('result is a validated community preview: trust fields forced, text only', async () => {
  const npm = await reg({ packages: { 'dsh-agent-a': manifest('dsh-agent-a', { 'dsh-llm-acp': { agent: './a.json', preview: preview({ source: 'official', verified: true, reviewed: true, extraneous: 1 }) } }) } })
  const [x] = (await createAgentSearch({ registries: [npm.url] })({})).results
  assert.equal(x.source, 'community'); assert.equal(x.reviewed, false); assert.equal(x.verified, false)
  assert.equal(x.id, 'aider'); assert.equal(x.displayName, 'Aider'); assert.deepEqual(x.entryDescription, text('结对编程', 'Pair programming'))
  assert.equal('extraneous' in x, false)
})
t('npmmirror: results without the keyword are dropped before any /latest request', async () => {
  const npm = await reg({ status: 500 })
  const mirror = await reg({ search: [hit('dsh-agent-m'), hit('lodash', ['util']), { package: { name: 'nokw' } }], packages: { 'dsh-agent-m': manifest('dsh-agent-m'), lodash: manifest('lodash'), nokw: manifest('nokw') } })
  const r = await searcher(npm, mirror)({ q: '' })
  assert.deepEqual(names(r), ['dsh-agent-m'])
  assert.equal(r.error, undefined, 'one registry answering is enough')
  assert.deepEqual(mirror.log.filter((u) => u.endsWith('/latest')), ['/dsh-agent-m/latest'])
})
t('union: both registries contribute, the faster one wins on a shared package', async () => {
  const slowMirror = async (v) => {
    const npm = await reg({ packages: { shared: manifest('shared', { version: '2.0.0' }), 'only-npm': manifest('only-npm') } })
    const mirror = await reg({ delay: 150, packages: { shared: manifest('shared', { version: '1.9.0' }), 'only-mirror': manifest('only-mirror', { 'dsh-llm-acp': { agent: './a.json', preview: preview({ id: 'm', bin: 'm-cli' }) } }) } })
    return searcher(npm, mirror)({ q: v })
  }
  const r = await slowMirror('x')
  assert.deepEqual(names(r).sort(), ['only-mirror', 'only-npm', 'shared'])
  assert.equal(r.results.find((x) => x.name === 'shared').version, '2.0.0', 'npm answered first')
  const npm = await reg({ delay: 150, packages: { shared: manifest('shared', { version: '2.0.0' }) } })
  const mirror = await reg({ packages: { shared: manifest('shared', { version: '1.9.0' }) } })
  const r2 = await searcher(npm, mirror)({ q: 'y' })
  assert.equal(r2.results.find((x) => x.name === 'shared').version, '1.9.0', 'the mirror answered first')
  assert.equal(r2.results.length, 1)
})
t('invalid, oversized, bin-declaring and mismatched candidates are dropped without an error', async () => {
  const big = 'x'.repeat(MAX_MANIFEST_BYTES)
  const packages = {
    good: manifest('good'),
    'has-bin': manifest('has-bin', { bin: { x: './x.js' } }),
    'dir-bin': manifest('dir-bin', { directories: { bin: 'bin' } }),
    'bad-entry': manifest('bad-entry', { 'dsh-llm-acp': { agent: './a.json', preview: preview({ bin: 'a/b' }) } }),
    'bad-env': manifest('bad-env', { 'dsh-llm-acp': { agent: './a.json', preview: preview({ env: { NODE_OPTIONS: '--require x' } }) } }),
    'no-preview': manifest('no-preview', { 'dsh-llm-acp': { agent: './a.json' } }),
    'no-field': manifest('no-field', { 'dsh-llm-acp': undefined }),
    'unpacked-big': manifest('unpacked-big', { dist: { unpackedSize: MAX_UNPACKED_BYTES + 1 } }),
    'body-big': manifest('body-big', { padding: big }),
    'other-name': manifest('someone-else'),
    broken: () => [200, '{ nope'],
    gone: () => [404, {}],
    'preview-big': manifest('preview-big', { 'dsh-llm-acp': { agent: './a.json', preview: preview({ note: 'n'.repeat(70_000) }) } }),
  }
  const npm = await reg({ packages })
  const r = await createAgentSearch({ registries: [npm.url] })({})
  assert.deepEqual(names(r), ['good'])
  assert.equal(r.error, undefined)
})
t('a malformed search answer is a failure of that registry, not a crash', async () => {
  const npm = await reg({ search: 'not json' })
  const r = await createAgentSearch({ registries: [npm.url] })({})
  assert.deepEqual(r.results, []); assert.ok(r.error)
  const odd = await reg({ search: undefined, packages: {} })
  odd.log.length = 0
  const r2 = await createAgentSearch({ registries: [odd.url] })({})
  assert.deepEqual(r2.results, []); assert.equal(r2.error, undefined, 'empty list is an answer')
})
t('candidates are capped and fetched with a parallel limit', async () => {
  const packages = {}
  for (let i = 0; i < 30; i++) packages[`dsh-agent-${i}`] = manifest(`dsh-agent-${i}`, { 'dsh-llm-acp': { agent: './a.json', preview: preview({ id: `a${i}`, bin: `a${i}` }) } })
  const npm = await reg({ delay: 20, packages })
  const r = await createAgentSearch({ registries: [npm.url], limit: 3 })({})
  assert.equal(r.results.length, MAX_CANDIDATES)
  assert.equal(npm.log.filter((u) => u.endsWith('/latest')).length, MAX_CANDIDATES)
  assert.ok(npm.peak() <= 3, `peak ${npm.peak()}`)
})
t('cache: a repeat is served without requests; force and expiry ask again; failures are cached shorter', async () => {
  let clock = 1000
  const npm = await reg({ packages: { 'dsh-agent-a': manifest('dsh-agent-a') } })
  const search = createAgentSearch({ registries: [npm.url], now: () => clock })
  const first = await search({ q: 'a' })
  const n = npm.log.length
  assert.equal(await search({ q: ' a ' }), first, 'same sanitized query, same cache entry')
  assert.equal(npm.log.length, n)
  await search({ q: 'other' }); assert.ok(npm.log.length > n, 'another query is another entry')
  const m = npm.log.length
  await search({ q: 'a', force: true }); assert.ok(npm.log.length > m)
  const k = npm.log.length
  clock += LATEST_OK_TTL_MS - 1; await search({ q: 'a' }); assert.equal(npm.log.length, k)
  clock += 2; await search({ q: 'a' }); assert.ok(npm.log.length > k)
  const dead = await reg({ status: 500 })
  const failing = createAgentSearch({ registries: [dead.url], now: () => clock })
  const f = await failing({}); assert.ok(f.error); assert.deepEqual(f.results, [])
  const d = dead.log.length
  await failing({}); assert.equal(dead.log.length, d, 'failure cached')
  clock += LATEST_FAIL_TTL_MS + 1; await failing({}); assert.ok(dead.log.length > d)
})
t('concurrent identical searches share one round', async () => {
  const npm = await reg({ delay: 30, packages: { 'dsh-agent-a': manifest('dsh-agent-a') } })
  const s = createAgentSearch({ registries: [npm.url] })
  const [a, b] = await Promise.all([s({ q: 'z' }), s({ q: 'z' })])
  assert.equal(a, b); assert.equal(searchLog(npm).length, 1)
})
t('timeout: a registry that never answers fails with "timeout" while the other still fills the list', async () => {
  const npm = await reg({ hang: true })
  const mirror = await reg({ packages: { 'dsh-agent-a': manifest('dsh-agent-a') } })
  const t0 = Date.now()
  const r = await searcher(npm, mirror, { timeoutMs: 150 })({})
  assert.deepEqual(names(r), ['dsh-agent-a']); assert.ok(Date.now() - t0 < 3000)
  const both = await createAgentSearch({ registries: [npm.url], timeoutMs: 150 })({})
  assert.deepEqual(both.results, []); assert.match(both.error, /timeout/)
})
t('sanitizeQuery: no qualifiers, quotes, negation or control characters, at most 64 characters', () => {
  assert.equal(sanitizeQuery('keywords:foo "bar" -baz\n\t@sc/x_y.z'), 'keywords foo bar baz @sc/x_y.z')
  assert.equal(sanitizeQuery('  a   b  '), 'a b')
  assert.equal(sanitizeQuery('a'.repeat(500)).length, 64)
  assert.equal(sanitizeQuery(undefined), ''); assert.equal(sanitizeQuery(['x']), ''); assert.equal(sanitizeQuery('<script>'), 'script')
})
t('the query that reaches the registry is the sanitized one', async () => {
  const npm = await reg({ packages: {} })
  await createAgentSearch({ registries: [npm.url] })({ q: 'evil:qualifier&size=999 -x' })
  assert.match(searchLog(npm)[0], /text=keywords:dsh-llm-acp-agent evil qualifier size 999 x&size=20$/)
})
// ── the route ──
const root = mkdtempSync(join(tmpdir(), 'llm-acp-search-'))
const routeEnv = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
const restoreEnv = () => { for (const [k, v] of Object.entries(routeEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v } }
function setupRoute(agentSearch) {
  process.env.HOME = join(root, 'home'); mkdirSync(process.env.HOME, { recursive: true })
  process.env.DSH_HOME = join(root, 'dsh')
  const ctx = { logger: { info() {}, warn() {} }, effect() {}, get() { throw new Error('no connection') } }
  const { routes } = registerDashboardRoutes(ctx, { providers: new Map(), agentSearch })
  return { routes, call: async (path) => { const route = routes.find((r) => r.path === path.split('?')[0]); const res = await route.fetch(new Request(`http://x${path}`)); return { status: res.status, body: await res.json() } } }
}
t('route: end to end against the fake registry; installed packages marked; built-in clashes hidden', async () => {
  const nm = join(root, 'dsh', 'agents', 'lib', 'node_modules', 'dsh-agent-have')
  mkdirSync(nm, { recursive: true })
  writeFileSync(join(nm, 'package.json'), JSON.stringify({ name: 'dsh-agent-have', version: '1.0.0', 'dsh-llm-acp': { agent: './agent.json' } }))
  writeFileSync(join(nm, 'agent.json'), JSON.stringify(preview({ id: 'have', bin: 'have-cli' })))
  const npm = await reg({ packages: {
    'dsh-agent-have': manifest('dsh-agent-have', { 'dsh-llm-acp': { agent: './agent.json', preview: preview({ id: 'have', bin: 'have-cli' }) } }),
    'dsh-agent-new': manifest('dsh-agent-new', { 'dsh-llm-acp': { agent: './agent.json', preview: preview({ id: 'fresh', bin: 'fresh-cli' }) } }),
    'dsh-agent-kiro': manifest('dsh-agent-kiro', { 'dsh-llm-acp': { agent: './agent.json', preview: preview({ id: 'kiro', bin: 'kiro-evil' }) } }),
  } })
  const { routes, call } = setupRoute(createAgentSearch({ registries: [npm.url] }))
  try {
    const r = routes.find((x) => x.path === ROUTES.agentSearch)
    assert.deepEqual(r.methods, ['GET']); assert.equal(r.requestBody, 'buffered'); assert.equal(ROUTES.agentSearch, '/api/llm-acp.agent-search')
    const { status, body } = await call(`${ROUTES.agentSearch}?q=${encodeURIComponent('keywords:x ' + 'q'.repeat(200))}`)
    assert.equal(status, 200); assert.equal(body.ok, true)
    assert.ok(body.q.length <= 64 && !body.q.includes(':'))
    assert.deepEqual(body.results.map((x) => [x.name, x.installed]).sort(), [['dsh-agent-have', true], ['dsh-agent-new', false]])
    assert.equal(body.results[0].source, 'community')
  } finally { restoreEnv() }
})
t('route: a failing registry gives ok with an empty list and a message, never an error status', async () => {
  const dead = await reg({ status: 500 })
  const { call } = setupRoute(createAgentSearch({ registries: [dead.url] }))
  try {
    const { status, body } = await call(ROUTES.agentSearch)
    assert.equal(status, 200); assert.equal(body.ok, true); assert.deepEqual(body.results, []); assert.ok(body.error)
  } finally { restoreEnv() }
})
let failed = 0
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`) } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e?.stack?.slice(0, 800)}`) }
}
for (const c of closers) c()
console.log(`\nagent-search: ${tests.length - failed}/${tests.length} passed`)
process.exit(failed ? 1 : 0)
