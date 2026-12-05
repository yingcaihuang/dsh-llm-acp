// lib/install.js — one-click install of a catalog agent (POST /api/llm-acp.install).
//
// Whitelist: only `install.npm` entries run, and only as
//     npm install -g --prefix <DSH_HOME>/agents <package…>
// through execFile with an argv array, never a shell, so no sudo is needed and the global npm
// directory stays untouched. Everything else in the catalog (`install.manual`) is display only.
//
//   agentsDir()/agentsBinDir()   where installs go and where their binaries land (scan() looks there)
//   findNpm()                    the npm to run: npm on POSIX; node.exe + npm-cli.js on Windows (npm.cmd cannot be spawned without a shell)
//   installPlan()                the exact command a catalog entry would run (what the UI shows before asking)
//   runInstall()                 one install at a time, with a timeout and bounded output
//   runRemove()                  npm rm -g --prefix <agentsDir> <package…>, through the same lock, timeout and output limit
//
// Agent packages (lib/agent-packages.js, data only) install with `ignoreScripts`: they need no lifecycle
// script, so none runs. CLI installs keep scripts (some CLIs download their binary in postinstall).
import { execFile } from 'node:child_process'
import { statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
const NPM_PACKAGE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/
export const INSTALL_TIMEOUT_MS = 300_000
/** Longest stdout+stderr kept for the error message (its tail: npm prints the cause last). */
export const OUTPUT_LIMIT = 8000
const MAX_BUFFER = 1024 * 1024
const isFile = (p) => { try { return statSync(p).isFile() } catch { return false } }
/** True for a package name that is safe to hand to npm as one argv element. */
export const validPackage = (name) => typeof name === 'string' && name.length <= 214 && !name.startsWith('-') && NPM_PACKAGE.test(name)
/** `<DSH_HOME>/agents`, the --prefix of every one-click install (same DSH_HOME convention as index.js). */
export function agentsDir(env = process.env, home = homedir()) {
  const dsh = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? env.DSH_HOME : join(env.HOME || home || '.', '.dsh')
  return join(dsh.replace(/[\\/]+$/, ''), 'agents')
}
/** Where npm puts executables for that prefix: <prefix>/bin, but the prefix itself on Windows. */
export function agentsBinDir(env = process.env, home = homedir(), platform = process.platform) {
  const dir = agentsDir(env, home)
  return platform === 'win32' ? dir : join(dir, 'bin')
}
/** Space-separated package list of a catalog entry → validated array; throws on any bad name. */
export function packagesOf(entry) {
  const list = String(entry?.install?.npm ?? '').split(' ').filter(Boolean)
  if (list.length === 0) throw new Error('this agent has no npm install info')
  for (const p of list) if (!validPackage(p)) throw new Error(`invalid npm package name ${JSON.stringify(p)}`)
  return list
}
/** The argv after the npm program for these packages. */
export const npmArgs = (prefix, packages, { ignoreScripts = false } = {}) => ['install', '-g', '--prefix', prefix, '--no-fund', '--no-audit', ...(ignoreScripts ? ['--ignore-scripts'] : []), ...packages]
/** The argv after the npm program that removes these packages from the prefix. */
export const npmRemoveArgs = (prefix, packages) => ['rm', '-g', '--prefix', prefix, '--no-fund', '--no-audit', ...packages]
/** An argv shown as one copyable command line (display only; nothing runs through a shell). */
export const commandLine = (args) => ['npm', ...args].map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')
/** What the install would run, as the UI shows it (display only; runInstall builds its own argv). */
export function installPlan(entry, { env = process.env, home = homedir() } = {}) {
  const packages = packagesOf(entry)
  const prefix = agentsDir(env, home)
  return { packages, prefix, command: commandLine(npmArgs(prefix, packages)) }
}
/**
 * The npm to run, searched in `dirs` (PATH, login-shell PATH, common dirs), or undefined when
 * there is none (a fresh machine without node).
 *   { command, args: [prefix args], dir }
 * POSIX: the `npm` script itself (its `#!/usr/bin/env node` finds node through the PATH runInstall builds).
 * Windows: npm.cmd needs a shell, so run node.exe on npm-cli.js, the way win32Launch does for shims.
 */
export function findNpm(dirs, { platform = process.platform, nodeDirs = [] } = {}) {
  for (const dir of dirs) {
    if (platform !== 'win32') {
      if (isFile(join(dir, 'npm'))) return { command: join(dir, 'npm'), args: [], dir }
      continue
    }
    const script = join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js')
    if (!isFile(script)) continue
    const node = [dir, ...nodeDirs].map((d) => join(d, 'node.exe')).find(isFile)
    if (node) return { command: node, args: [script], dir }
  }
  return undefined
}
/** The environment npm runs with: no user secrets, only what npm needs plus proxy/registry settings. */
export function installEnv(env, npmDir, platform = process.platform) {
  const keep = /^(?:PATH|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|SYSTEMROOT|SYSTEMDRIVE|COMSPEC|PATHEXT|TEMP|TMP|TMPDIR|LANG|LC_ALL|SHELL|(?:ALL|HTTPS?|NO)_PROXY|NPM_CONFIG_(?:REGISTRY|PROXY|HTTPS_PROXY|NOPROXY|CAFILE|STRICT_SSL|USERCONFIG|GLOBALCONFIG|CACHE))$/i
  const out = {}
  for (const [k, v] of Object.entries(env)) if (keep.test(k) && typeof v === 'string') out[k] = v
  const key = platform === 'win32' ? (Object.keys(out).find((k) => k.toUpperCase() === 'PATH') ?? 'Path') : 'PATH'
  out[key] = [npmDir, ...(out[key] ?? '').split(platform === 'win32' ? ';' : delimiter).filter(Boolean)].filter(Boolean).join(platform === 'win32' ? ';' : delimiter)
  return out
}
let running = false
/** True while an install is running. */
export const installing = () => running
/**
 * Install `packages` with npm under `prefix`. One at a time: a second call while one runs resolves
 * { ok: false, busy: true }. Never throws.
 *   { ok: true, output, ms }
 *   { ok: false, busy?, invalid?, timedOut?, code?, error, output, ms }   (output = raw npm text, tail only)
 */
export function runInstall({ ignoreScripts = false, ...o }) {
  return runNpm(o, (prefix, packages) => npmArgs(prefix, packages, { ignoreScripts }))
}
/** Remove `packages` from `prefix`; same lock, timeout, output limit and result shape as runInstall. */
export function runRemove(o) {
  return runNpm(o, npmRemoveArgs)
}
async function runNpm({ packages, prefix, npm, env = process.env, timeoutMs = INSTALL_TIMEOUT_MS, platform = process.platform }, argsOf) {
  if (!Array.isArray(packages) || packages.length === 0 || !packages.every(validPackage)) {
    return { ok: false, invalid: true, error: 'invalid npm package name', output: '', ms: 0 }
  }
  if (!npm) return { ok: false, error: 'npm was not found on this machine', output: '', ms: 0 }
  if (running) return { ok: false, busy: true, error: 'another install is running; wait for it to finish', output: '', ms: 0 }
  running = true
  const started = Date.now()
  try {
    return await new Promise((resolve) => {
      const done = (r) => resolve({ ...r, ms: Date.now() - started })
      try {
        execFile(npm.command, [...npm.args, ...argsOf(prefix, packages)], {
          timeout: timeoutMs, maxBuffer: MAX_BUFFER, windowsHide: true, killSignal: 'SIGTERM',
          env: installEnv(env, npm.dir, platform),
        }, (err, stdout, stderr) => {
          const output = clipTail(`${stdout ?? ''}${stderr ? `${stdout ? '\n' : ''}${stderr}` : ''}`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').trim())
          if (!err) return done({ ok: true, output })
          if (err.killed && err.signal) return done({ ok: false, timedOut: true, error: `npm did not finish within ${Math.round(timeoutMs / 1000)}s and was stopped`, output })
          const code = typeof err.code === 'number' ? err.code : undefined
          done({ ok: false, code, error: code !== undefined ? `npm exited with code ${code}` : `could not run npm: ${err.message}`, output })
        })
      } catch (e) { done({ ok: false, error: `could not run npm: ${e?.message ?? e}`, output: '' }) }
    })
  } finally { running = false }
}
function clipTail(text) {
  return text.length > OUTPUT_LIMIT ? `…(${text.length - OUTPUT_LIMIT} characters cut)\n${text.slice(-OUTPUT_LIMIT)}` : text
}
