// lib/catalog.js — the catalog of known ACP CLIs (lib/catalog.json, shipped with the package).
//
//   loadCatalog()   reads and validates the JSON; throws on a malformed entry.
//   RECIPES         the launch part of every entry, the shape lib/discover.js scans with.
//   catalogView()   every entry with its state on this machine: not-installed / installed / configured.
//
// The catalog only describes; nothing here runs an install command (lib/install.js does, for
// verified `install.npm` entries only). `install.npm` is also shown as a command to copy, and
// `install.manual` is a note for CLIs without an npm package.
import { readFileSync } from 'node:fs'
import { installPlan } from './install.js'

const ID = /^[A-Za-z0-9][\w.-]{0,63}$/
const NPM_PACKAGE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/
const SOURCES = ['official', 'community']
const RECIPE_KEYS = ['bin', 'id', 'displayName', 'args', 'modelVia', 'env', 'models', 'approvals', 'verified', 'note']

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const isStr = (x) => typeof x === 'string' && x !== ''
const isText = (x) => isObj(x) && isStr(x.zh) && isStr(x.en)

function fail(id, msg) { throw new Error(`catalog: ${id}: ${msg}`) }

/** Validate one entry; returns it unchanged or throws. */
function checkEntry(a, i) {
  if (!isObj(a)) fail(`#${i}`, 'entry must be an object')
  const id = a.id
  if (typeof id !== 'string' || !ID.test(id)) fail(`#${i}`, 'id is missing or invalid')
  if (!isStr(a.bin) || /[\\/\s]/.test(a.bin)) fail(id, 'bin must be a bare command name')
  if (!isStr(a.displayName)) fail(id, 'displayName is required')
  if (!Array.isArray(a.args) || a.args.some((x) => typeof x !== 'string')) fail(id, 'args must be a string array')
  if (a.modelVia !== undefined && a.modelVia !== 'args' && a.modelVia !== 'configOption') fail(id, 'modelVia must be args or configOption')
  if (!isText(a.description)) fail(id, 'description needs zh and en')
  if (typeof a.homepage !== 'string' || !/^https:\/\/[^\s]+$/.test(a.homepage)) fail(id, 'homepage must be an https URL')
  if (!SOURCES.includes(a.source)) fail(id, `source must be one of ${SOURCES.join(', ')}`)
  if (typeof a.verified !== 'boolean' || typeof a.reviewed !== 'boolean') fail(id, 'verified and reviewed must be booleans')
  if (a.version !== undefined && !(isObj(a.version) && (a.version.tested === undefined || isStr(a.version.tested)))) fail(id, 'version.tested must be a string')
  if (!isObj(a.install)) fail(id, 'install is required')
  const { npm, manual } = a.install
  if (npm === undefined && manual === undefined) fail(id, 'install needs npm or manual')
  if (npm !== undefined && (!isStr(npm) || !npm.split(' ').every((p) => NPM_PACKAGE.test(p)))) fail(id, 'install.npm must be space-separated npm package names')
  if (manual !== undefined && !isText(manual)) fail(id, 'install.manual needs zh and en')
  if (a.login !== undefined && !isText(a.login)) fail(id, 'login needs zh and en')
  return a
}

/** Parse and validate catalog JSON text; returns the frozen entry list. */
export function parseCatalog(text) {
  const doc = JSON.parse(text)
  if (!isObj(doc) || doc.format !== 1 || !Array.isArray(doc.agents)) throw new Error('catalog: expected { format: 1, agents: [] }')
  const agents = doc.agents.map(checkEntry)
  for (const key of ['id', 'bin']) {
    if (new Set(agents.map((a) => a[key])).size !== agents.length) throw new Error(`catalog: duplicate ${key}`)
  }
  return Object.freeze(agents.map((a) => Object.freeze(a)))
}

export function loadCatalog(file = new URL('./catalog.json', import.meta.url)) {
  return parseCatalog(readFileSync(file, 'utf8'))
}

export const CATALOG = loadCatalog()

/** The launch recipe of an entry: only what lib/discover.js scan() and suggestSpec() read. */
export function recipeOf(a) {
  const r = {}
  for (const k of RECIPE_KEYS) if (a[k] !== undefined) r[k] = a[k]
  return Object.freeze(r)
}

export const RECIPES = Object.freeze(CATALOG.map(recipeOf))

/** The command a user can copy to install `a`, or undefined when there is only a manual note. Never run by this plugin. */
export function installCommand(a) {
  return a.install?.npm ? `npm install -g ${a.install.npm}` : undefined
}

/**
 * Every catalog entry with its state, given a scan() result.
 * state: configured (a provider runs it) > installed (found, not configured) > not-installed.
 * `npm` says whether this machine has an npm to run; with it, a verified `install.npm` entry gets
 * `install.run` (the exact command the install button runs). Without it the button is hidden.
 */
export function catalogView(entries, candidates = [], { npm = false, env, home } = {}) {
  return entries.map((a) => {
    const c = candidates.find((x) => x.bin === a.bin)
    const state = !c ? 'not-installed' : c.configuredAs ? 'configured' : 'installed'
    return {
      id: a.id, bin: a.bin, displayName: a.displayName, description: a.description, homepage: a.homepage,
      source: a.source, reviewed: a.reviewed, verified: a.verified, testedVersion: a.version?.tested ?? null,
      note: a.note ?? '', login: a.login ?? null,
      install: {
        command: installCommand(a) ?? null, manual: a.install.manual ?? null,
        run: npm && a.verified && a.install.npm ? installPlan(a, { env, home }) : null,
        needsNpm: !npm && a.verified && !!a.install.npm,
      },
      state, configuredAs: c?.configuredAs, version: c?.version, path: c?.path,
    }
  })
}
