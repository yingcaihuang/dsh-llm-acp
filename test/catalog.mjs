// Offline tests for lib/catalog.js and GET /api/llm-acp.catalog — no real CLI, no network.
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CATALOG, RECIPES, catalogView, installCommand, parseCatalog } from '../lib/catalog.js'
import { RECIPES as DISCOVER_RECIPES, scan } from '../lib/discover.js'
import { ROUTES, registerDashboardRoutes } from '../lib/dashboard-host.js'
const tests = []
const t = (name, fn) => tests.push([name, fn])
const posix = (name, fn) => (process.platform === 'win32' ? tests.push([`${name} (skipped on Windows)`, () => {}]) : t(name, fn))
const entry = (over = {}) => ({
  id: 'x', bin: 'x', displayName: 'X', args: [], description: { zh: '中', en: 'en' }, homepage: 'https://example.com',
  source: 'official', reviewed: true, verified: true, install: { manual: { zh: '手动', en: 'manual' } }, ...over,
})
const parse = (agents) => parseCatalog(JSON.stringify({ format: 1, agents }))
const NOT_FOUND = { loginPath: [], commonDirs: [], env: { PATH: '' }, versions: false }

t('shipped catalog loads and discover re-exports the same recipes', () => {
  assert.equal(CATALOG.length, 14)
  assert.equal(DISCOVER_RECIPES, RECIPES)
  assert.deepEqual(RECIPES.map((r) => r.id), CATALOG.map((a) => a.id))
  assert.deepEqual(RECIPES.filter((r) => !r.verified).map((r) => r.id).sort(), ['claude', 'codex', 'gemini', 'kilo', 'mcode'])
  for (const r of RECIPES) assert.deepEqual(Object.keys(r).filter((k) => ['description', 'homepage', 'install', 'source'].includes(k)), [], r.id)
})
t('every entry has what the panel shows: description, homepage, source, install info', () => {
  for (const a of CATALOG) {
    assert.ok(a.description.zh && a.description.en, a.id)
    assert.match(a.homepage, /^https:\/\//, a.id)
    assert.ok(a.install.npm || a.install.manual, a.id)
    assert.ok(['official', 'community'].includes(a.source), a.id)
  }
})
t('installCommand is only built from a validated npm package list', () => {
  assert.equal(installCommand(CATALOG.find((a) => a.id === 'gemini')), 'npm install -g @google/gemini-cli')
  assert.equal(installCommand(CATALOG.find((a) => a.id === 'kiro')), undefined)
})
t('validator rejects malformed entries', () => {
  assert.throws(() => parseCatalog('{"format":2,"agents":[]}'), /format: 1/)
  assert.throws(() => parse([entry({ bin: '../x' })]), /bare command/)
  assert.throws(() => parse([entry({ source: 'other' })]), /source/)
  assert.throws(() => parse([entry({ description: { zh: '中' } })]), /description/)
  assert.throws(() => parse([entry({ homepage: 'javascript:alert(1)' })]), /https/)
  assert.throws(() => parse([entry({ install: {} })]), /install needs/)
  assert.throws(() => parse([entry({ install: { npm: 'pkg; rm -rf /' } })]), /npm package/)
  assert.throws(() => parse([entry(), entry()]), /duplicate/)
  assert.equal(parse([entry({ install: { npm: '@a/b c' } })]).length, 1)
})
t('fresh machine: scan finds nothing and every entry is not-installed', async () => {
  const r = await scan(NOT_FOUND)
  assert.equal(r.candidates.length, 0)
  const view = catalogView(CATALOG, r.candidates)
  assert.equal(view.length, CATALOG.length)
  assert.ok(view.every((v) => v.state === 'not-installed' && v.configuredAs === undefined))
})
posix('state follows scan: installed, then configured', async () => {
  const root = mkdtempSync(join(tmpdir(), 'llm-acp-catalog-'))
  const bin = join(root, 'bin')
  mkdirSync(bin)
  writeFileSync(join(bin, 'kiro-cli'), '\x7fELF fake\n'); chmodSync(join(bin, 'kiro-cli'), 0o755)
  const stateOf = async (providers) => {
    const r = await scan({ ...NOT_FOUND, env: { PATH: bin }, providers })
    return Object.fromEntries(catalogView(CATALOG, r.candidates).map((v) => [v.id, v.state]))
  }
  const a = await stateOf(new Map())
  assert.equal(a.kiro, 'installed')
  assert.equal(a.gemini, 'not-installed')
  const b = await stateOf(new Map([['kiro', { id: 'kiro', command: join(bin, 'kiro-cli'), args: ['acp'] }]]))
  assert.equal(b.kiro, 'configured')
})
t('catalog route is guarded like the others and returns every agent', async () => {
  const ctx = { logger: {}, effect() {}, get() { throw new Error('no connection') } }
  const { routes } = registerDashboardRoutes(ctx, { providers: new Map() })
  const route = routes.find((r) => r.path === ROUTES.catalog)
  assert.deepEqual(route.methods, ['GET'])
  assert.equal(route.requestBody, 'buffered')
  const res = await route.fetch(new Request('http://x/api/llm-acp.catalog'))
  const body = await res.json()
  assert.equal(body.ok, true)
  assert.deepEqual(body.agents.map((a) => a.id), CATALOG.map((a) => a.id))
  assert.ok(body.agents.every((a) => ['not-installed', 'installed', 'configured'].includes(a.state)))
})
let failed = 0
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`) } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e?.stack?.split('\n').slice(0, 3).join('\n     ')}`) }
}
console.log(`\ncatalog: ${tests.length - failed}/${tests.length} passed`)
process.exit(failed ? 1 : 0)
