// test/picker.mjs — rail model picker: hand-added models (lib/prefs.js extraModels + adapter
// listModels) and the picker's pure helpers in client.js (rate split, tags, typed id, order, favourites).
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPrefs, normalizePrefs, MODEL_ID_RE } from '../lib/prefs.js'
import { createAcpAdapter } from '../lib/adapter.js'
import { resolveProviders } from '../lib/config.js'

const SRC = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const stubReact = new Proxy({
  createElement: (type, props, ...kids) => ({ type, props, kids }), Fragment: 'frag', Component: class {},
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}], useEffect: () => {}, useCallback: (f) => f, useRef: (v) => ({ current: v }), useMemo: (f) => f(),
}, { get: (t, k) => (k in t ? t[k] : () => undefined) })
function loadClient(seed = {}) {
  const mem = { ...seed }
  const store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v) }, removeItem: (k) => { delete mem[k] } }
  let plugin
  globalThis.window = { __ModuleLoader__: { load: (m) => { plugin = m.factory((n) => (n === 'react' ? stubReact : {})) } }, localStorage: store }
  globalThis.localStorage = store
  new Function('window', SRC)(globalThis.window)
  return { p: plugin?.default ?? plugin, mem }
}

const root = mkdtempSync(join(tmpdir(), 'llm-acp-picker-'))
const tests = []
const t = (name, fn) => tests.push([name, fn])

t('prefs: extraModels normalised (dedup, sorted, bad ids dropped, empty lists dropped)', () => {
  const n = normalizePrefs({ extraModels: { kiro: ['b', 'a', 'a', '', 'has space', 42], empty: [], bad: 'x' } })
  assert.deepEqual(n.extraModels, { kiro: ['a', 'b'] })
  assert.deepEqual(normalizePrefs({}).extraModels, {})
  assert.ok(MODEL_ID_RE.test('claude-sonnet-4.5') && MODEL_ID_RE.test('deepseek/DeepSeek-V4') && MODEL_ID_RE.test('gpt-5@2026:low'))
  assert.ok(!MODEL_ID_RE.test('-x') && !MODEL_ID_RE.test('a b') && !MODEL_ID_RE.test('x'.repeat(129)))
})

t('prefs: extraModels persists and reloads from the file', () => {
  const file = join(root, 'prefs.json')
  const a = createPrefs({ file })
  a.update((c) => { c.extraModels = { kiro: ['m9'] }; return c })
  assert.deepEqual(createPrefs({ file }).extraModels('kiro'), ['m9'])
  assert.deepEqual(createPrefs({ file }).extraModels('other'), [])
})

function adapterWith(prefs) {
  const providers = resolveProviders({ providers: { kiro: { command: process.execPath, args: ['-e', ''], models: ['m1', 'm2'] } } })
  return createAcpAdapter({ Base: class {}, providers: () => providers, resolveCwd: async () => root, stateFile: '', modelsFile: '', prefs, logger: { info() {}, warn() {}, error() {} } })
}

t('adapter: listModels appends hand-added ids, skips ones the list already has, hides disabled', async () => {
  const prefs = createPrefs({ file: undefined })
  const ad = adapterWith(prefs)
  const before = (await ad.listModels('kiro')).map((m) => m.id)
  prefs.update((c) => { c.extraModels = { kiro: ['m2', 'x-new'] }; return c })
  const after = await ad.listModels('kiro')
  assert.deepEqual(after.map((m) => m.id), [...before, 'x-new'])
  assert.ok(after.every((m) => !('extra' in m) && !('rate' in m)), 'host entries carry no console metadata')
  const cat = await ad.catalogWithExtras('kiro')
  assert.equal(cat.find((m) => m.id === 'x-new')?.extra, true)
  prefs.update((c) => { c.disabledModels = { kiro: ['x-new'] }; return c })
  assert.ok(!(await ad.listModels('kiro')).some((m) => m.id === 'x-new'))
  await ad.dispose?.()
})

t('client: mpSplitRate splits the " · 0.50x" suffix only', () => {
  const { p } = loadClient()
  assert.deepEqual(p.mpSplitRate('glm-5 · 0.50x'), { name: 'glm-5', rate: 0.5 })
  assert.deepEqual(p.mpSplitRate('Free · 0x'), { name: 'Free', rate: 0 })
  assert.deepEqual(p.mpSplitRate('GPT 5x'), { name: 'GPT 5x', rate: undefined })
  assert.deepEqual(p.mpSplitRate(undefined), { name: '', rate: undefined })
})

t('client: mpTags — badge, rate from name or description, context window', () => {
  const { p } = loadClient()
  const txt = (m) => p.mpTags(m, (x) => (typeof x === 'string' ? x : x.zh)).map((x) => x.text)
  assert.deepEqual(txt({ name: 'glm-5 · 0.50x' }), ['0.5×'])
  assert.deepEqual(txt({ name: 'q · 0.00x' }), ['免费'])
  assert.deepEqual(txt({ name: 'Auto', description: 'Reasoning · 1M context · 0.80x Credit' }), ['0.8×', '1M'])
  assert.deepEqual(txt({ name: 'm', description: 'x0.29 credits' }), ['0.29×'])
  assert.deepEqual(txt({ name: 'm', badge: { text: { zh: '新', en: 'New' }, tone: 'brand' } }), ['新'])
  assert.deepEqual(txt({ name: 'Plain' }), [])
})

t('client: mpParseTyped needs both sides of the first slash', () => {
  const { p } = loadClient()
  assert.deepEqual(p.mpParseTyped(' kiro/glm-5 '), { provider: 'kiro', model: 'glm-5' })
  assert.deepEqual(p.mpParseTyped('pi/deepseek/V4'), { provider: 'pi', model: 'deepseek/V4' })
  for (const s of ['glm', '/glm', 'kiro/', '', undefined]) assert.equal(p.mpParseTyped(s), null)
})

t('client: mpOrder puts DeepSeek account, DeepSeek first, keeps the rest in order', () => {
  const { p } = loadClient()
  const ids = p.mpOrder([{ id: 'kiro' }, { id: 'deepseek' }, { id: 'pi' }, { id: 'deepseek-account' }]).map((g) => g.id)
  assert.deepEqual(ids, ['deepseek-account', 'deepseek', 'kiro', 'pi'])
})

t('client: favourites toggle and persist in localStorage', () => {
  const { p, mem } = loadClient({ 'dsh-llm-acp.pickerFav.v1': '["kiro/a"]' })
  assert.deepEqual(p.favStore.get(), ['kiro/a'])
  p.toggleFav('pi/b')
  assert.deepEqual(JSON.parse(mem[p.FAV_KEY]), ['kiro/a', 'pi/b'])
  p.toggleFav('kiro/a')
  assert.deepEqual(p.favStore.get(), ['pi/b'])
  const bad = loadClient({ 'dsh-llm-acp.pickerFav.v1': '{oops' })
  assert.deepEqual(bad.p.favStore.get(), [])
})

t('client: vendor logos — models by id/name, providers by tool name then family, unknown ⇒ null', () => {
  const { p } = loadClient()
  const mv = (id, name = id) => p.mpModelVendor({ id, name })
  assert.equal(mv('claude-sonnet-4.5', 'claude-sonnet-4.5 · 1.30x'), 'claude')
  assert.equal(mv('glm-5', 'glm-5 · 0.50x'), 'zhipu')
  assert.equal(mv('minimax-m2.1'), 'minimax')
  assert.equal(mv('qwen3-coder-next'), 'qwen')
  assert.equal(mv('deepseek-3.2'), 'deepseek')
  assert.equal(mv('gpt-5.6-sol', 'GPT-5.6 Sol'), 'openai')
  assert.equal(mv('gemini-4-argon'), 'gemini')
  assert.equal(mv('grok-4.7'), 'grok')
  assert.equal(mv('kimi-k3'), 'kimi')
  assert.equal(mv('hunyuan-t2'), 'hunyuan')
  assert.equal(mv('qmodel_latest', 'Qwen4-Max'), 'qwen')
  assert.equal(mv('auto', 'Auto · 1.00x'), null)
  assert.equal(mv('default', 'kiro · CLI default'), null)
  assert.equal(p.mpProviderVendor('kiro', 'Kiro (外部 CLI · external CLI)'), 'kiro')
  assert.equal(p.mpProviderVendor('codebuddy', 'CodeBuddy'), 'codebuddy')
  assert.equal(p.mpProviderVendor('qoder', 'Qoder'), 'qoder')
  assert.equal(p.mpProviderVendor('deepseek-account', 'DeepSeek'), 'deepseek')
  assert.equal(p.mpProviderVendor('openrouter', 'OpenRouter'), 'openrouter')
  assert.equal(p.mpProviderVendor('pi', 'Pi (外部 CLI · external CLI)'), null)
  assert.equal(p.mpProviderVendor('antigravity', 'Antigravity'), 'antigravity')
  assert.equal(mv('gemini-4-hydrogen', 'Gemini 4 Hydrogen'), 'gemini')
  for (const [k, v] of Object.entries(p.LOBE_ICONS)) assert.ok(v.svg.startsWith('<svg') && !/<title>|<script/i.test(v.svg), k)
})

t('client: the rail picker entry is on by default', () => {
  const { p } = loadClient()
  assert.equal(typeof p.RailPicker, 'function')
  assert.ok(/railPicker: true/.test(SRC))
})

let failed = 0
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`) } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e?.message?.slice(0, 600)}`) }
}
rmSync(root, { recursive: true, force: true })
console.log(`\npicker: ${tests.length - failed}/${tests.length} passed`)
process.exit(failed ? 1 : 0)
