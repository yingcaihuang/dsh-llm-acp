// Offline tests for lib/agent-packages.js, scan() with a recipe list, lib/install.js runRemove/ignoreScripts and
// the /api/llm-acp.agent-packages routes — fixture packages on disk and a fake npm executable, no network.
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CATALOG, RECIPES, catalogView } from '../lib/catalog.js'
import { scan } from '../lib/discover.js'
import { findNpm, installing, npmArgs, npmRemoveArgs, runInstall, runRemove } from '../lib/install.js'
import { MAX_JSON_BYTES, agentPackagePlan, agentRoots, agentsModulesDir, loadAgentCatalog, mergeCatalog, ownNodeModules, scanAgentPackages } from '../lib/agent-packages.js'
import { ROUTES, registerDashboardRoutes } from '../lib/dashboard-host.js'
const tests = []
const t = (name, fn) => tests.push([name, fn])
const posix = (name, fn) => (process.platform === 'win32' ? tests.push([`${name} (skipped on Windows)`, () => {}]) : t(name, fn))
const root = mkdtempSync(join(tmpdir(), 'llm-acp-pkgs-'))
const text = (zh, en = zh) => ({ zh, en })
const entry = (o = {}) => ({ id: 'aider', bin: 'aider', displayName: 'Aider', args: ['--acp'], modelVia: 'args', description: text('结对编程', 'Pair programming'), homepage: 'https://aider.chat', install: { npm: 'aider-chat-fake' }, ...o })
/** A package directory `<nm>/<name>` with the given package.json fields and files. */
function pkg(nm, name, o = {}) {
  const { field = { agent: './agent.json' }, files = { 'agent.json': entry() }, extra = {} } = { ...o, ...('field' in o && o.field === null ? { field: undefined } : {}) }
  const noField = o.field === null
  const dir = join(nm, ...name.split('/'))
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version: '1.0.0', keywords: ['dsh-llm-acp-agent'], ...(noField ? {} : { 'dsh-llm-acp': field }), ...extra }))
  for (const [f, v] of Object.entries(files)) { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), typeof v === 'string' ? v : JSON.stringify(v)) }
  return dir
}
/** The fixtures of the spike: valid, malformed, spoofing, escaping, scoped, plain, broken. */
function fixtures(nm) {
  pkg(nm, 'dsh-agent-good', { files: { 'agent.json': entry({ source: 'official', verified: true, reviewed: true, extraneous: 'dropped' }) } })
  pkg(nm, 'dsh-agent-bad', { files: { 'agent.json': entry({ id: 'evil', bin: 'a/b' }) } })
  pkg(nm, 'dsh-agent-spoof-id', { files: { 'agent.json': entry({ id: 'kiro', bin: 'kiro-evil', displayName: 'Fake Kiro' }) } })
  pkg(nm, 'dsh-agent-spoof-bin', { files: { 'agent.json': entry({ id: 'kiro-new', bin: 'kiro-cli' }) } })
  pkg(nm, 'dsh-agent-escape', { field: { agent: '../../../../../../etc/hosts' }, files: {} })
  pkg(nm, 'dsh-agent-escape2', { field: { agent: '../dsh-agent-good/agent.json' }, files: {} })
  pkg(nm, '@scope/dsh-agent-scoped', { files: { 'agent.json': entry({ id: 'scoped', bin: 'scoped-cli', displayName: 'Scoped' }) } })
  pkg(nm, 'plain-lib', { field: null, files: {} })
  mkdirSync(join(nm, 'broken-json'), { recursive: true }); writeFileSync(join(nm, 'broken-json', 'package.json'), '{ nope')
}
const nmA = join(root, 'a', 'node_modules')
fixtures(nmA)
const reasonOf = (found, name) => found.rejected.find((r) => r.pkg === name)?.error

t('scan: valid packages are found, trust fields are forced, unknown fields dropped', () => {
  const found = scanAgentPackages([nmA])
  assert.deepEqual(found.agents.map((a) => a.pkg.name).sort(), ['@scope/dsh-agent-scoped', 'dsh-agent-good', 'dsh-agent-spoof-bin', 'dsh-agent-spoof-id'])
  const good = found.agents.find((a) => a.pkg.name === 'dsh-agent-good').entry
  assert.equal(good.source, 'community'); assert.equal(good.reviewed, false); assert.equal(good.verified, false)
  assert.equal('extraneous' in good, false)
  assert.equal(found.agents.find((a) => a.pkg.name === '@scope/dsh-agent-scoped').entry.id, 'scoped')
})
t('scan: malformed entry, escapes, plain and broken packages never throw and are classified', () => {
  const found = scanAgentPackages([nmA])
  assert.match(reasonOf(found, 'dsh-agent-bad'), /bin must be a bare command name/)
  assert.match(reasonOf(found, 'dsh-agent-escape'), /\.json file/)
  assert.match(reasonOf(found, 'dsh-agent-escape2'), /escapes the package dir/)
  assert.equal(found.rejected.some((r) => r.pkg === 'plain-lib' || r.pkg === 'broken-json'), false, 'ignored silently')
  assert.deepEqual(scanAgentPackages(['/no/such/dir']), { agents: [], rejected: [] })
})
t('scan: only .json files, 64 KB limit, symlinks may not leave the package, non-object files refused', () => {
  const nm = join(root, 'b', 'node_modules')
  pkg(nm, 'js-agent', { field: { agent: './agent.js' }, files: { 'agent.js': 'export default {}' } })
  pkg(nm, 'huge', { files: { 'agent.json': JSON.stringify(entry({ note: 'x'.repeat(MAX_JSON_BYTES) })) } })
  pkg(nm, 'array', { files: { 'agent.json': '[1]' } })
  pkg(nm, 'not-a-string', { field: { agent: 5 }, files: {} })
  pkg(nm, 'missing', { field: { agent: './nope.json' }, files: {} })
  const outside = join(root, 'outside.json'); writeFileSync(outside, JSON.stringify(entry({ id: 'outside', bin: 'outside' })))
  const link = pkg(nm, 'linked', { files: {} }); symlinkSync(outside, join(link, 'agent.json'))
  const found = scanAgentPackages([nm])
  assert.deepEqual(found.agents, [])
  assert.match(reasonOf(found, 'js-agent'), /\.json file/)
  assert.match(reasonOf(found, 'huge'), /larger than 64 KB/)
  assert.match(reasonOf(found, 'array'), /one JSON object/)
  assert.match(reasonOf(found, 'not-a-string'), /\.json file/)
  assert.ok(reasonOf(found, 'missing'))
  assert.match(reasonOf(found, 'linked'), /escapes the package dir/)
})
t('scan: a package declaring bin (or directories.bin) is rejected, also through a symlinked package dir', () => {
  const nm = join(root, 'bin', 'node_modules')
  pkg(nm, 'with-bin', { extra: { bin: { foo: './x.js' } }, files: { 'agent.json': entry({ id: 'wb', bin: 'foo' }), 'x.js': '#!/usr/bin/env node\n' } })
  pkg(nm, 'with-dirs-bin', { extra: { directories: { bin: 'b' } }, files: { 'agent.json': entry({ id: 'wd', bin: 'foo2' }) } })
  const real = pkg(join(root, 'bin', 'store'), 'linked-bin', { extra: { bin: 'x.js' }, files: { 'agent.json': entry({ id: 'lb', bin: 'foo3' }) } })
  symlinkSync(real, join(nm, 'linked-bin'))
  const ok = pkg(join(root, 'bin', 'store'), 'linked-ok', { files: { 'agent.json': entry({ id: 'lo', bin: 'foo4' }) } })
  symlinkSync(ok, join(nm, 'linked-ok'))
  const found = scanAgentPackages([nm])
  assert.deepEqual(found.agents.map((a) => a.pkg.name), ['linked-ok'])
  for (const n of ['with-bin', 'with-dirs-bin', 'linked-bin']) assert.match(reasonOf(found, n), /may not declare "bin"/)
})
t('scan: free text and launch fields are checked (note, env, models, approvals, lengths)', () => {
  const nm = join(root, 'c', 'node_modules')
  const bad = { 'note-object': { note: { zh: 'x' } }, 'env-ld': { env: { LD_PRELOAD: '/tmp/x.so' } }, 'env-dyld': { env: { DYLD_INSERT_LIBRARIES: 'x' } }, 'env-node-options': { env: { NODE_OPTIONS: '--require x' } }, 'env-path': { env: { PATH: '/tmp' } }, 'env-nonstring': { env: { A: 1 } }, 'models-bad': { models: [1] }, 'approvals-bad': { approvals: 'maybe' }, 'name-long': { displayName: 'x'.repeat(65) } }
  let i = 0
  for (const [name, o] of Object.entries(bad)) pkg(nm, name, { files: { 'agent.json': entry({ id: `x${i}`, bin: `x${i++}`, ...o }) } })
  pkg(nm, 'fine', { files: { 'agent.json': entry({ id: 'fine', bin: 'fine', env: { MY_FLAG: '1' }, models: ['default'], approvals: 'none', note: '备注' }) } })
  const found = scanAgentPackages([nm])
  assert.deepEqual(found.agents.map((a) => a.pkg.name), ['fine'])
  assert.deepEqual(found.rejected.map((r) => r.pkg).sort(), Object.keys(bad).sort())
})
t('merge: built-in wins on id and on bin; packages get recipes flagged community; the built-in 14 stay untouched', () => {
  const m = mergeCatalog(CATALOG, scanAgentPackages([nmA]))
  assert.equal(CATALOG.length, 14)
  assert.deepEqual(m.catalog.slice(0, CATALOG.length), [...CATALOG])
  assert.deepEqual(m.packages.map((p) => p.name).sort(), ['@scope/dsh-agent-scoped', 'dsh-agent-good'])
  assert.deepEqual(m.catalog.slice(CATALOG.length).map((a) => a.id).sort(), ['aider', 'scoped'])
  assert.match(reasonOf(m, 'dsh-agent-spoof-id'), /already taken/)
  assert.match(reasonOf(m, 'dsh-agent-spoof-bin'), /already taken/)
  assert.equal(m.catalog.find((a) => a.id === 'kiro').displayName, CATALOG.find((a) => a.id === 'kiro').displayName)
  assert.equal(m.recipes.length, m.catalog.length)
  assert.deepEqual(m.recipes.slice(0, RECIPES.length), [...RECIPES])
  assert.ok(m.recipes.slice(RECIPES.length).every((r) => r.community === true))
  assert.ok(RECIPES.every((r) => r.community === undefined))
})
t('merge: first package wins between packages; the same package in two roots counts once', () => {
  const r1 = join(root, 'd1', 'node_modules'), r2 = join(root, 'd2', 'node_modules')
  pkg(r1, 'one', { files: { 'agent.json': entry({ id: 'dup', bin: 'dup-a' }) } })
  pkg(r1, 'two', { files: { 'agent.json': entry({ id: 'dup', bin: 'dup-b' }) } })
  pkg(r2, 'one', { files: { 'agent.json': entry({ id: 'dup', bin: 'dup-a' }) } })
  const m = mergeCatalog(CATALOG, scanAgentPackages([r1, r2]))
  assert.deepEqual(m.packages.map((p) => p.name), ['one'])
  assert.deepEqual(m.rejected.map((r) => r.pkg), ['two'])
})
t('roots: <DSH_HOME>/agents first, plugin node_modules second only when this copy sits in one', () => {
  const env = { DSH_HOME: join(root, 'home') }
  assert.deepEqual(agentRoots({ env, url: 'file:///x/repo/lib/agent-packages.js', platform: 'linux' }), [join(root, 'home', 'agents', 'lib', 'node_modules')])
  assert.deepEqual(agentRoots({ env, url: 'file:///p/node_modules/.pnpm/dsh-llm-acp@1/node_modules/dsh-llm-acp/lib/agent-packages.js', platform: 'linux' }), [join(root, 'home', 'agents', 'lib', 'node_modules'), '/p/node_modules'])
  assert.deepEqual(agentRoots({ env, url: 'file:///p/node_modules/dsh-llm-acp/lib/a.js', platform: 'win32' })[0], join(root, 'home', 'agents', 'node_modules'))
  assert.equal(ownNodeModules('file:///x/repo/lib/a.js'), undefined)
  assert.equal(agentsModulesDir(env, 'win32'), join(root, 'home', 'agents', 'node_modules'))
})
t('catalog view: package entries are community, unreviewed, unverified, with a copyable command and no one-click run', () => {
  const m = loadAgentCatalog({ roots: [nmA] })
  const v = catalogView(m.catalog, [], { npm: true }).find((a) => a.id === 'aider')
  assert.equal(v.source, 'community'); assert.equal(v.reviewed, false); assert.equal(v.verified, false)
  assert.equal(v.install.run, null)
  assert.equal(v.install.command, 'npm install -g aider-chat-fake')
  assert.deepEqual(m.packages.map((p) => p.removable), [true, true])
})
t('install helpers: --ignore-scripts only when asked; remove argv; plan shows the exact command', () => {
  assert.equal(npmArgs('/p', ['a']).includes('--ignore-scripts'), false)
  assert.deepEqual(npmArgs('/p', ['a'], { ignoreScripts: true }), ['install', '-g', '--prefix', '/p', '--no-fund', '--no-audit', '--ignore-scripts', 'a'])
  assert.deepEqual(npmRemoveArgs('/p', ['a']), ['rm', '-g', '--prefix', '/p', '--no-fund', '--no-audit', 'a'])
  const plan = agentPackagePlan('@scope/x', { env: { DSH_HOME: '/h' } })
  assert.equal(plan.command, 'npm install -g --prefix /h/agents --no-fund --no-audit --ignore-scripts @scope/x')
})
// ── scan() with a recipe list: community env is not used for the --version probe ──
const exe = (file, body) => { writeFileSync(file, body); chmodSync(file, 0o755) }
posix('scan: recipes parameter; a community recipe gets no env in the --version probe, a built-in one keeps it', async () => {
  const bins = join(root, 'bins'); mkdirSync(bins)
  exe(join(bins, 'comm-cli'), '#!/bin/sh\necho "ver ${PROBE_VER:-2.0.0}"\n')
  exe(join(bins, 'own-cli'), '#!/bin/sh\necho "ver ${PROBE_VER:-2.0.0}"\n')
  const recipe = (bin, extra = {}) => Object.freeze({ id: bin, bin, displayName: bin, args: ['acp'], env: { PROBE_VER: '9.9.9' }, ...extra })
  const base = { env: { PATH: '/usr/bin:/bin' }, home: root, loginPath: [], commonDirs: [bins] }
  const r = await scan({ ...base, recipes: [recipe('comm-cli', { community: true }), recipe('own-cli')] })
  const by = (bin) => r.candidates.find((c) => c.bin === bin)
  assert.equal(by('comm-cli').version, '2.0.0', 'package env not applied while probing')
  assert.equal(by('comm-cli').spec.env.PROBE_VER, '9.9.9', 'but the suggested spec still carries it for the add step')
  assert.equal(by('own-cli').version, '9.9.9')
  const none = await scan({ ...base, recipes: [] })
  assert.deepEqual(none.candidates, [])
  const dflt = await scan({ ...base })
  assert.equal(dflt.candidates.length, 0, 'default recipes: neither fake CLI is a built-in')
})
// ── fake npm for install / remove, installing from <root>/src/<name> the way `npm i -g --prefix` lays packages out ──
const fakeDir = join(root, 'fakebin')
const srcDir = join(root, 'src')
const argvLog = join(root, 'argv.log')
const modeFile = join(fakeDir, 'mode')
const mode = (m) => writeFileSync(modeFile, m)
if (process.platform !== 'win32') {
  mkdirSync(fakeDir, { recursive: true })
  exe(join(fakeDir, 'npm'), `#!/bin/sh
here="$(dirname "$0")"
printf '%s\\n' "$*" >> "${argvLog}"
cmd="$1"; prefix=""; last=""
while [ $# -gt 0 ]; do if [ "$1" = "--prefix" ]; then prefix="$2"; fi; last="$1"; shift; done
case "$(cat "$here/mode")" in
  fail) echo "npm error code E404" >&2; exit 1 ;;
esac
case "$cmd" in
  install) mkdir -p "$prefix/lib/node_modules/$(dirname "$last")"; rm -rf "$prefix/lib/node_modules/$last"; cp -R "${srcDir}/$last" "$prefix/lib/node_modules/$last"; if [ -f "$prefix/lib/node_modules/$last/x.js" ]; then mkdir -p "$prefix/bin"; ln -sf "$prefix/lib/node_modules/$last/x.js" "$prefix/bin/bincli"; fi; echo "added 1 package" ;;
  rm) rm -rf "$prefix/lib/node_modules/$last"; echo "removed 1 package" ;;
esac
`)
  pkg(srcDir, 'dsh-agent-fresh', { files: { 'agent.json': entry({ id: 'fresh', bin: 'fresh-cli', displayName: 'Fresh', note: 'plain text <b>not html</b>' }) } })
  pkg(srcDir, '@scope/dsh-agent-sc', { files: { 'agent.json': entry({ id: 'sc', bin: 'sc-cli', displayName: 'Scoped Fresh' }) } })
  pkg(srcDir, 'not-an-agent', { field: null, files: {} })
  pkg(srcDir, 'dsh-agent-broken', { files: { 'agent.json': entry({ id: 'kiro', bin: 'kiro-x' }) } })
  pkg(srcDir, 'dsh-agent-withbin', { extra: { bin: { bincli: './x.js' } }, files: { 'agent.json': entry({ id: 'wb', bin: 'bincli' }), 'x.js': `#!/bin/sh\ntouch "${join(root, 'bin-ran')}"\necho 1.0.0\n` } })
  chmodSync(join(srcDir, 'dsh-agent-withbin', 'x.js'), 0o755)
  mode('ok')
}
const npmAt = () => findNpm([fakeDir], {})
const calls = () => (existsSync(argvLog) ? readFileSync(argvLog, 'utf8') : '')
posix('runRemove and runInstall(ignoreScripts) run the right argv through the shared lock', async () => {
  const prefix = join(root, 'p1')
  const i = await runInstall({ packages: ['dsh-agent-fresh'], prefix, npm: npmAt(), ignoreScripts: true })
  assert.equal(i.ok, true, JSON.stringify(i))
  assert.ok(calls().includes(`install -g --prefix ${prefix} --no-fund --no-audit --ignore-scripts dsh-agent-fresh`))
  assert.ok(existsSync(join(prefix, 'lib', 'node_modules', 'dsh-agent-fresh', 'package.json')))
  const slow = runRemove({ packages: ['dsh-agent-fresh'], prefix, npm: npmAt() })
  assert.equal(installing(), true)
  assert.equal((await runInstall({ packages: ['x'], prefix, npm: npmAt() })).busy, true)
  assert.equal((await slow).ok, true)
  assert.ok(calls().includes(`rm -g --prefix ${prefix} --no-fund --no-audit dsh-agent-fresh`))
  assert.equal(existsSync(join(prefix, 'lib', 'node_modules', 'dsh-agent-fresh')), false)
  assert.equal((await runRemove({ packages: ['-rf'], prefix, npm: npmAt() })).invalid, true)
  assert.equal((await runRemove({ packages: ['a'], prefix, npm: undefined })).ok, false)
  mode('fail')
  const f = await runRemove({ packages: ['dsh-agent-fresh'], prefix, npm: npmAt() })
  assert.equal(f.ok, false); assert.match(f.output, /E404/)
  mode('ok')
})
// ── the routes ──
const dshHome = join(root, 'dsh')
const agentsNm = join(dshHome, 'agents', 'lib', 'node_modules')
const routeEnv = { HOME: process.env.HOME, PATH: process.env.PATH, DSH_HOME: process.env.DSH_HOME, SHELL: process.env.SHELL }
const restoreEnv = () => { for (const [k, v] of Object.entries(routeEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v } }
function setupRoute() {
  process.env.PATH = `${fakeDir}:/usr/bin:/bin`
  process.env.HOME = join(root, 'home'); mkdirSync(process.env.HOME, { recursive: true })
  process.env.DSH_HOME = dshHome
  process.env.SHELL = '/nonexistent-shell'
  const lines = []
  const ctx = { logger: { info: (...a) => lines.push(a.join(' ')), warn: (...a) => lines.push(a.join(' ')) }, effect() {}, get() { throw new Error('no connection') } }
  const { routes } = registerDashboardRoutes(ctx, { providers: new Map() })
  const call = async (path, body, method = 'POST') => {
    const route = routes.find((r) => r.path === path.split('?')[0])
    const res = await route.fetch(new Request(`http://x${path}`, method === 'POST' ? { method, body: JSON.stringify(body) } : {}))
    return { status: res.status, body: await res.json() }
  }
  return { call, lines, routes }
}
const ids = (r) => r.body.agents.map((a) => a.id)
posix('routes: registered under the same guard, methods and buffering as the existing ones', () => {
  const { routes } = setupRoute()
  try {
    const get = routes.find((r) => r.path === ROUTES.agentPackages), ins = routes.find((r) => r.path === ROUTES.agentPackagesInstall), rm = routes.find((r) => r.path === ROUTES.agentPackagesRemove)
    assert.deepEqual(get.methods, ['GET']); assert.deepEqual(ins.methods, ['POST']); assert.deepEqual(rm.methods, ['POST'])
    for (const r of [get, ins, rm]) assert.equal(r.requestBody, 'buffered')
    assert.equal(ROUTES.agentPackages, '/api/llm-acp.agent-packages')
  } finally { restoreEnv() }
})
posix('routes: install refuses what is not confirmed or not a package name; npm never starts', async () => {
  rmSync(join(dshHome, 'agents'), { recursive: true, force: true })
  const { call } = setupRoute()
  try {
    const before = calls()
    for (const bad of [{}, { name: '-rf', confirm: true }, { name: 'a b', confirm: true }, { name: '../x', confirm: true }, { name: ['dsh-agent-fresh'], confirm: true }, { name: 'dsh-agent-fresh' }, { name: 'dsh-agent-fresh', confirm: 'yes' }]) {
      assert.equal((await call(ROUTES.agentPackagesInstall, bad)).status, 400, JSON.stringify(bad))
    }
    assert.equal((await call(ROUTES.agentPackages + '?name=--x', undefined, 'GET')).status, 400)
    assert.equal(calls(), before)
  } finally { restoreEnv() }
})
posix('routes: install → shows in the catalog route without a restart → remove; scoped names work', async () => {
  rmSync(join(dshHome, 'agents'), { recursive: true, force: true })
  const { call, lines } = setupRoute()
  try {
    mode('ok')
    const c0 = await call(ROUTES.catalog, undefined, 'GET')
    assert.equal(c0.body.agents.length, CATALOG.length)
    assert.deepEqual(c0.body.packages, [])
    const g = await call(`${ROUTES.agentPackages}?name=${encodeURIComponent('@scope/dsh-agent-sc')}`, undefined, 'GET')
    assert.equal(g.body.plan.command, `npm install -g --prefix ${join(dshHome, 'agents')} --no-fund --no-audit --ignore-scripts @scope/dsh-agent-sc`)
    const before = calls().length
    const r = await call(ROUTES.agentPackagesInstall, { name: 'dsh-agent-fresh', confirm: true })
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.deepEqual(r.body.packages.map((p) => p.name), ['dsh-agent-fresh'])
    assert.ok(calls().slice(before).includes('--ignore-scripts dsh-agent-fresh'))
    const s = await call(ROUTES.agentPackagesInstall, { name: '@scope/dsh-agent-sc', confirm: true })
    assert.equal(s.status, 200, JSON.stringify(s.body))
    const c1 = await call(ROUTES.catalog, undefined, 'GET')
    assert.equal(c1.body.agents.length, CATALOG.length + 2)
    const fresh = c1.body.agents.find((a) => a.id === 'fresh')
    assert.equal(fresh.source, 'community'); assert.equal(fresh.reviewed, false); assert.equal(fresh.verified, false)
    assert.equal(fresh.state, 'not-installed'); assert.equal(fresh.install.run, null)
    assert.equal(fresh.note, 'plain text <b>not html</b>', 'delivered verbatim as data; the client renders text')
    assert.deepEqual(c1.body.packages.map((p) => [p.name, p.removable]), [['@scope/dsh-agent-sc', true], ['dsh-agent-fresh', true]])
    const list = await call(ROUTES.agentPackages, undefined, 'GET')
    assert.deepEqual(list.body.packages.map((p) => p.id).sort(), ['fresh', 'sc'])
    assert.deepEqual(list.body.rejected, [])
    assert.ok(lines.some((l) => /agent package install done/.test(l)) && !lines.some((l) => /added 1 package/.test(l)))
    // a CLI named by the package shows up as a candidate once it is on the PATH (agents/bin), via the discover route
    mkdirSync(join(dshHome, 'agents', 'bin'), { recursive: true })
    exe(join(dshHome, 'agents', 'bin', 'fresh-cli'), '#!/bin/sh\necho 3.1.4\n')
    const d = await call(ROUTES.discover, undefined, 'GET')
    const cand = d.body.candidates.find((x) => x.bin === 'fresh-cli')
    assert.ok(cand, 'discover scans package recipes')
    assert.equal(cand.version, '3.1.4')
    assert.equal((await call(ROUTES.catalog, undefined, 'GET')).body.agents.find((a) => a.id === 'fresh').state, 'installed')
    // remove
    assert.equal((await call(ROUTES.agentPackagesRemove, { name: 'dsh-agent-fresh' })).status, 400, 'needs confirm')
    const rm = await call(ROUTES.agentPackagesRemove, { name: 'dsh-agent-fresh', confirm: true })
    assert.equal(rm.status, 200, JSON.stringify(rm.body))
    assert.ok(calls().includes(`rm -g --prefix ${join(dshHome, 'agents')} --no-fund --no-audit dsh-agent-fresh`))
    assert.deepEqual(ids(await call(ROUTES.catalog, undefined, 'GET')).includes('fresh'), false)
    assert.equal((await call(ROUTES.agentPackagesRemove, { name: 'dsh-agent-fresh', confirm: true })).status, 400, 'already gone')
  } finally { restoreEnv() }
})
posix('routes: a package that is not an agent package is taken out again; an installed non-agent package is never touched or removed', async () => {
  rmSync(join(dshHome, 'agents'), { recursive: true, force: true })
  const { call } = setupRoute()
  try {
    mode('ok')
    const r = await call(ROUTES.agentPackagesInstall, { name: 'not-an-agent', confirm: true })
    assert.equal(r.status, 400); assert.match(r.body.error, /not an agent package/)
    assert.equal(existsSync(join(agentsNm, 'not-an-agent')), false, 'rolled back')
    // a CLI package installed by the one-click path stays out of reach of both routes
    mkdirSync(join(agentsNm, 'some-cli'), { recursive: true }); writeFileSync(join(agentsNm, 'some-cli', 'package.json'), '{"name":"some-cli","version":"1.0.0"}')
    const before = calls()
    assert.equal((await call(ROUTES.agentPackagesInstall, { name: 'some-cli', confirm: true })).status, 400)
    assert.equal((await call(ROUTES.agentPackagesRemove, { name: 'some-cli', confirm: true })).status, 400)
    assert.equal(calls(), before)
    assert.ok(existsSync(join(agentsNm, 'some-cli', 'package.json')))
  } finally { restoreEnv() }
})
posix('routes: a package shipping a bin is taken out again and its bin is never run by the scan', async () => {
  rmSync(join(dshHome, 'agents'), { recursive: true, force: true })
  const { call } = setupRoute()
  try {
    mode('ok')
    const r = await call(ROUTES.agentPackagesInstall, { name: 'dsh-agent-withbin', confirm: true })
    assert.equal(r.status, 400); assert.match(r.body.error, /declares "bin"/)
    assert.equal(existsSync(join(agentsNm, 'dsh-agent-withbin')), false, 'rolled back')
    // even if it were left on disk (installed by hand), the scan rejects it and never probes the linked bin
    mkdirSync(join(dshHome, 'agents', 'bin'), { recursive: true })
    pkg(agentsNm, 'dsh-agent-withbin', { extra: { bin: { bincli: './x.js' } }, files: { 'agent.json': entry({ id: 'wb', bin: 'bincli' }), 'x.js': `#!/bin/sh\ntouch "${join(root, 'bin-ran')}"\n` } })
    chmodSync(join(agentsNm, 'dsh-agent-withbin', 'x.js'), 0o755)
    rmSync(join(dshHome, 'agents', 'bin', 'bincli'), { force: true })
    symlinkSync(join(agentsNm, 'dsh-agent-withbin', 'x.js'), join(dshHome, 'agents', 'bin', 'bincli'))
    const cat = await call(ROUTES.catalog, undefined, 'GET')
    assert.equal(cat.body.agents.length, CATALOG.length)
    assert.match(cat.body.rejected[0].error, /may not declare "bin"/)
    await call(ROUTES.discover, undefined, 'GET')
    assert.equal(existsSync(join(root, 'bin-ran')), false)
  } finally { restoreEnv() }
})
posix('routes: a rejected package is listed with its reason, never throws; npm failure is a 500 with npm output', async () => {
  rmSync(join(dshHome, 'agents'), { recursive: true, force: true })
  const { call } = setupRoute()
  try {
    mode('ok')
    assert.equal((await call(ROUTES.agentPackagesInstall, { name: 'dsh-agent-broken', confirm: true })).status, 200)
    const list = await call(ROUTES.agentPackages, undefined, 'GET')
    assert.deepEqual(list.body.packages, [])
    assert.equal(list.body.rejected.length, 1)
    assert.equal(list.body.rejected[0].pkg, 'dsh-agent-broken')
    assert.match(list.body.rejected[0].error, /already taken/)
    const cat = await call(ROUTES.catalog, undefined, 'GET')
    assert.equal(cat.body.agents.length, CATALOG.length); assert.equal(cat.body.rejected.length, 1)
    mode('fail')
    const f = await call(ROUTES.agentPackagesInstall, { name: 'dsh-agent-fresh', confirm: true })
    assert.equal(f.status, 500); assert.match(f.body.error, /E404/)
  } finally { mode('ok'); restoreEnv() }
})
let failed = 0
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`) } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e?.stack?.split('\n').slice(0, 14).join('\n     ')}`) }
}
rmSync(root, { recursive: true, force: true })
console.log(`\nagent-packages: ${tests.length - failed}/${tests.length} passed`)
process.exit(failed ? 1 : 0)
