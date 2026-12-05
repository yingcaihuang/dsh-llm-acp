// lib/agent-packages.js — "agent packages": standalone npm packages that add one agent to the catalog.
//
// A package declares   "dsh-llm-acp": { "agent": "./x.json" }   in its package.json (keyword dsh-llm-acp-agent);
// the JSON file has the same flat shape as an entry of lib/catalog.json. Packages are DATA ONLY:
// nothing in them is ever imported or run by this plugin. They are installed with --ignore-scripts, and a package
// that declares `bin` is rejected: --ignore-scripts alone does not stop npm linking a bin into <agentsDir>/bin,
// where the scan-time `--version` probe would run it.
//
//   agentRoots()          the node_modules directories scanned: <DSH_HOME>/agents (primary, where the install route puts them)
//                         and, optionally, the outermost node_modules this plugin itself sits in
//   scanAgentPackages()   roots → { agents, rejected }; never throws, a bad package only lands in `rejected`
//   mergeCatalog()        built-in entries first; a package may not take a built-in id or bin
//   loadAgentCatalog()    scan + merge in one call, what the routes use (read per request, so a fresh install needs no restart)
//   agentPackagePlan()    the exact npm command the install route runs for a package name
//
// Trust: every package entry is forced to source=community, reviewed=false, verified=false (so it never
// gets a one-click CLI install) and only known fields are copied; the file must be a .json inside the
// package directory (realpath) of at most 64 KB.
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CATALOG, RECIPES, parseCatalog, recipeOf } from './catalog.js'
import { agentsDir, commandLine, npmArgs } from './install.js'
export const MAX_JSON_BYTES = 64 * 1024
const FIELD = 'dsh-llm-acp'
/** Fields copied from a package's JSON; everything else (including source/reviewed/verified) is dropped. */
const COPIED = ['id', 'bin', 'displayName', 'args', 'modelVia', 'description', 'homepage', 'version', 'install', 'login', 'note', 'env', 'models', 'approvals']
/** Variables a data file may never set: they change how any program loads code or finds programs. */
const BAD_ENV = /^(?:LD_.*|DYLD_.*|NODE_OPTIONS|NODE_PATH|PATH|PATHEXT|BASH_ENV|ENV|PYTHONSTARTUP|PYTHONPATH|PERL5OPT|RUBYOPT|JAVA_TOOL_OPTIONS|_JAVA_OPTIONS|IFS|SHELL|HOME)$/i
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const isStr = (x) => typeof x === 'string'
/** The OUTERMOST node_modules directory this copy sits in (pnpm isolated layout: the profile's, not .pnpm's); undefined for a checkout or a link. */
export function ownNodeModules(url = import.meta.url) {
  const parts = dirname(fileURLToPath(url)).split(sep)
  const i = parts.indexOf('node_modules')
  return i < 0 ? undefined : parts.slice(0, i + 1).join(sep) || sep
}
/** Where `npm i -g --prefix <agentsDir>` puts packages: <prefix>/lib/node_modules, or <prefix>/node_modules on Windows. */
export function agentsModulesDir(env = process.env, platform = process.platform) {
  const a = agentsDir(env)
  return platform === 'win32' ? join(a, 'node_modules') : join(a, 'lib', 'node_modules')
}
/** Directories whose children are installed packages, primary first. */
export function agentRoots({ env = process.env, url = import.meta.url, platform = process.platform } = {}) {
  const roots = [agentsModulesDir(env, platform)]
  const own = ownNodeModules(url)
  if (own && !roots.includes(own)) roots.push(own)
  return roots
}
function* packageDirs(root) {
  let names
  try { names = readdirSync(root) } catch { return }
  for (const n of names) {
    if (n.startsWith('.')) continue
    if (n.startsWith('@')) {
      let inner = []
      try { inner = readdirSync(join(root, n)) } catch { /* unreadable scope: skip */ }
      for (const m of inner) if (!m.startsWith('.')) yield join(root, n, m)
      continue
    }
    yield join(root, n)
  }
}
function readJson(file) {
  const size = statSync(file).size
  if (size > MAX_JSON_BYTES) throw new Error(`file is larger than ${MAX_JSON_BYTES / 1024} KB`)
  return JSON.parse(readFileSync(file, 'utf8'))
}
/** Checks the built-in validator does not make: free-text and launch fields that the panel renders or a CLI would receive. */
function checkExtras(e) {
  if (e.note !== undefined && (!isStr(e.note) || e.note.length > 500)) throw new Error('note must be a string of at most 500 characters')
  if (e.models !== undefined && (!Array.isArray(e.models) || e.models.length > 50 || e.models.some((m) => !isStr(m) || m === '' || m.length > 128))) throw new Error('models must be a list of model id strings')
  if (e.approvals !== undefined && !['none', 'modes'].includes(e.approvals)) throw new Error('approvals must be "none" or "modes"')
  if (e.env !== undefined) {
    if (!isObj(e.env) || Object.keys(e.env).length > 20) throw new Error('env must be an object with at most 20 variables')
    for (const [k, v] of Object.entries(e.env)) {
      if (!ENV_NAME.test(k) || BAD_ENV.test(k)) throw new Error(`env variable ${JSON.stringify(k)} is not allowed`)
      if (!isStr(v) || v.length > 512) throw new Error(`env ${k} must be a string`)
    }
  }
  if (e.args.length > 30 || e.args.some((a) => a.length > 256)) throw new Error('args are too long')
  if (e.displayName.length > 64) throw new Error('displayName is longer than 64 characters')
  if (e.homepage.length > 300) throw new Error('homepage is too long')
}
/**
 * Untrusted agent data → a validated catalog entry (throws with the reason). Package data is untrusted:
 * trust-bearing fields are set here, never read. Used for installed files and for market previews alike.
 */
export function communityEntry(raw) {
  if (!isObj(raw)) throw new Error('agent file must contain one JSON object')
  const entry = { source: 'community', reviewed: false, verified: false }
  for (const k of COPIED) if (raw[k] !== undefined) entry[k] = raw[k]
  // checkEntry is not exported; parseCatalog validates the same entry wrapped in a catalog.
  const [ok] = parseCatalog(JSON.stringify({ format: 1, agents: [entry] }))
  checkExtras(ok)
  return ok
}
/**
 * Scan package directories under `roots` → { agents: [{ pkg: { name, version, dir, root }, entry }], rejected: [{ pkg, error }] }.
 * A directory without the field, or with an unreadable package.json, is ignored silently. Never throws.
 */
export function scanAgentPackages(roots) {
  const agents = [], rejected = [], seen = new Set()
  for (const root of roots) for (const dir of packageDirs(root)) {
    let pkg
    try { pkg = readJson(join(dir, 'package.json')) } catch { continue }
    const rel = pkg?.[FIELD]?.agent
    if (rel === undefined) continue
    const name = isStr(pkg.name) && pkg.name !== '' ? pkg.name : basename(dir)
    if (seen.has(name)) continue // the same package in a later root: the first one wins
    seen.add(name)
    const info = { name, version: isStr(pkg.version) ? pkg.version : '?', dir, root }
    try {
      if (pkg.bin !== undefined || pkg.directories?.bin !== undefined) throw new Error('agent packages are data only and may not declare "bin" (npm would link it where the plugin looks for CLIs)')
      if (!isStr(rel) || !/\.json$/i.test(rel)) throw new Error('agent must be a path to a .json file')
      const real = realpathSync(resolve(dir, rel)), base = realpathSync(dir)
      if (!real.startsWith(base + sep)) throw new Error('agent file escapes the package dir')
      if (!statSync(real).isFile()) throw new Error('agent is not a file')
      const raw = readJson(real)
      if (!isObj(raw)) throw new Error('agent file must contain one JSON object')
      agents.push({ pkg: info, entry: communityEntry(raw) })
    } catch (e) { rejected.push({ pkg: name, version: info.version, error: String(e?.message ?? e) }) }
  }
  return { agents, rejected }
}
/**
 * Built-in entries win on id AND on bin (id alone would let a package take over a built-in CLI under a new id);
 * among packages the first wins.
 *   { catalog, recipes, packages: [{ name, version, id, root }], rejected }
 * `recipes` is what scan() takes: the built-in ones plus one per package entry, flagged `community`.
 */
export function mergeCatalog(builtin, found, builtinRecipes = builtin.map(recipeOf)) {
  const ids = new Set(builtin.map((a) => a.id)), bins = new Set(builtin.map((a) => a.bin))
  const catalog = [...builtin], recipes = [...builtinRecipes], packages = [], rejected = [...found.rejected]
  for (const { pkg, entry } of found.agents) {
    if (ids.has(entry.id) || bins.has(entry.bin)) { rejected.push({ pkg: pkg.name, version: pkg.version, error: `id/bin ${entry.id}/${entry.bin} is already taken by a built-in agent or another package` }); continue }
    ids.add(entry.id); bins.add(entry.bin)
    catalog.push(entry)
    recipes.push(Object.freeze({ ...recipeOf(entry), community: true }))
    packages.push({ name: pkg.name, version: pkg.version, id: entry.id, root: pkg.root })
  }
  return { catalog, recipes, packages, rejected }
}
/** Built-in catalog + every agent package found now. `packages[].removable`: lives under <DSH_HOME>/agents, where remove works. */
export function loadAgentCatalog({ env = process.env, roots, platform = process.platform } = {}) {
  const r = roots ?? agentRoots({ env, platform })
  const merged = mergeCatalog(CATALOG, scanAgentPackages(r), RECIPES)
  const primary = r[0]
  return { ...merged, packages: merged.packages.map((p) => ({ name: p.name, version: p.version, id: p.id, removable: p.root === primary })) }
}
/** What the install route runs for `name`, as the UI shows it before asking (display only). */
export function agentPackagePlan(name, { env = process.env } = {}) {
  const prefix = agentsDir(env)
  return { packages: [name], prefix, command: commandLine(npmArgs(prefix, [name], { ignoreScripts: true })) }
}
/** The package directory of `name` under the primary root, or undefined. */
export function installedPackageDir(name, { env = process.env, platform = process.platform } = {}) {
  const dir = join(agentsModulesDir(env, platform), ...name.split('/'))
  try { return statSync(join(dir, 'package.json')).isFile() ? dir : undefined } catch { return undefined }
}
/** True when the package at `dir` declares the agent field. */
export function isAgentPackage(dir) {
  try { return readJson(join(dir, 'package.json'))?.[FIELD]?.agent !== undefined } catch { return false }
}
/** True when the package at `dir` declares a `bin` (or directories.bin); such a package is never kept. */
export function declaresBin(dir) {
  try { const p = readJson(join(dir, 'package.json')); return p?.bin !== undefined || p?.directories?.bin !== undefined } catch { return false }
}
