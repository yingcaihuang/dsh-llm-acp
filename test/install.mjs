// Offline tests for lib/install.js and POST /api/llm-acp.install — a fake npm executable, no network.
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CATALOG, catalogView } from '../lib/catalog.js'
import { clearLoginShellPath, loginShellPath, scan } from '../lib/discover.js'
import { OUTPUT_LIMIT, agentsBinDir, agentsDir, findNpm, installPlan, installing, packagesOf, runInstall, validPackage } from '../lib/install.js'
import { ROUTES, registerDashboardRoutes } from '../lib/dashboard-host.js'
const tests = []
const t = (name, fn) => tests.push([name, fn])
const posix = (name, fn) => (process.platform === 'win32' ? tests.push([`${name} (skipped on Windows)`, () => {}]) : t(name, fn))
const root = mkdtempSync(join(tmpdir(), 'llm-acp-install-'))
const fakeDir = join(root, 'fakebin')
const dshHome = join(root, 'dsh')
const prefix = join(dshHome, 'agents')
const argvLog = join(root, 'argv.log')
const modeFile = join(fakeDir, 'mode')
const mode = (m) => writeFileSync(modeFile, m)
const exe = (file, text) => { writeFileSync(file, text); chmodSync(file, 0o755) }
if (process.platform !== 'win32') {
  mkdirSync(fakeDir, { recursive: true })
  // The fake npm: logs its argv (and whether a secret leaked into its env), then acts out the mode in ./mode.
  exe(join(fakeDir, 'npm'), `#!/bin/sh
here="$(dirname "$0")"
printf '%s\\n' "$*" >> "${argvLog}"
printf 'secret=%s\\n' "$LLM_ACP_TEST_SECRET" >> "${argvLog}"
prefix=""
while [ $# -gt 0 ]; do if [ "$1" = "--prefix" ]; then prefix="$2"; fi; shift; done
case "$(cat "$here/mode")" in
  ok) mkdir -p "$prefix/bin"; printf '#!/bin/sh\\necho 1.2.3\\n' > "$prefix/bin/deveco"; chmod +x "$prefix/bin/deveco"; echo "added 1 package" ;;
  noop) echo "added 0 packages" ;;
  fail) echo "npm error code E404" >&2; echo "npm error 404 Not Found - GET https://registry.npmjs.org/@deveco%2fdeveco-code" >&2; exit 1 ;;
  slow) sleep 1; mkdir -p "$prefix/bin"; printf '#!/bin/sh\\necho 1.2.3\\n' > "$prefix/bin/deveco"; chmod +x "$prefix/bin/deveco"; echo done ;;
  hang) exec sleep 30 ;;
  big) i=0; while [ $i -lt 400 ]; do echo "npm http fetch GET 200 https://registry.npmjs.org/some-package-name-that-is-long-$i"; i=$((i+1)); done; exit 3 ;;
esac
`)
}
// A login shell that prints the PATH in ./loginpath, so no test starts the user's real shell.
if (process.platform !== 'win32') {
  exe(join(fakeDir, 'login-sh'), `#!/bin/sh\nprintf '\\n__DSH_PATH__%s\\n' "$(cat "${fakeDir}/loginpath")"\n`)
  writeFileSync(join(fakeDir, 'loginpath'), '/login-a')
}
const npmAt = () => findNpm([fakeDir], {})
const calls = () => (existsSync(argvLog) ? readFileSync(argvLog, 'utf8') : '')
const deveco = CATALOG.find((a) => a.id === 'deveco')

t('package names: only plain npm names pass, nothing that could be an option or a shell word', () => {
  for (const ok of ['@deveco/deveco-code', 'pi-acp', '@earendil-works/pi-coding-agent', 'a']) assert.equal(validPackage(ok), true, ok)
  for (const bad of ['', '-rf', '--prefix', 'pkg; rm -rf /', 'a b', '$(id)', '../x', 'A', 'a/b', '@a/b/c', 'x'.repeat(215), undefined, 5, '@a/-b/c']) assert.equal(validPackage(bad), false, String(bad))
  assert.deepEqual(packagesOf({ install: { npm: '@earendil-works/pi-coding-agent pi-acp' } }), ['@earendil-works/pi-coding-agent', 'pi-acp'])
  assert.throws(() => packagesOf({ install: { npm: 'ok --registry=http://evil' } }), /invalid/)
  assert.throws(() => packagesOf({ install: { manual: {} } }), /no npm/)
})
t('every shipped npm entry passes the install validation; only verified ones get a run command', () => {
  for (const a of CATALOG) if (a.install.npm) assert.ok(packagesOf(a).length > 0, a.id)
  const view = catalogView(CATALOG, [], { npm: true, env: { DSH_HOME: dshHome } })
  for (const v of view) {
    const a = CATALOG.find((x) => x.id === v.id)
    assert.equal(!!v.install.run, a.verified && !!a.install.npm, v.id)
  }
  assert.deepEqual(view.filter((v) => v.install.run).map((v) => v.id).sort(), ['codebuddy', 'codebuddy-code', 'deveco', 'opencode', 'pi', 'qoder'])
  for (const id of ['mcode', 'kilo', 'claude', 'codex', 'gemini']) assert.equal(view.find((v) => v.id === id).install.run, null, id)
  const d = view.find((v) => v.id === 'deveco').install.run
  assert.equal(d.prefix, prefix)
  assert.equal(d.command, `npm install -g --prefix ${prefix} --no-fund --no-audit @deveco/deveco-code`)
})
t('without npm the install button data is gone and the manual note stays', () => {
  const view = catalogView(CATALOG, [], { npm: false })
  assert.ok(view.every((v) => v.install.run === null))
  assert.equal(view.find((v) => v.id === 'deveco').install.needsNpm, true)
  assert.equal(view.find((v) => v.id === 'mcode').install.needsNpm, false)
  assert.ok(view.find((v) => v.id === 'opencode').install.manual)
  assert.equal(findNpm([join(root, 'nowhere')], {}), undefined)
  assert.equal(findNpm([], { platform: 'win32' }), undefined)
})
t('agents dir follows DSH_HOME and its bin dir is searched by scan', async () => {
  assert.equal(agentsDir({ DSH_HOME: '/d/' }), join('/d', 'agents'))
  assert.equal(agentsDir({ HOME: '/h' }), join('/h', '.dsh', 'agents'))
  assert.equal(agentsBinDir({ DSH_HOME: '/d' }, '/h', 'linux'), join('/d', 'agents', 'bin'))
  assert.equal(agentsBinDir({ DSH_HOME: '/d' }, '/h', 'win32'), join('/d', 'agents'))
  if (process.platform === 'win32') return
  const home = join(root, 'scanhome')
  const bin = join(home, 'agents', 'bin')
  mkdirSync(bin, { recursive: true })
  const opts = { env: { PATH: '', DSH_HOME: home }, home, loginPath: [], versions: false }
  const here = async () => (await scan(opts)).candidates.filter((c) => c.dir === bin).map((c) => c.bin)
  assert.deepEqual(await here(), [])
  exe(join(bin, 'deveco'), '#!/bin/sh\necho 1\n')
  assert.deepEqual(await here(), ['deveco'])
})
t('windows: npm is node.exe + npm-cli.js, never npm.cmd', () => {
  const dir = join(root, 'nodejs')
  mkdirSync(join(dir, 'node_modules', 'npm', 'bin'), { recursive: true })
  writeFileSync(join(dir, 'npm.cmd'), '@echo off\n')
  assert.equal(findNpm([dir], { platform: 'win32' }), undefined)
  writeFileSync(join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js'), '')
  assert.equal(findNpm([dir], { platform: 'win32' }), undefined, 'no node.exe')
  writeFileSync(join(dir, 'node.exe'), '')
  const n = findNpm([dir], { platform: 'win32' })
  assert.equal(n.command, join(dir, 'node.exe'))
  assert.deepEqual(n.args, [join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js')])
  const other = join(root, 'node-elsewhere')
  mkdirSync(other)
  writeFileSync(join(other, 'node.exe'), '')
  const dir2 = join(root, 'nodejs2')
  mkdirSync(join(dir2, 'node_modules', 'npm', 'bin'), { recursive: true })
  writeFileSync(join(dir2, 'node_modules', 'npm', 'bin', 'npm-cli.js'), '')
  assert.equal(findNpm([dir2], { platform: 'win32', nodeDirs: [other] }).command, join(other, 'node.exe'))
})
posix('invalid package name: refused before npm is started', async () => {
  const before = calls()
  for (const bad of [['-g'], ['ok', 'a;b'], [], 'pkg']) {
    const r = await runInstall({ packages: bad, prefix, npm: npmAt() })
    assert.equal(r.ok, false); assert.equal(r.invalid, true)
  }
  assert.equal(calls(), before)
})
posix('success: argv array with --prefix, no secrets in npm env, binary lands in the agents dir', async () => {
  process.env.LLM_ACP_TEST_SECRET = 'hunter2'
  mode('ok')
  const r = await runInstall({ packages: ['@deveco/deveco-code'], prefix, npm: npmAt() })
  delete process.env.LLM_ACP_TEST_SECRET
  assert.equal(r.ok, true)
  assert.match(r.output, /added 1 package/)
  const log = calls()
  assert.ok(log.includes(`install -g --prefix ${prefix} --no-fund --no-audit @deveco/deveco-code\n`), log)
  assert.ok(log.includes('secret=\n'), 'secret must not reach npm')
  assert.ok(existsSync(join(prefix, 'bin', 'deveco')))
  assert.equal(installing(), false)
})
posix('failure: raw npm output is returned, lock is released', async () => {
  mode('fail')
  const r = await runInstall({ packages: ['@deveco/deveco-code'], prefix, npm: npmAt() })
  assert.equal(r.ok, false)
  assert.equal(r.code, 1)
  assert.match(r.error, /code 1/)
  assert.match(r.output, /npm error 404 Not Found - GET https:\/\/registry\.npmjs\.org/)
  assert.equal(installing(), false)
})
posix('output is limited to its tail', async () => {
  mode('big')
  const r = await runInstall({ packages: ['pi-acp'], prefix, npm: npmAt() })
  assert.equal(r.ok, false)
  assert.ok(r.output.length < OUTPUT_LIMIT + 100, String(r.output.length))
  assert.match(r.output, /characters cut/)
  assert.match(r.output, /long-399$/)
})
posix('timeout: npm is stopped and the lock is released', async () => {
  mode('hang')
  const t0 = Date.now()
  const r = await runInstall({ packages: ['pi-acp'], prefix, npm: npmAt(), timeoutMs: 300 })
  assert.equal(r.ok, false)
  assert.equal(r.timedOut, true)
  assert.ok(Date.now() - t0 < 5000)
  assert.equal(installing(), false)
  mode('ok')
  assert.equal((await runInstall({ packages: ['pi-acp'], prefix, npm: npmAt() })).ok, true)
})
posix('concurrent installs: the second is refused while the first runs', async () => {
  mode('slow')
  const first = runInstall({ packages: ['pi-acp'], prefix, npm: npmAt() })
  assert.equal(installing(), true)
  const second = await runInstall({ packages: ['pi-acp'], prefix, npm: npmAt() })
  assert.equal(second.ok, false); assert.equal(second.busy, true)
  assert.equal((await first).ok, true)
  assert.equal(installing(), false)
})
// ── the route, end to end against the registered handler ──
const routeEnv = { HOME: process.env.HOME, PATH: process.env.PATH, DSH_HOME: process.env.DSH_HOME, SHELL: process.env.SHELL }
const setupRoute = () => {
  // A bare PATH and an empty HOME: whatever CLIs are installed on the machine running the tests stay invisible.
  process.env.PATH = `${fakeDir}:/usr/bin:/bin`
  process.env.HOME = join(root, 'home')
  mkdirSync(process.env.HOME, { recursive: true })
  process.env.DSH_HOME = dshHome
  process.env.SHELL = join(fakeDir, 'login-sh')
  const lines = []
  const ctx = { logger: { info: (...a) => lines.push(a.join(' ')), warn: (...a) => lines.push(a.join(' ')) }, effect() {}, get() { throw new Error('no connection') } }
  const { routes } = registerDashboardRoutes(ctx, { providers: new Map() })
  const call = async (path, body, method = 'POST') => {
    const route = routes.find((r) => r.path === path)
    const res = await route.fetch(new Request(`http://x${path}`, method === 'POST' ? { method, body: JSON.stringify(body) } : {}))
    return { status: res.status, body: await res.json() }
  }
  return { call, lines, route: routes.find((r) => r.path === ROUTES.install) }
}
const restoreEnv = () => { for (const [k, v] of Object.entries(routeEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v } }
const wipeInstalled = () => rmSync(prefix, { recursive: true, force: true })
posix('route: guarded like /add, POST only, refuses what the catalog does not allow', async () => {
  const { call, route } = setupRoute()
  try {
    assert.deepEqual(route.methods, ['POST'])
    assert.equal(route.requestBody, 'buffered')
    const before = calls()
    assert.equal((await call(ROUTES.install, { id: 'nope', confirm: true })).status, 400)
    assert.equal((await call(ROUTES.install, { confirm: true })).status, 400)
    assert.equal((await call(ROUTES.install, { id: 'mcode', confirm: true })).status, 400, 'unverified')
    assert.equal((await call(ROUTES.install, { id: 'kiro', confirm: true })).status, 400, 'manual only')
    assert.equal((await call(ROUTES.install, { id: 'deveco' })).status, 400, 'not confirmed')
    assert.equal((await call(ROUTES.install, { id: 'deveco', confirm: 'yes' })).status, 400, 'not confirmed')
    assert.equal((await call(ROUTES.install, { id: 'deveco', packages: ['evil'], confirm: false })).status, 400)
    assert.equal(calls(), before, 'npm never started')
  } finally { restoreEnv() }
})
posix('route: success installs, rescans and lists the binary; the login-shell PATH cache is dropped', async () => {
  wipeInstalled()
  writeFileSync(join(fakeDir, 'loginpath'), '/login-a')
  const { call, lines } = setupRoute()
  try {
    clearLoginShellPath()
    const cat = await call(ROUTES.catalog, undefined, 'GET')
    const d0 = cat.body.agents.find((a) => a.id === 'deveco')
    assert.equal(d0.state, 'not-installed')
    assert.equal(d0.install.run.command, `npm install -g --prefix ${prefix} --no-fund --no-audit @deveco/deveco-code`)
    assert.equal(cat.body.agents.find((a) => a.id === 'mcode').install.run, null)
    assert.deepEqual(await loginShellPath(), ['/login-a'])
    writeFileSync(join(fakeDir, 'loginpath'), '/login-b')
    assert.deepEqual(await loginShellPath(), ['/login-a'], 'cached')
    mode('ok')
    const r = await call(ROUTES.install, { id: 'deveco', confirm: true })
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.equal(r.body.ok, true)
    assert.equal(r.body.found, true)
    assert.equal(r.body.agents.find((a) => a.id === 'deveco').state, 'installed')
    assert.deepEqual(await loginShellPath(), ['/login-b'], 'cache cleared by the install')
    const after = await call(ROUTES.catalog, undefined, 'GET')
    assert.equal(after.body.agents.find((a) => a.id === 'deveco').state, 'installed')
    assert.ok(lines.some((l) => /install start/.test(l)) && lines.some((l) => /install done/.test(l)))
    assert.ok(!lines.some((l) => /hunter2|added 1 package/.test(l)), 'logs carry no npm output')
  } finally { restoreEnv(); clearLoginShellPath() }
})
posix('route: npm failure answers 500 with the raw npm output; nothing is claimed installed', async () => {
  wipeInstalled()
  const { call } = setupRoute()
  try {
    mode('fail')
    const r = await call(ROUTES.install, { id: 'deveco', confirm: true })
    assert.equal(r.status, 500)
    assert.equal(r.body.ok, false)
    assert.match(r.body.error, /npm exited with code 1/)
    assert.match(r.body.error, /npm error 404 Not Found/)
    mode('noop')
    const n = await call(ROUTES.install, { id: 'deveco', confirm: true })
    assert.equal(n.body.ok, true)
    assert.equal(n.body.found, false, 'npm succeeded but no binary appeared')
  } finally { restoreEnv() }
})
posix('route: a second install while one runs is 409', async () => {
  wipeInstalled()
  const { call } = setupRoute()
  try {
    mode('slow')
    const first = call(ROUTES.install, { id: 'deveco', confirm: true })
    await new Promise((r) => setTimeout(r, 400))
    const second = await call(ROUTES.install, { id: 'pi', confirm: true })
    assert.equal(second.status, 409)
    assert.match(second.body.error, /another install/)
    assert.equal((await first).body.ok, true)
  } finally { restoreEnv() }
})
let failed = 0
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`) } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e?.stack?.split('\n').slice(0, 4).join('\n     ')}`) }
}
rmSync(root, { recursive: true, force: true })
console.log(`\ninstall: ${tests.length - failed}/${tests.length} passed`)
process.exit(failed ? 1 : 0)
