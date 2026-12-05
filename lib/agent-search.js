// lib/agent-search.js — the agent package "market": browse and search community agent packages on the
// npm registries, with no server of ours. Modeled on lib/latest.js (same REGISTRIES, 6 s timeout, success
// and failure cache), but the answer is a UNION: npm and npmmirror are asked together, the one that answers
// first wins on a package both return, the other fills in what it alone has.
//
// npm:       GET <reg>-/v1/search?text=keywords:dsh-llm-acp-agent <q>
// npmmirror: no `keywords:` qualifier, so plain-text search and a client-side filter on the `keywords` array
// The search result has no custom package.json field, so every candidate (at most MAX_CANDIDATES per registry)
// is asked for <reg><name>/latest, a few at a time. That manifest carries "dsh-llm-acp": { "agent": "./x.json",
// "preview": { …entry… } }; the file itself is not reachable from a registry, so `preview` is what is shown. It is
// only a preview: after an install the local file is scanned and validated again (lib/agent-packages.js).
//
// A candidate that declares bin / directories.bin, is too big, has no valid preview or whose manifest cannot be
// read is dropped silently. Nothing here runs at startup: the caller asks when the user opens the market or searches.
import { communityEntry, MAX_JSON_BYTES } from './agent-packages.js'
import { validPackage } from './install.js'
import { LATEST_FAIL_TTL_MS, LATEST_OK_TTL_MS, REGISTRIES } from './latest.js'
export const AGENT_KEYWORD = 'dsh-llm-acp-agent'
export const MAX_CANDIDATES = 20
export const MAX_QUERY = 64
/** Parallel /latest requests per registry. */
export const FETCH_LIMIT = 5
/** A manifest answer larger than this is not read as an agent package. */
export const MAX_MANIFEST_BYTES = 256 * 1024
/** A package that unpacks to more than this is not "one JSON file". */
export const MAX_UNPACKED_BYTES = 1024 * 1024
const MAX_CACHED = 50
const TIMEOUT_MS = 6_000
const hostOf = (reg) => { try { return new URL(reg).host } catch { return String(reg) } }
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const isStr = (x) => typeof x === 'string'
/** npmmirror does not understand `keywords:`. */
const textOnlyDefault = (reg) => hostOf(reg).includes('npmmirror')
/**
 * Free text from the user → what may be sent to a registry: letters, digits, space and `. _ - @ /` only (no
 * `:` qualifiers, no quotes), no leading `-` on a word (negation), at most MAX_QUERY characters.
 */
export function sanitizeQuery(q) {
  if (!isStr(q)) return ''
  return q.replace(/[^\p{L}\p{N}._@/ -]/gu, ' ').split(/\s+/).map((w) => w.replace(/^-+/, '')).filter(Boolean).join(' ').slice(0, MAX_QUERY).trim()
}
/** Run `fn` over `items`, at most `limit` at a time; results keep their order. */
async function pool(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]) }
  }))
  return out
}
/** A `/latest` manifest → a result, or null when it is not an acceptable agent package. */
export function resultOf(name, m, bytes = 0) {
  if (!isObj(m) || m.name !== name || bytes > MAX_MANIFEST_BYTES) return null
  if (m.bin !== undefined || m.directories?.bin !== undefined) return null
  const unpacked = m.dist?.unpackedSize
  if (typeof unpacked === 'number' && unpacked > MAX_UNPACKED_BYTES) return null
  const field = m['dsh-llm-acp']
  if (!isObj(field) || field.agent === undefined || !isObj(field.preview)) return null
  try {
    if (JSON.stringify(field.preview).length > MAX_JSON_BYTES) return null
    const entry = communityEntry(field.preview)
    return {
      name, version: isStr(m.version) ? m.version.slice(0, 64) : '?', description: isStr(m.description) ? m.description.slice(0, 300) : '',
      id: entry.id, bin: entry.bin, displayName: entry.displayName, entryDescription: entry.description, homepage: entry.homepage,
      source: 'community', reviewed: false, verified: false, install: { npm: entry.install.npm ?? null, manual: entry.install.manual ?? null },
    }
  } catch { return null }
}
/**
 * `search({ q, force })` → { at, q, results, error? }; never throws. `results` are validated previews
 * (see resultOf); `error` is set (and results is empty) only when no registry answered.
 * Concurrent calls for the same q share one round; force skips the cache.
 */
export function createAgentSearch({ fetchImpl = globalThis.fetch, now = () => Date.now(), registries = REGISTRIES, timeoutMs = TIMEOUT_MS, textOnly = textOnlyDefault, maxCandidates = MAX_CANDIDATES, limit = FETCH_LIMIT } = {}) {
  const cache = new Map()
  const inflight = new Map()
  const getJson = async (url) => {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), timeoutMs)
    t.unref?.()
    try {
      const r = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: ctl.signal })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const text = await r.text()
      return { json: JSON.parse(text), bytes: text.length }
    } finally { clearTimeout(t) }
  }
  /** One registry's whole pipeline: search → candidate names → /latest each → validated results. */
  const askRegistry = async (reg, q) => {
    const mirror = textOnly(reg)
    const text = mirror ? `${AGENT_KEYWORD} ${q}`.trim() : `keywords:${AGENT_KEYWORD} ${q}`.trim()
    const size = mirror ? maxCandidates * 5 : maxCandidates
    const { json } = await getJson(`${reg}-/v1/search?text=${encodeURIComponent(text)}&size=${size}`)
    if (!Array.isArray(json?.objects)) throw new Error('unexpected search answer')
    const names = []
    for (const o of json.objects) {
      const p = o?.package
      if (!isStr(p?.name) || !validPackage(p.name) || names.includes(p.name)) continue
      if (!Array.isArray(p.keywords) || !p.keywords.includes(AGENT_KEYWORD)) continue // text search on npmmirror: filter here
      names.push(p.name)
      if (names.length >= maxCandidates) break
    }
    const got = await pool(names, limit, async (name) => {
      try {
        const { json: m, bytes } = await getJson(`${reg}${name.replace('/', '%2f')}/latest`)
        return resultOf(name, m, bytes)
      } catch { return null }
    })
    return got.filter(Boolean)
  }
  const round = async (q) => {
    // Completion order decides who wins on a package both registries return.
    const done = []
    const errors = []
    await Promise.all(registries.map(async (reg) => {
      try { done.push(await askRegistry(reg, q)) }
      catch (e) { errors.push(`${hostOf(reg)}: ${e?.name === 'AbortError' ? 'timeout' : e?.message ?? e}`) }
    }))
    if (done.length === 0) return { at: now(), q, results: [], error: errors.join('; ') }
    const seen = new Set()
    const results = []
    for (const list of done) for (const r of list) if (!seen.has(r.name)) { seen.add(r.name); results.push(r) }
    return { at: now(), q, results }
  }
  const ttl = (c) => (c.error ? LATEST_FAIL_TTL_MS : LATEST_OK_TTL_MS)
  return function search({ q = '', force = false } = {}) {
    const key = sanitizeQuery(q)
    const hit = cache.get(key)
    if (!force && hit && now() - hit.at < ttl(hit)) return Promise.resolve(hit)
    if (inflight.has(key)) return inflight.get(key)
    const p = round(key).then((r) => {
      cache.delete(key); cache.set(key, r)
      if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value)
      return r
    }).finally(() => { inflight.delete(key) })
    inflight.set(key, p)
    return p
  }
}
