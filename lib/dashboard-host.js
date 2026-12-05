// lib/dashboard-host.js — the host half of the "ACP 控制台" right-sidebar tab.
//
// Routes on the shared, authenticated /api channel (same mechanism as dsh-llm-quick):
//   GET  /api/llm-acp.dashboard?range=today|7|30|0  → providers, live status, models, usage
//   POST /api/llm-acp.models    { provider, models: [id…], disabled }  → switch models off/on
//   POST /api/llm-acp.provider  { provider, enabled }                   → switch a provider off/on
//   POST /api/llm-acp.refresh   { provider }                            → re-ask the CLI for models
//   GET  /api/llm-acp.csv?range=…                                       → usage rows as CSV
//   GET  /api/llm-acp.catalog                                           → every known agent with state (lib/catalog.js)
//   GET  /api/llm-acp.discover                                          → installed ACP CLIs (lib/discover.js)
//   POST /api/llm-acp.install   { id, confirm: true }                   → npm install of a verified catalog agent into <DSH_HOME>/agents (lib/install.js)
//   GET  /api/llm-acp.agent-packages[?name=]                           → installed agent packages + rejected ones (lib/agent-packages.js); with name, the exact install command
//   GET  /api/llm-acp.agent-search?q=<text>[&force=1]                  → community agent packages on npm / npmmirror (lib/agent-search.js), only when the user asks
//   POST /api/llm-acp.agent-packages.install { name, confirm: true }    → npm i -g --prefix <DSH_HOME>/agents --ignore-scripts <name>
//   POST /api/llm-acp.agent-packages.remove  { name, confirm: true }    → npm rm -g --prefix <DSH_HOME>/agents <name> (agent packages only)
//   POST /api/llm-acp.probe     { spec, recipeModelVia? }               → one ACP handshake, no prompt
//   POST /api/llm-acp.add       { id, spec, overwrite? }                → add a provider via configEditor
//   POST /api/llm-acp.remove    { id }                                  → remove a provider via configEditor
//
// Switches go to the plugin's own prefs file (lib/prefs.js) and apply at once. Routes look the
// live plugin instance up through a process-global slot, so a hot reload never leaves a route
// bound to a disposed adapter.
import { execFile } from 'node:child_process'
import { accessSync, constants, readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import { activity, aggregate, csvOf, todaySummary, tpsSeries } from './usage.js'
import { rateOf } from './adapter.js'
import { MODEL_ID_RE } from './prefs.js'
import { probeUsage, clearUsageCache } from './usage-probe.js'
import { CATALOG, catalogView } from './catalog.js'
import { FORM_DEFAULTS, addProvider, clearLoginShellPath, probe, recommendModelVia, removeProvider, sanitizeSpec, scan } from './discover.js'
import { launchPrefix } from './config.js'
import { findNpm, installPlan, runInstall, runRemove, validPackage } from './install.js'
import { agentPackagePlan, declaresBin, installedPackageDir, isAgentPackage, loadAgentCatalog } from './agent-packages.js'
import { fromHostLogger } from './log.js'
import { createAgentSearch, sanitizeQuery } from './agent-search.js'
import { PKG_NAME, cleanNotes, compareVersions, createLatestChecker, installKind } from './latest.js'

export const ROUTES = Object.freeze({
  dashboard: '/api/llm-acp.dashboard',
  models: '/api/llm-acp.models',
  provider: '/api/llm-acp.provider',
  refresh: '/api/llm-acp.refresh',
  csv: '/api/llm-acp.csv',
  discover: '/api/llm-acp.discover',
  catalog: '/api/llm-acp.catalog',
  install: '/api/llm-acp.install',
  agentPackages: '/api/llm-acp.agent-packages',
  agentPackagesInstall: '/api/llm-acp.agent-packages.install',
  agentPackagesRemove: '/api/llm-acp.agent-packages.remove',
  agentSearch: '/api/llm-acp.agent-search',
  probe: '/api/llm-acp.probe',
  add: '/api/llm-acp.add',
  remove: '/api/llm-acp.remove',
  tps: '/api/llm-acp.tps',
  latest: '/api/llm-acp.latest',
  rank: '/api/llm-acp.rank',
  rankRefresh: '/api/llm-acp.rank-refresh',
  extra: '/api/llm-acp.extra-model',
  picker: '/api/llm-acp.picker',
})

const SLOT = Symbol.for('dsh-llm-acp.dashboard')
const VERSION_TTL_MS = 10 * 60_000
const PKG_VERSION = (() => { try { return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version } catch { return '?' } })()

// Version badge: newest published version (cached) and how this copy was installed.
const latestCheck = createLatestChecker()
// Agent package market: asked only when the user opens it or searches (state.agentSearch lets tests inject one).
const agentSearch = createAgentSearch()
// This version's own release notes, for the one-time「已升级到 vX」notice.
const PKG_NOTES = (() => { try { return cleanNotes(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).releaseNotes) } catch { return [] } })()
const INSTALL_KIND = installKind()

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
})
/** How long one dashboard request waits for a provider's slow probes before answering "pending". */
const DASHBOARD_WAIT_MS = 300
const structuredCloneSafe = (v) => { if (v === undefined) return undefined; try { return JSON.parse(JSON.stringify(v)) } catch { return undefined } }
const withTimeout = (p, ms) => Promise.race([Promise.resolve(p), new Promise((r) => { const t = setTimeout(() => r(null), ms); t.unref?.() })])

/** Start of the requested range: 'today' = local midnight, N = N days back, 0/all = everything. */
export function rangeSince(range, now = Date.now()) {
  if (range === 'today') { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime() }
  const days = Number(range)
  return Number.isFinite(days) && days > 0 ? now - days * 86_400_000 : 0
}

/** command → { at, promise } of { found, version, error }. */
const versionCache = new Map()
function cliInfo(p) {
  const hit = versionCache.get(p.command)
  if (hit && Date.now() - hit.at < VERSION_TTL_MS) return hit.promise
  const promise = new Promise((resolve) => {
    let found
    if (isAbsolute(p.command)) {
      try { accessSync(p.command, constants.X_OK); found = true } catch { resolve({ found: false, error: 'not found or not executable' }); return }
    }
    execFile(p.command, [...launchPrefix(p), '--version'], { timeout: 10_000, maxBuffer: 256 * 1024, env: { ...process.env, ...p.env }, windowsHide: true }, (err, stdout, stderr) => {
      const text = `${stdout ?? ''}\n${stderr ?? ''}`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
      const m = text.match(/\b\d+\.\d+(?:\.\d+)?(?:[-+][\w.]+)?\b/)
      if (m) resolve({ found: found ?? true, version: m[0] })
      else if (err?.code === 'ENOENT') resolve({ found: false, error: 'not on PATH' })
      else resolve({ found: found ?? !err, error: err ? String(err.message ?? err).slice(0, 200) : 'no version in --version output' })
    })
  })
  versionCache.set(p.command, { at: Date.now(), promise })
  return promise
}

function statusOf({ enabled, cli, runtime, models }) {
  if (!enabled) return { status: 'off', statusText: '已停用' }
  if (cli.found === false) return { status: 'fail', statusText: `找不到 CLI（${cli.error}）` }
  // Upstream 0.4.27 backoff: say why the CLI is not being started again, and until when.
  const b = runtime.backoff
  const wait = b ? `；${b.long ? '看起来未登录，' : ''}${Math.max(1, Math.round((b.until - Date.now()) / 60_000))} 分钟内不再自动启动（点「刷新」可立即重试）` : ''
  if (runtime.discovery?.ok === false) return { status: 'fail', statusText: `模型发现失败：${runtime.discovery.code ?? ''} ${runtime.discovery.message ?? ''}`.trim() + wait }
  if (b?.long) return { status: 'fail', statusText: `CLI 未登录（${b.code ?? 'AUTH'}）${wait}` }
  if (models === null) return { status: 'loading', statusText: '正在读取模型列表…' }
  const t = runtime.lastTurn
  if (t && !t.ok && !t.aborted && Date.now() - t.at < 30 * 60_000) return { status: 'warn', statusText: `最近一轮失败：${t.code ?? 'UNKNOWN'}` }
  return { status: 'ok', statusText: '正常' }
}

const PENDING = Symbol('pending')
const settle = (p, ms) => Promise.race([Promise.resolve(p), new Promise((r) => { const t = setTimeout(() => r(PENDING), ms); t.unref?.() })])

/**
 * One provider's card data. With `waitMs` (the console's dashboard poll) the slow parts — CLI
 * --version, model discovery, usage probe — are waited on for at most that long; whatever is not
 * ready yet is returned as pending and keeps running in the background (each is cached by its
 * in-flight promise, so the next poll picks up the same work instead of spawning the CLI again).
 * Without `waitMs` (the explicit refresh button) it waits as long as it always did.
 */
async function providerView(state, p, { waitMs } = {}) {
  const enabled = !state.prefs.isProviderDisabled(p.id)
  const w = (ms) => (waitMs === undefined ? ms : Math.min(ms, waitMs))
  const [cliR, catalogR, quotaR] = await Promise.all([
    settle(cliInfo(p), w(15_000)), settle(typeof state.adapter.catalogWithExtras === 'function' ? state.adapter.catalogWithExtras(p.id) : state.adapter.catalog(p.id), w(25_000)), settle(probeUsage(p), w(15_000)),
  ])
  const background = waitMs !== undefined
  const cli = cliR === PENDING ? { pending: true } : cliR
  const catalog = catalogR === PENDING ? null : catalogR
  const quota = quotaR === PENDING
    ? (background ? { pending: true, provider: p.id } : { supported: false, provider: p.id, note: '用量探测超时' })
    : quotaR
  const pending = background && (cliR === PENDING || catalogR === PENDING || quotaR === PENDING)
  const off = new Set(state.prefs.get().disabledModels[p.id] ?? [])
  const runtime = state.adapter.runtime(p.id)
  const models = Array.isArray(catalog)
    ? catalog.map((m) => ({ id: m.id, name: m.name, description: m.description, rate: m.rate ?? rateOf(m.description), disabled: off.has(m.id), ...(m.extra ? { extra: true } : {}) }))
    : null
  return {
    id: p.id, displayName: p.displayName, command: p.command, args: p.args,
    permission: p.permission, modelVia: p.modelVia, mode: p.mode,
    startupTimeoutMs: p.startupTimeoutMs, promptTimeoutMs: p.promptTimeoutMs, idleTimeoutMs: p.idleTimeoutMs,
    reuseSessions: p.reuseSessions, maxSessions: p.maxSessions, resumeSessions: p.resumeSessions, images: p.images,
    staticModels: Array.isArray(p.models), enabled, cli, runtime, models,
    // The provider exactly as configured (before defaults), for the console's "编辑配置" form.
    raw: structuredCloneSafe(state.rawProviders?.[p.id]),
    // Dynamically probed usage/account info (see lib/usage-probe.js). Cached 5 min; not a balance.
    quota: quota ?? { supported: false, provider: p.id, note: '用量探测超时' },
    // true ⇒ part of this card is still being read in the background; the console polls again soon.
    pending,
    // A model switched off that the CLI no longer offers still shows, so it can be switched back on.
    staleDisabled: models ? [...off].filter((id) => !models.some((m) => m.id === id)) : [],
    ...statusOf({ enabled, cli, runtime, models }),
  }
}

/** Query params shared by the dashboard and CSV routes: custom window, cross-filter, compare. */
export function queryOpts(sp) {
  const ms = (k) => { const v = Number(sp.get(k)); return Number.isFinite(v) && v > 0 ? v : 0 }
  return {
    from: ms('from'), to: ms('to'), compare: sp.get('compare') === '1',
    provider: sp.get('provider') ?? '', model: sp.get('model') ?? '', session: sp.get('session') ?? '',
  }
}

const applyFilter = (records, filter) => records.filter((r) =>
  (!filter.provider || r.provider === filter.provider)
  && (!filter.model || (r.model ?? 'default') === filter.model)
  && (!filter.session || r.session === filter.session))

export async function buildPayload(state, range, opts = {}) {
  const now = Date.now()
  const custom = opts.from > 0 && opts.to >= opts.from
  const since = custom ? opts.from : rangeSince(range, now)
  const until = custom ? opts.to : 0
  const filter = {}
  for (const k of ['provider', 'model', 'session']) if (opts[k]) filter[k] = opts[k]
  const records = applyFilter(state.usage.read(), filter)
  const providers = await Promise.all([...state.providers.values()].map((p) => providerView(state, p, { waitMs: opts.waitMs })))
  const end = until || now
  // Previous equal-length window, for the period-over-period comparison.
  const prev = opts.compare && since > 0 && end > since
    ? aggregate(records, { since: since - (end - since), until: since - 1, recent: 0, now: since - 1 })
    : undefined
  return {
    generatedAt: now, version: PKG_VERSION, pid: process.pid, range, since,
    ...(custom ? { from: since, to: until } : {}),
    ...(Object.keys(filter).length ? { filter } : {}),
    ...(prev ? { prev } : {}),
    files: { usage: state.usage.file || null, prefs: state.prefs.file || null, sessions: state.stateFile ?? null },
    providers,
    pending: providers.some((p) => p.pending),
    usage: aggregate(records, { since, until, recent: 100, now: end }),
    // Header strip: today from local midnight, whatever the range; follows the cross-filter.
    today: todaySummary(records, { now }),
    activity: activity(records),
    sessions: state.adapter.sessionDirectory(),
    prefs: state.prefs.get(),
    canSave: typeof state.saveConfig === 'function',
    defaults: FORM_DEFAULTS,
  }
}

const body = async (request) => { try { return await request.json() } catch { return {} } }

/**
 * Make `state` the live dashboard instance and register the routes once the connection service
 * is available. state: { adapter, providers, prefs, usage, stateFile }.
 */
export function registerDashboardRoutes(ctx, state) {
  const log = ctx.logger
  const slog = fromHostLogger(log)
  globalThis[SLOT] = state
  ctx.effect(() => () => { if (globalThis[SLOT] === state) delete globalThis[SLOT] }, 'llm-acp: dashboard state')
  const live = () => {
    const s = globalThis[SLOT]
    if (s === undefined) throw new Error('llm-acp is not running (reloading or disabled)')
    return s
  }
  const guard = (fn) => async (request) => {
    try { return await fn(request, live()) } catch (e) { return json({ ok: false, error: String(e?.message ?? e) }, 500) }
  }
  const providerOf = (s, id) => {
    const p = s.providers.get(id)
    if (!p) throw Object.assign(new Error(`unknown provider ${JSON.stringify(id)}`), { status: 400 })
    return p
  }

  const routes = [
    {
      // Newest published version for the console's version badge; ?force=1 skips the cache.
      // Always ok:true so a failed check shows as such instead of breaking the page.
      path: ROUTES.latest, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (request) => {
        const sp = new URL(request.url, 'http://localhost').searchParams
        const r = await latestCheck({ force: sp.get('force') === '1' })
        return json({
          ok: true, name: PKG_NAME, current: PKG_VERSION, latest: r.latest,
          newer: r.latest ? compareVersions(r.latest, PKG_VERSION) > 0 : false,
          checkedAt: r.at, registry: r.registry ?? null, error: r.error ?? null, install: INSTALL_KIND,
          notes: r.notes ?? [], currentNotes: PKG_NOTES,
          // newest > latest: a registry DSH may install from (npmmirror) has not synced newest yet.
          newest: r.newest ?? r.latest, lagging: r.lagging ?? [],
        })
      }),
    },
    {
      // 模型性价比排行: memory only (the scheduler in lib/rank.js does the collecting), so the
      // console may poll it freely.
      path: ROUTES.rank, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (_request, s) => (s.ranker ? json({ ok: true, ...s.ranker.view() }) : json({ ok: false, error: 'ranking is not available' }, 503))),
    },
    {
      // 「立即重新采集」: a forced run (every enabled CLI, backoff bypassed) in the background; the
      // answer comes at once with running: true and the console polls ROUTES.rank until it ends.
      path: ROUTES.rankRefresh, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (_request, s) => {
        if (!s.ranker) return json({ ok: false, error: 'ranking is not available' }, 503)
        s.ranker.refresh({ force: true }).catch((e) => log?.warn?.(`llm-acp: rank refresh: ${e?.message ?? e}`))
        log?.info?.('llm-acp: console forced a model ranking run')
        return json({ ok: true, ...s.ranker.view(), running: true })
      }),
    },
    {
      path: ROUTES.dashboard, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const sp = new URL(request.url, 'http://localhost').searchParams
        // The insights card's refresh button asks us to re-run every usage probe.
        if (sp.get('quotaRefresh') === '1') clearUsageCache()
        // Answer fast: usage stats are local; slow CLI probes fill in on the following polls.
        return json(await buildPayload(s, sp.get('range') ?? '7', { ...queryOpts(sp), waitMs: DASHBOARD_WAIT_MS }))
      }),
    },
    {
      path: ROUTES.models, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        providerOf(s, b.provider)
        if (!Array.isArray(b.models) || b.models.length === 0 || b.models.some((m) => typeof m !== 'string' || m === '')) return json({ ok: false, error: 'models must be a non-empty list of model ids' }, 400)
        if (typeof b.disabled !== 'boolean') return json({ ok: false, error: 'disabled must be a boolean' }, 400)
        const prefs = s.prefs.update((cur) => {
          const set = new Set(cur.disabledModels[b.provider] ?? [])
          for (const m of b.models) { if (b.disabled) set.add(m); else set.delete(m) }
          cur.disabledModels[b.provider] = [...set]
          return cur
        })
        log?.info?.(`llm-acp: console ${b.disabled ? 'disabled' : 'enabled'} ${b.provider}/${b.models.join(', ')}`)
        s.notifyModels?.(b.provider)
        return json({ ok: true, prefs })
      }),
    },
    {
      // Rail model picker: which composer provider groups are ACP channels (badge, 「添加并使用」),
      // whether each is switched on, and the ids added by hand. Prefs only: cheap, never spawns a CLI.
      path: ROUTES.picker, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (_request, s) => {
        const prefs = s.prefs.get()
        return json({
          ok: true,
          providers: [...s.providers.values()].map((p) => ({
            id: p.id, displayName: p.displayName, enabled: !s.prefs.isProviderDisabled(p.id), extraModels: prefs.extraModels?.[p.id] ?? [],
          })),
        })
      }),
    },
    {
      // Model picker「添加并使用」/ console「移除」: a model id the CLI's own list does not report.
      // Kept in the prefs file, so it applies at once (no plugin reload); the host's selectModel
      // check reads listModels, which now includes it.
      path: ROUTES.extra, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        providerOf(s, b.provider)
        const id = typeof b.model === 'string' ? b.model.trim() : ''
        if (!MODEL_ID_RE.test(id) || id === 'default') return json({ ok: false, error: 'model must be a model id (letters, digits, . _ : @ + / -, at most 128 chars)' }, 400)
        const remove = b.remove === true
        const prefs = s.prefs.update((cur) => {
          const set = new Set(cur.extraModels?.[b.provider] ?? [])
          if (remove) set.delete(id); else set.add(id)
          cur.extraModels = { ...(cur.extraModels ?? {}), [b.provider]: [...set] }
          // Adding a model the user had switched off switches it back on: they just asked for it.
          if (!remove && cur.disabledModels?.[b.provider]) cur.disabledModels[b.provider] = cur.disabledModels[b.provider].filter((m) => m !== id)
          return cur
        })
        log?.info?.(`llm-acp: console ${remove ? 'removed' : 'added'} extra model ${b.provider}/${id}`)
        s.notifyModels?.(b.provider)
        return json({ ok: true, provider: b.provider, model: id, prefs })
      }),
    },
    {
      path: ROUTES.provider, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        providerOf(s, b.provider)
        if (typeof b.enabled !== 'boolean') return json({ ok: false, error: 'enabled must be a boolean' }, 400)
        const prefs = s.prefs.update((cur) => {
          const set = new Set(cur.disabledProviders)
          if (b.enabled) set.delete(b.provider); else set.add(b.provider)
          cur.disabledProviders = [...set]
          return cur
        })
        log?.info?.(`llm-acp: console ${b.enabled ? 'enabled' : 'disabled'} provider ${b.provider}`)
        s.notifyModels?.(b.provider)
        return json({ ok: true, prefs })
      }),
    },
    {
      path: ROUTES.refresh, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        const p = providerOf(s, b.provider)
        versionCache.delete(p.command)
        await withTimeout(s.adapter.refreshCatalog(p.id), 90_000)
        s.notifyModels?.(p.id)
        return json({ ok: true, provider: await providerView(s, p) })
      }),
    },
    {
      path: ROUTES.discover, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (_request, s) => {
        const r = await scan({ providers: s.providers, recipes: loadAgentCatalog().recipes })
        return json({ ok: true, ...r, canSave: typeof s.saveConfig === 'function', defaults: FORM_DEFAULTS })
      }),
    },
    {
      // Every known agent, installed or not; runs the same scan as discover, never an install.
      path: ROUTES.catalog, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (_request, s) => {
        // Built-in agents plus installed agent packages, read from disk per request (no restart after an install).
        const m = loadAgentCatalog()
        const r = await scan({ providers: s.providers, recipes: m.recipes })
        return json({ ok: true, agents: catalogView(m.catalog, r.candidates, { npm: !!findNpm(r.dirs, { nodeDirs: r.dirs }) }), packages: m.packages, rejected: m.rejected, dirs: r.dirs, canSave: typeof s.saveConfig === 'function', defaults: FORM_DEFAULTS })
      }),
    },
    {
      // One-click install: a verified catalog entry with an npm package, nothing the caller names
      // except the entry id. One at a time; the answer is the rescanned catalog. A failure carries
      // npm's own output in `error`.
      path: ROUTES.install, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        const a = typeof b.id === 'string' ? CATALOG.find((x) => x.id === b.id) : undefined
        if (!a) return json({ ok: false, error: `unknown agent ${JSON.stringify(b.id)}` }, 400)
        if (!a.verified || !a.install.npm) return json({ ok: false, error: `${a.displayName} has no one-click install; follow its manual instructions` }, 400)
        if (b.confirm !== true) return json({ ok: false, error: 'the install must be confirmed by the user' }, 400)
        const plan = installPlan(a)
        const before = await scan({ providers: s.providers, versions: false })
        const npm = findNpm(before.dirs, { nodeDirs: before.dirs })
        if (!npm) return json({ ok: false, error: 'npm was not found on this machine; install Node.js first or follow the manual instructions' }, 400)
        slog.info('install start', { agent: a.id, packages: plan.packages, source: a.source })
        const r = await runInstall({ packages: plan.packages, prefix: plan.prefix, npm })
        // The login shell's PATH is cached for 10 minutes; drop it so the rescan sees what the install added.
        clearLoginShellPath()
        slog.info(r.ok ? 'install done' : 'install failed', { agent: a.id, ok: r.ok, code: r.code, timedOut: r.timedOut, busy: r.busy, ms: r.ms })
        if (!r.ok) return json({ ok: false, error: r.output ? `${r.error}\n\n${r.output}` : r.error }, r.busy ? 409 : r.invalid ? 400 : 500)
        const after = await scan({ providers: s.providers, versions: false })
        return json({ ok: true, id: a.id, bin: a.bin, found: after.candidates.some((c) => c.bin === a.bin), output: r.output, ms: r.ms, agents: catalogView(CATALOG, after.candidates, { npm: true }) })
      }),
    },
    {
      // Installed agent packages and the ones that were found but refused (with the reason). With
      // ?name=<npm name>, also the exact command the install route would run, for the confirm step.
      path: ROUTES.agentPackages, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (request) => {
        const m = loadAgentCatalog()
        const name = new URL(request.url, 'http://localhost').searchParams.get('name')
        const out = { ok: true, packages: m.packages, rejected: m.rejected }
        if (name !== null) {
          if (!validPackage(name)) return json({ ok: false, error: `invalid npm package name ${JSON.stringify(name)}` }, 400)
          out.plan = agentPackagePlan(name)
        }
        return json(out)
      }),
    },
    {
      // Market search: previews of community agent packages, marked installed when already on disk. A registry
      // failure is an empty list plus a short message, not an error status.
      path: ROUTES.agentSearch, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const sp = new URL(request.url, 'http://localhost').searchParams
        const q = sanitizeQuery(sp.get('q') ?? '')
        const r = await (s.agentSearch ?? agentSearch)({ q, force: sp.get('force') === '1' })
        const m = loadAgentCatalog()
        const have = new Set(m.packages.map((p) => p.name))
        const taken = new Set([...CATALOG.map((a) => a.id), ...CATALOG.map((a) => a.bin)])
        // A package whose id or bin is a built-in's would be refused at install: do not offer it.
        const results = r.results.filter((x) => !taken.has(x.id) && !taken.has(x.bin)).map((x) => ({ ...x, installed: have.has(x.name) }))
        return json({ ok: true, q, results, ...(r.error ? { error: r.error } : {}) })
      }),
    },
    {
      // Install an agent package (data only, never run): npm i -g --prefix <DSH_HOME>/agents --ignore-scripts.
      // A package without the agent field is taken out again, so this route cannot be used to install CLIs.
      path: ROUTES.agentPackagesInstall, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        if (!validPackage(b.name)) return json({ ok: false, error: `invalid npm package name ${JSON.stringify(b.name)}` }, 400)
        if (b.confirm !== true) return json({ ok: false, error: 'the install must be confirmed by the user' }, 400)
        const existing = installedPackageDir(b.name)
        if (existing !== undefined && !isAgentPackage(existing)) return json({ ok: false, error: `${b.name} is already installed here and is not an agent package` }, 400)
        const plan = agentPackagePlan(b.name)
        const before = await scan({ providers: s.providers, versions: false })
        const npm = findNpm(before.dirs, { nodeDirs: before.dirs })
        if (!npm) return json({ ok: false, error: 'npm was not found on this machine; install Node.js first' }, 400)
        slog.info('agent package install start', { name: b.name })
        const r = await runInstall({ packages: plan.packages, prefix: plan.prefix, npm, ignoreScripts: true })
        slog.info(r.ok ? 'agent package install done' : 'agent package install failed', { name: b.name, ok: r.ok, code: r.code, timedOut: r.timedOut, busy: r.busy, ms: r.ms })
        if (!r.ok) return json({ ok: false, error: r.output ? `${r.error}\n\n${r.output}` : r.error }, r.busy ? 409 : r.invalid ? 400 : 500)
        const dir = installedPackageDir(b.name)
        if (dir === undefined || !isAgentPackage(dir)) {
          if (dir !== undefined) await runRemove({ packages: plan.packages, prefix: plan.prefix, npm })
          return json({ ok: false, error: `${b.name} is not an agent package (its package.json has no "dsh-llm-acp": { "agent": … } field); it was not kept` }, 400)
        }
        if (declaresBin(dir)) {
          await runRemove({ packages: plan.packages, prefix: plan.prefix, npm })
          return json({ ok: false, error: `${b.name} declares "bin" in its package.json; agent packages are data only, so it was not kept` }, 400)
        }
        const m = loadAgentCatalog()
        return json({ ok: true, name: b.name, output: r.output, ms: r.ms, packages: m.packages, rejected: m.rejected })
      }),
    },
    {
      // Remove an installed agent package; only packages that carry the agent field, only from <DSH_HOME>/agents.
      path: ROUTES.agentPackagesRemove, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        if (!validPackage(b.name)) return json({ ok: false, error: `invalid npm package name ${JSON.stringify(b.name)}` }, 400)
        if (b.confirm !== true) return json({ ok: false, error: 'the removal must be confirmed by the user' }, 400)
        const dir = installedPackageDir(b.name)
        if (dir === undefined || !isAgentPackage(dir)) return json({ ok: false, error: `${b.name} is not an installed agent package` }, 400)
        const before = await scan({ providers: s.providers, versions: false })
        const npm = findNpm(before.dirs, { nodeDirs: before.dirs })
        if (!npm) return json({ ok: false, error: 'npm was not found on this machine' }, 400)
        const plan = agentPackagePlan(b.name)
        slog.info('agent package remove start', { name: b.name })
        const r = await runRemove({ packages: plan.packages, prefix: plan.prefix, npm })
        slog.info(r.ok ? 'agent package remove done' : 'agent package remove failed', { name: b.name, ok: r.ok, code: r.code, timedOut: r.timedOut, busy: r.busy, ms: r.ms })
        if (!r.ok) return json({ ok: false, error: r.output ? `${r.error}\n\n${r.output}` : r.error }, r.busy ? 409 : r.invalid ? 400 : 500)
        if (declaresBin(dir)) {
          await runRemove({ packages: plan.packages, prefix: plan.prefix, npm })
          return json({ ok: false, error: `${b.name} declares "bin" in its package.json; agent packages are data only, so it was not kept` }, 400)
        }
        const m = loadAgentCatalog()
        return json({ ok: true, name: b.name, output: r.output, ms: r.ms, packages: m.packages, rejected: m.rejected })
      }),
    },
    {
      path: ROUTES.probe, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request) => {
        const b = await body(request)
        let spec
        try { spec = sanitizeSpec(b.spec) } catch (e) { return json({ ok: false, error: String(e?.message ?? e) }, 400) }
        const result = await probe(spec)
        log?.info?.(`llm-acp: console probe ${spec.command} → ${result.ok ? `ok ${result.ms}ms, ${result.models?.length ?? 0} models` : result.code}`)
        return json({ ok: true, result, modelVia: recommendModelVia(b.recipeModelVia, result) })
      }),
    },
    {
      path: ROUTES.add, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        let spec
        try { spec = sanitizeSpec(b.spec) } catch (e) { return json({ ok: false, error: String(e?.message ?? e) }, 400) }
        if (typeof s.saveConfig !== 'function') return json({ ok: false, error: '当前 profile 不支持在界面里保存配置' }, 400)
        // Validate before handing to the editor, so a bad id/spec is a 400, not a failed reload.
        // The live providers carry command/args/env, so a duplicate CLI is caught here too.
        try { addProvider({ providers: Object.fromEntries([...s.providers].map(([k, p]) => [k, { command: p.command, args: [...p.args], env: { ...p.env } }])) }, b.id, spec, { overwrite: b.overwrite === true }) }
        catch (e) { return json({ ok: false, error: String(e?.message ?? e) }, 400) }
        await s.saveConfig((current) => addProvider(current, b.id, spec, { overwrite: b.overwrite === true }))
        log?.info?.(`llm-acp: console added provider ${b.id} (${spec.command})`)
        return json({ ok: true, id: b.id })
      }),
    },
    {
      path: ROUTES.remove, methods: ['POST'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const b = await body(request)
        providerOf(s, b.id)
        if (typeof s.saveConfig !== 'function') return json({ ok: false, error: '当前 profile 不支持在界面里保存配置' }, 400)
        // Hide it from open pickers right away: mark it off first (listModels then returns []) and
        // announce it, so the picker drops the group even before the plugin finishes restarting
        // with the new config (whose re-registration announces the new route set again).
        try {
          s.prefs.update((cur) => { cur.disabledProviders = [...new Set([...(cur.disabledProviders ?? []), b.id])]; return cur })
          s.notifyModels?.(b.id)
        } catch { /* best effort */ }
        await s.saveConfig((current) => removeProvider(current, b.id))
        // Drop the leftover switch so a provider re-added later under the same id starts enabled.
        try {
          s.prefs.update((cur) => {
            cur.disabledProviders = (cur.disabledProviders ?? []).filter((x) => x !== b.id)
            if (cur.disabledModels) delete cur.disabledModels[b.id]
            return cur
          })
        } catch { /* best effort */ }
        log?.info?.(`llm-acp: console removed provider ${b.id}`)
        return json({ ok: true, id: b.id })
      }),
    },
    {
      // Per-model TPS in 5-minute buckets over the last day / week / month (never older than 30 days),
      // independent of the dashboard range; honours the cross-filter (provider / model / session).
      path: ROUTES.tps, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const sp = new URL(request.url, 'http://localhost').searchParams
        const records = applyFilter(s.usage.read(), queryOpts(sp))
        return json({ ok: true, ...tpsSeries(records, { window: sp.get('window') ?? 'day' }) })
      }),
    },
    {
      path: ROUTES.csv, methods: ['GET'], requestBody: 'buffered',
      fetch: guard(async (request, s) => {
        const sp = new URL(request.url, 'http://localhost').searchParams
        const o = queryOpts(sp)
        const custom = o.from > 0 && o.to >= o.from
        const since = custom ? o.from : rangeSince(sp.get('range') ?? '7')
        const rows = applyFilter(s.usage.read(), o).filter((r) => r.at >= since && (!custom || r.at <= o.to))
        return new Response(`\uFEFF${csvOf(rows)}`, {
          headers: {
            'content-type': 'text/csv; charset=utf-8',
            'content-disposition': `attachment; filename="llm-acp-usage-${new Date().toISOString().slice(0, 10)}.csv"`,
            'cache-control': 'no-store',
          },
        })
      }),
    },
  ]

  const seen = new WeakSet()
  const register = (connection, scoped) => {
    if (!connection?.fetch?.register || seen.has(connection)) return
    seen.add(connection)
    for (const route of routes) {
      try {
        const dispose = connection.fetch.register(route)
        if (typeof dispose === 'function') (scoped ?? ctx).effect(() => dispose, `llm-acp: route ${route.path}`)
      } catch (e) {
        // Already registered by a previous instance: that route reads the live state slot, so it
        // serves this instance too.
        log?.warn?.(`llm-acp: dashboard route ${route.path}: ${e?.message ?? e}`)
      }
    }
    log?.info?.(`llm-acp: dashboard routes registered (${ROUTES.dashboard})`)
  }
  if (typeof ctx.inject === 'function') ctx.inject(['connection'], (scoped) => register(scoped.connection ?? scoped.get?.('connection'), scoped))
  else { try { register(ctx.get('connection')) } catch { /* no connection service: no console */ } }
  return { routes }
}
