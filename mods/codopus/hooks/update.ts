// Updating Codopus, the pure parts: it never installs by itself. A look only reads the version page on codopus.ai (one small
// fetch, with no model or agent in it), and the panel says when it names a newer version. Then three steps, each a press: Download
// fetches the release and checks it is what the release published, Install puts it in place (Claude Code's own steps for an
// installed copy, a fast-forward for a folder of the code), Reload switches a chat to it.

// The page that says which version is current: install/latest.json, made by build.mjs from plugin.json, which codopus.ai passes on as it is on main
export const VERSION_PAGE = 'https://www.codopus.ai/latest.json'
// How long the page may take to answer before the look counts it as not read
export const VERSION_WAIT = 30_000

// How often the Mac looks at the version page, and how long a look may hold the lock before another chat takes over
export const UPDATE_EVERY = 60 * 60 * 1000
export const UPDATE_LOOK = 15 * 60 * 1000
// How long after a chat loads before it looks, so a chat's start is never held up
export const UPDATE_AFTER = 2 * 60 * 1000
// What the Mac last learnt, kept at ~/.claude/codopus/update.json and shared by every chat on it
export type UpdateStamp = { at: number; version: string; result: string }

// The marketplace and plugin a copy was installed from, read off its folder: Claude Code keeps an installed copy at
// <plugins>/cache/<marketplace>/<plugin>/<version>. A copy loaded from anywhere else (a folder of its code, as its maker runs it)
// is left alone: nothing was installed there to update
export const installedFrom = (root: string): { plugins: string; marketplace: string; plugin: string } | undefined => {
  const [, plugins = '', marketplace = '', plugin = ''] = /^(.*\/plugins)\/cache\/([^/]+)\/([^/]+)\/[^/]+\/?$/.exec(root) ?? []
  return plugins && /^\w[\w.-]*$/.test(marketplace) && /^\w[\w.-]*$/.test(plugin) ? { plugins, marketplace, plugin } : undefined
}

// The scope this copy was installed at, read from installed_plugins.json by its folder; absent, `plugin update` takes the user's
export const scopeOf = (installed: string, id: string, root: string): string | undefined => {
  try {
    const entries: { scope?: string; installPath?: string }[] = JSON.parse(installed)?.plugins?.[id] ?? []
    const scope = entries.find(one => one.installPath?.replace(/\/$/, '') === root.replace(/\/$/, ''))?.scope
    return scope && /^(user|project|local)$/.test(scope) ? scope : undefined
  } catch {
    return undefined
  }
}

// The version the page names, or undefined for anything that is not one
export const versionOnPage = (text: string): string | undefined => {
  try {
    const version = JSON.parse(text)?.version
    return typeof version === 'string' && /^\d+(\.\d+){1,3}([-+][\w.]+)?$/.test(version) ? version : undefined
  } catch {
    return undefined
  }
}

// The version installed at the scope this copy was installed at, from installed_plugins.json (a chat that started before an update
// runs the old folder, but the Mac has the new one); without an entry, the version folder this copy runs from
export const installedVersionOf = (installed: string, id: string, root: string, scope?: string): string => {
  const folder = root.replace(/\/$/, '').split('/').at(-1) ?? ''
  try {
    const entries: { scope?: string; version?: string; installPath?: string }[] = (JSON.parse(installed)?.plugins?.[id] ?? []).filter(
      (one: { version?: unknown }) => typeof one?.version === 'string' && one.version,
    )
    // This very folder's entry first, then one at the scope it was installed at, then the user's
    const own = entries.find(one => one.installPath?.replace(/\/$/, '') === root.replace(/\/$/, ''))
    return (own ?? entries.find(one => one.scope === (scope ?? 'user')))?.version || folder
  } catch {
    return folder
  }
}

// The installed copy this chat would load if it started now, with the folder Claude Code put it in: this very folder's entry, else the
// project or local install of the folder the chat runs in (the nearest one), else the user's
export const copyOf = (installed: string, id: string, root: string, cwd = ''): { version: string; installPath?: string } | undefined => {
  try {
    const entries: { scope?: string; version?: string; installPath?: string; projectPath?: string }[] = (JSON.parse(installed)?.plugins?.[id] ?? []).filter(
      (one: { version?: unknown }) => typeof one?.version === 'string' && one.version,
    )
    const trim = (path = '') => path.replace(/\/$/, '')
    const own = entries.find(one => trim(one.installPath) === trim(root))
    const inFolder = entries
      .filter(one => one.scope !== 'user' && one.projectPath && (trim(cwd) === trim(one.projectPath) || trim(cwd).startsWith(`${trim(one.projectPath)}/`)))
      .sort((x, y) => trim(y.projectPath).length - trim(x.projectPath).length)[0]
    const one = own ?? inFolder ?? entries.find(one => one.scope === 'user')
    return one?.version ? { version: one.version, installPath: one.installPath ? trim(one.installPath) : undefined } : undefined
  } catch {
    return undefined
  }
}

// How often an open chat looks whether a newer copy is installed, and how long before a chat asks again for a reload to the same
// version (one that brought back the old copy, or was refused)
export const RELOAD_EVERY = 20_000
export const RELOAD_AGAIN = 10 * 60 * 1000

// Whether a chat running `loaded` reloads to the installed copy: a newer one, whole on disk (its manifest names that version), and
// not already asked for in this chat within RELOAD_AGAIN
export const isReloadDue = (
  loaded: string,
  copy: { version: string; installPath?: string } | undefined,
  manifest: string,
  before: { version?: unknown; at?: unknown } | undefined,
  now: number,
) => {
  if (!loaded || !copy?.version || !isNewer(copy.version, loaded)) return false
  if (copy.installPath && versionIn(manifest) !== copy.version) return false
  const at = typeof before?.at === 'number' && Number.isFinite(before.at) ? before.at : undefined
  return !(at !== undefined && before?.version === copy.version && now >= at && now - at < RELOAD_AGAIN)
}
// The moment a chat moves to a newer version, UPDATED_FOR long: the octopus turns blue and jumps (its own animation, played by the
// surface), the name line says "Codopus updated" in blue and, from UPDATED_SAYS, the new version; a sound plays once; then all is
// as before. The look changes only at UPDATED_SAYS and UPDATED_FOR, so the moment adds no drawings of its own between them: the
// desktop app drops a drawing it asked for once the next change is announced, so a moment redrawn each 150 ms never reached a chat
// run over ssh, whose drawings take longer than that to come back. Its drawings then have as long as the panel's own beat allows. A panel first drawn later than UPDATED_LATE after the load shows nothing of it
export const UPDATED_FOR = 5000
export const UPDATED_SAYS = 2500
export const UPDATED_LATE = 10 * 60 * 1000

// The version this chat ran before this load, when the load moved it to a newer one: the version the chat last loaded (kept
// through a reload), else, for a chat whose last copy kept none, the reload it asked for (reloads/<chat>.json) to this very
// version, if recent
export const updatedFrom = (loaded: string, ran: string, mark: { version?: unknown; from?: unknown; at?: unknown } | undefined, now: number) => {
  const asked =
    mark?.version === loaded && typeof mark.from === 'string' && typeof mark.at === 'number' && now >= mark.at && now - mark.at < UPDATED_LATE ? mark.from : ''
  const before = ran || asked
  return loaded && before && isNewer(loaded, before) ? before : ''
}

// What the name line shows `t` after the moment began, as pieces; nothing once it is over. First "Codopus updated" in blue, then
// "Codopus v<to>" in blue. Only the version moved to is ever shown: no number rolls through others on its way, which read as a
// version that does not exist (0.2.63 to 0.2.64 showed v0.2.65 to v0.2.69)
export type UpdatedPiece = { text: string }
export const updatedLook = (to: string, t: number): UpdatedPiece[] | undefined => {
  if (!(t >= 0 && t < UPDATED_FOR) || !to) return undefined
  return [{ text: 'Codopus' }, { text: t >= UPDATED_SAYS ? `v${to}` : 'updated' }]
}
// The octopus of the moment: the happy one in the workflow blue, its jump played over the whole moment, resting on its last picture,
// and drawn closer, so it is as big as the octopus at rest (the happy drawing leaves room round it for its arms and sparkles)
export const updatedArt = (happy: string, blue: string) =>
  happy.replace('viewBox="0 0 24 24"', 'viewBox="1 -1 22 22"').replaceAll('#4EBA65', blue).replaceAll('dur="2s"', `dur="${UPDATED_FOR / 4000}s" repeatCount="4"`)
const nameIn = (manifest: string) => {
  try {
    const name = JSON.parse(manifest)?.name
    return typeof name === 'string' && /^[\w.-]+$/.test(name) ? name : ''
  } catch {
    return ''
  }
}
const versionIn = (manifest: string) => {
  try {
    return String(JSON.parse(manifest)?.version ?? '')
  } catch {
    return ''
  }
}

// Claude Code's two steps for an installed copy, in order: refresh the marketplace's copy, then update the mod from it, at the scope
// it was installed at
export const updateSteps = (engine: string, from: { marketplace: string; plugin: string }, scope?: string): [string[], string[]] => [
  [engine, 'plugin', 'marketplace', 'update', from.marketplace],
  [engine, 'plugin', 'update', `${from.plugin}@${from.marketplace}`, ...(scope ? ['--scope', scope] : [])],
]

// ---- What a release published ----

// The version page as the release made it (build.mjs): the version, git's fingerprint of the mod's folder as released (`tree`), its
// size in bytes, and the newest versions with the first line of each one's changes. Read strictly: a page without a fingerprint
// is no release a download can be checked against, and every line is plain text of a bounded length
// `exec`: the files of the mod's folder the release has as runnable, which a disk that keeps no such mark (Windows') needs to be told
// of before its copy's fingerprint can match `tree`; a page from before it has none
export type Published = { version: string; tree: string; size: number; versions: { version: string; line: string; more: number }[]; exec?: string[] }
const EXEC_PATH = /^[\w.@+-]+(?: [\w.@+-]+)*(?:\/[\w.@+-]+(?: [\w.@+-]+)*)*$/
const VERSION_RE = /^\d{1,4}(?:\.\d{1,6}){1,3}$/
export const isVersion = (text: unknown): text is string => typeof text === 'string' && VERSION_RE.test(text)
export const isTree = (text: unknown): text is string => typeof text === 'string' && /^[0-9a-f]{40}$|^[0-9a-f]{64}$/.test(text)
const plainLine = (text: unknown, most = 140) =>
  typeof text === 'string'
    ? text
        .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, most)
    : ''
export const publishedOf = (text: string): Published | undefined => {
  try {
    const page = JSON.parse(text) as { version?: unknown; tree?: unknown; size?: unknown; versions?: unknown; exec?: unknown }
    if (!isVersion(page?.version) || !isTree(page.tree)) return undefined
    const versions = (Array.isArray(page.versions) ? page.versions : [])
      .slice(0, 60)
      .filter((one): one is { version: string; line?: unknown; more?: unknown } => isVersion((one as { version?: unknown })?.version))
      .map(one => ({ version: one.version, line: plainLine(one.line), more: Math.max(0, Math.min(99, Math.floor(Number(one.more) || 0))) }))
    const size = Number(page.size)
    // (each a plain path inside the folder: never from the root, never one that climbs out)
    const exec = Array.isArray(page.exec) ? page.exec.filter((one): one is string => typeof one === 'string' && one.length <= 300 && EXEC_PATH.test(one) && one.split('/').every(part => part !== '..' && part !== '.')).slice(0, 500) : undefined
    return { version: page.version, tree: page.tree, size: Number.isFinite(size) && size > 0 ? Math.floor(size) : 0, versions, ...(exec ? { exec } : {}) }
  } catch {
    return undefined
  }
}
// The versions a chat running `loaded` has not had, newest first, as the page lists them (the page's own version always among them)
export const missedOn = (page: Published, loaded: string) => {
  const listed = page.versions.filter(one => isNewer(one.version, loaded))
  return listed.some(one => one.version === page.version) || !isNewer(page.version, loaded) ? listed : [{ version: page.version, line: '', more: 0 }, ...listed]
}
// A size as people read it
export const sizeText = (bytes: number) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : bytes >= 1e3 ? `${Math.round(bytes / 1e3)} KB` : `${bytes} bytes`)

// ---- Where this chat's copy comes from, and what updating it means there ----

// An installed copy whose marketplace is a git clone Claude Code keeps (installed from GitHub): a download fetches the release into
// that clone, Install runs Claude Code's own two steps. A folder of the code that is Codopus's main checkout (a chat run from it,
// or an installed copy whose marketplace is that folder): a download fetches the release into its git, Install moves the folder's
// main forward to it, a fast-forward only. Anything else is said as it is, and offered nothing
export type Source =
  | { kind: 'clone'; repo: string; sub: string; plugins: string; marketplace: string; plugin: string; scope?: string }
  | { kind: 'folder'; repo: string; sub: string; runs: 'folder' | 'copy'; record?: { plugins: string; marketplace: string; plugin: string; scope?: string } }
  | { kind: 'none'; why: string }

// What one step needs of the Mac, so the panel's presses and the tests run the very same steps
export type LookIo = {
  read: (path: string) => Promise<string>
  write: (path: string, text: string) => Promise<unknown>
  run: (argv: string[], timeoutMs: number) => Promise<{ exitCode: number; stdout: string; stderr: string }>
  page: () => Promise<{ ok: boolean; status: number; text: string }>
  now: () => Promise<number>
  log: (text: string) => Promise<unknown>
  wait?: (ms: number) => Promise<unknown>
}
const gitIn = (io: Pick<LookIo, 'run'>, folder: string) => (args: string[], timeoutMs = 20_000) =>
  io
    .run(['env', 'GIT_TERMINAL_PROMPT=0', 'GIT_ASKPASS=true', 'GIT_SSH_COMMAND=ssh -o BatchMode=yes', 'git', '-C', folder, ...args], timeoutMs)
    .catch(err => ({ exitCode: -1, stdout: '', stderr: String(err) }))
const lastLine = (out: { stdout: string; stderr: string }) => `${out.stderr || out.stdout}`.trim().split(/[\r\n]/).at(-1)?.trim().replace(/^(fatal|error): /, '').slice(0, 140) ?? ''

// A folder of the code is offered a release only as Codopus's own main checkout on main, following an online main: a worktree, a
// branch other than main or another repo is never reached by a release, so a download there would not change what the chat runs.
// What it is, or why it is not offered, in plain words
// A main checkout left on a commit its online main already holds, with main itself behind that, is no test copy: something only
// looked at a released commit there (a task did on 18 Nov), so Install moves it forward and puts it back on main (`detached`)
export type FolderReady = { ok: true; branch: string; upstream: string; detached?: boolean } | { ok: false; why: string; what: string }
// Says clear when the git folder it is handed holds no bisect or rebase under way
export const MID_WAY = 'for f in BISECT_LOG rebase-merge rebase-apply; do [ -e "$1/$f" ] && exit 0; done; echo clear'
export const folderReady = async (io: Pick<LookIo, 'run'>, folder: string): Promise<FolderReady> => {
  const git = gitIn(io, folder)
  if ((await git(['rev-parse', '--show-toplevel'])).exitCode !== 0) return { ok: false, what: "Codopus code that Update can't change", why: "it isn't Codopus's released code" }
  if ((await git(['ls-files', '--error-unmatch', ':/mods/codopus/.claude-plugin/plugin.json'])).exitCode !== 0)
    return { ok: false, what: "Codopus code that Update can't change", why: "it is part of another project's code" }
  const [gitDir = '', commonDir = ''] = (await git(['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'])).stdout.trim().split('\n')
  // Names as plain words of a bounded length: they are shown in the panel
  const named = (text: string) => text.replace(/[^\w./-]/g, '').slice(0, 40)
  const branch = named((await git(['symbolic-ref', '-q', '--short', 'HEAD'])).stdout.trim())
  if (gitDir.trim() !== commonDir.trim())
    return { ok: false, what: 'a copy of Codopus that a task is changing', why: 'Update leaves it alone. It gets the newest version when that task is merged' }
  if (!branch) {
    const upstream = named((await git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', 'main@{u}'])).stdout.trim())
    // Never in the middle of a bisect or a rebase, which keep their place on no branch
    const clear = await io.run(['sh', '-c', MID_WAY, 'sh', gitDir.trim()], 20_000).catch(() => ({ exitCode: 1, stdout: '', stderr: '' }))
    const isMidWay = clear.stdout.trim() !== 'clear'
    const isReleased =
      !isMidWay &&
      /^[^/]+\/main$/.test(upstream) &&
      (await git(['merge-base', '--is-ancestor', 'HEAD', upstream])).exitCode === 0 &&
      (await git(['merge-base', '--is-ancestor', 'refs/heads/main', upstream])).exitCode === 0
    return isReleased ? { ok: true, branch: 'main', upstream, detached: true } : { ok: false, what: 'a test copy of Codopus', why: 'Update leaves it alone' }
  }
  const upstream = named((await git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])).stdout.trim())
  if (branch !== 'main' || !/^[^/]+\/main$/.test(upstream))
    return { ok: false, what: 'a test copy of Codopus', why: 'Update leaves it alone' }
  return { ok: true, branch, upstream }
}

// ---- The three steps: Download, Install, Reload ----

// Where the steps stand on this Mac, kept in update-steps.json so a reload or another chat shows the same. Only its shape is kept:
// a version, a stage, a commit and a fingerprint, numbers, and why a step failed as one of FAILS, never a text to show, as any
// program can write the file. Nothing in it is trusted to install: Install reads the version page again and checks the download
// against it once more
export type Stage = 'downloading' | 'downloaded' | 'installing' | 'installed' | 'failed'
export const FAILS = {
  page: "Codopus couldn't read the version page on codopus.ai",
  unchecked: "the version page doesn't say how to check the download",
  fetch: "the release couldn't be downloaded from GitHub",
  mismatch: "the download didn't match the release, so Codopus deleted it",
  'own-commits': "your copy of Codopus has changes this version doesn't have, so Update leaves it alone",
  overwrite: 'your copy of Codopus has changes in files this version changes. Ask a chat to set them aside, then press Try again',
  moved: "Codopus couldn't put the new version in place",
  install: "Claude Code couldn't install it",
  'installed-mismatch': "Claude Code's copy didn't match the release, so Codopus put the old one back",
  'newer-out': 'a newer version came out since this one was downloaded',
  stopped: 'the update stopped when its chat closed or reloaded',
  busy: 'another chat is updating Codopus right now',
  gone: 'the download is no longer there',
  'kept-copy': "your own changes kept Claude Code's copy on the old version. Ask a chat to set them aside, then press Try again",
} as const
export type Fail = keyof typeof FAILS
export type Steps = { version: string; stage: Stage; at: number; commit?: string; tree?: string; fail?: Fail; step?: 'download' | 'install'; pct?: number; got?: number; from?: string }
export const stepsOf = (text: string): Steps | undefined => {
  try {
    const v = JSON.parse(text) as Record<string, unknown>
    const stages: Stage[] = ['downloading', 'downloaded', 'installing', 'installed', 'failed']
    if (!isVersion(v?.version) || !stages.includes(v.stage as Stage) || typeof v.at !== 'number') return undefined
    const commit = typeof v.commit === 'string' && /^[0-9a-f]{40}$|^[0-9a-f]{64}$/.test(v.commit) ? v.commit : undefined
    const fail = typeof v.fail === 'string' && v.fail in FAILS ? (v.fail as Fail) : undefined
    const num = (n: unknown, most: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(most, n)) : undefined)
    return {
      version: v.version,
      stage: v.stage as Stage,
      at: v.at,
      ...(commit ? { commit } : {}),
      ...(isTree(v.tree) ? { tree: v.tree } : {}),
      ...(fail ? { fail } : {}),
      ...(v.step === 'download' || v.step === 'install' ? { step: v.step } : {}),
      ...(num(v.pct, 100) !== undefined ? { pct: num(v.pct, 100) } : {}),
      ...(num(v.got, 1e10) !== undefined ? { got: num(v.got, 1e10) } : {}),
      ...(isVersion(v.from) ? { from: v.from } : {}),
    }
  } catch {
    return undefined
  }
}
// What a step that failed left as it was
export const keptSaid = (fail: Fail, loaded: string) =>
  fail === 'installed-mismatch' ? `New chats keep v${loaded}.` : fail === 'kept-copy' ? `This chat still runs v${loaded}.` : `Nothing changed: this chat still runs v${loaded}.`
// Why Update could not update this chat, where Update's own words differ from FAILS'
export const ONE_PRESS_FAILS: Partial<Record<Fail, string>> = {
  'newer-out': 'a newer version came out while Codopus was updating',
  gone: 'the new version is no longer there',
}
// A step under way that has said nothing for this long has stopped: its chat closed or reloaded mid-way
export const STEP_STALE = 90_000

// git's own progress as a download comes: the percent of what it receives and how much so far, then of resolving what came
export const fetchProgress = (said: string): { pct: number; got: number; phase: 'receiving' | 'resolving' } | undefined => {
  const lines = said.split(/[\r\n]+/).filter(Boolean)
  for (const line of lines.reverse()) {
    const got = /Receiving objects:\s+(\d{1,3})%[^,]*(?:,\s+([\d.]+)\s+(KiB|MiB|GiB|bytes))?/.exec(line)
    if (got) {
      const n = Number(got[2] ?? 0)
      const unit = { bytes: 1, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3 }[(got[3] ?? 'bytes') as 'bytes'] ?? 1
      return { pct: Math.min(100, Number(got[1])), got: Math.round(n * unit), phase: 'receiving' }
    }
    const resolving = /Resolving deltas:\s+(\d{1,3})%/.exec(line)
    if (resolving) return { pct: Math.min(100, Number(resolving[1])), got: 0, phase: 'resolving' }
  }
  return undefined
}

// git's fingerprint of a folder as it is on disk, every file counted, whatever ignore files in it say (a folder that ignores itself
// would otherwise hide what it holds), but for what the engine itself makes in each copy it keeps: its `.in_use` and
// `.orphaned_at` marks and the types it writes in `.claude-plugin/types`. So a copy Claude Code installed is compared with the
// release's `tree` file for file. A disk that keeps no mark of which files run (Windows') has git count every file as one that does
// not: there the files the release has as runnable (`runnable`, one path a line, in $2) are counted as such, and any other change
// still shows
export const TREE_OF_FOLDER =
  'd=$(mktemp -d) || exit 1; trap \'rm -rf "$d"\' EXIT; git init -q --bare "$d/g" || exit 1; ' +
  'GIT_DIR="$d/g" GIT_INDEX_FILE="$d/i" GIT_WORK_TREE="$1" git -C "$1" -c core.excludesFile=/dev/null add -A -f -- . ":(exclude).in_use" ":(exclude).orphaned_at" ":(exclude).claude-plugin/types" >/dev/null 2>&1 || exit 1; ' +
  'if [ -n "${2:-}" ]; then printf \'%s\\n\' "$2" | GIT_DIR="$d/g" GIT_INDEX_FILE="$d/i" GIT_WORK_TREE="$1" git -C "$1" update-index --chmod=+x --stdin >/dev/null 2>&1 || exit 1; fi; ' +
  'GIT_DIR="$d/g" GIT_INDEX_FILE="$d/i" GIT_WORK_TREE="$1" git -C "$1" write-tree'
export const treeOfFolder = async (io: Pick<LookIo, 'run'>, folder: string, runnable: string[] = []) => {
  const out = await io.run(['sh', '-c', TREE_OF_FOLDER, 'sh', folder, ...(runnable.length ? [runnable.join('\n')] : [])], 60_000).catch(() => ({ exitCode: 1, stdout: '', stderr: '' }))
  const tree = out.exitCode === 0 ? out.stdout.trim() : ''
  return isTree(tree) ? tree : ''
}

// The ref a download is kept under in the repo's git, apart from its branches and tags, so nothing the person has is touched
export const DOWNLOAD_REF = 'refs/codopus/update'
// Where git's progress goes while a download runs, read as it comes
export type Progress = (p: { pct: number; got: number; phase: 'receiving' | 'resolving' | 'checking' }) => unknown

// Download: the release's tag fetched into DOWNLOAD_REF, then checked against the page: the mod's folder in it must be the very tree
// the release published, and its manifest that version. Nothing the chat runs, no branch and no working file changes; one that does
// not match is thrown away. A folder also says whether its main can move forward to it
export type Downloaded = { ok: true; commit: string } | { ok: false; fail: Fail; detail: string }
export const download = async (io: LookIo, src: Exclude<Source, { kind: 'none' }>, page: Published, progressFile: string, onProgress?: Progress): Promise<Downloaded> => {
  const git = gitIn(io, src.repo)
  const tag = `v${page.version}`
  const fetching = io
    .run(['sh', '-c', '"$@" 2>"$0"', progressFile, 'env', 'GIT_TERMINAL_PROMPT=0', 'GIT_ASKPASS=true', 'GIT_SSH_COMMAND=ssh -o BatchMode=yes', 'git', '-C', src.repo, 'fetch', '--progress', '--no-tags', '--no-write-fetch-head', 'origin', `+refs/tags/${tag}:${DOWNLOAD_REF}`], 600_000)
    .catch(err => ({ exitCode: -1, stdout: '', stderr: String(err) }))
  let isDone = false
  void fetching.then(() => (isDone = true))
  while (!isDone && io.wait) {
    await Promise.race([fetching, io.wait(700)])
    const p = fetchProgress(await io.read(progressFile).catch(() => ''))
    if (p && !isDone) await onProgress?.(p)
  }
  const fetched = await fetching
  const said = await io.read(progressFile).catch(() => '')
  if (fetched.exitCode !== 0) return { ok: false, fail: 'fetch', detail: lastLine({ stdout: '', stderr: said || fetched.stderr }) }
  await onProgress?.({ pct: 100, got: fetchProgress(said)?.got ?? 0, phase: 'checking' })
  const commit = (await git(['rev-parse', '--verify', '-q', `${DOWNLOAD_REF}^{commit}`])).stdout.trim()
  const tree = commit ? (await git(['rev-parse', '--verify', '-q', `${commit}:${src.sub}`])).stdout.trim() : ''
  const manifest = commit ? (await git(['show', `${commit}:${src.sub}/.claude-plugin/plugin.json`])).stdout : ''
  if (!commit || tree !== page.tree || versionIn(manifest) !== page.version) {
    await git(['update-ref', '-d', DOWNLOAD_REF])
    await io.log(`Codopus ${page.version} download thrown away: its folder is ${tree || 'missing'}, the release published ${page.tree}`)
    return { ok: false, fail: 'mismatch', detail: '' }
  }
  if (src.kind === 'folder' && (await git(['merge-base', '--is-ancestor', 'HEAD', commit])).exitCode !== 0) return { ok: false, fail: 'own-commits', detail: '' }
  await io.log(`Codopus ${page.version} downloaded into ${src.repo} and checked: it is the tree the release published (${page.tree})`)
  return { ok: true, commit }
}

// Install: the download checked once more against the version page read now, then, for a clone, Claude Code's own two steps and the
// copy they installed checked file for file, its record put back as it was when it is not the release; for a folder, its main moved
// forward to the download, a fast-forward only, which git refuses before it changes anything when work in the folder would be lost.
// `dirty` says the folder has uncommitted changes, which stay, and which a chat run from it loads on top. `hasNoModes`: a disk that
// keeps no mark of which files run (Windows'), where the copy is checked with the release's own runnable files (TREE_OF_FOLDER): the
// page's `exec`, else, from a page without it, those of the release's commit itself
export type Installed = { ok: true; version: string; dirty: boolean } | { ok: false; fail: Fail; detail: string }
export const install = async (io: LookIo, src: Exclude<Source, { kind: 'none' }>, page: Published, commit: string, engine: string, hasNoModes = false): Promise<Installed> => {
  const git = gitIn(io, src.repo)
  // The commit is the one this repo's download ref holds, and the release's own tag online, whatever a file said: its whole tree is
  // what a folder moves to, not only the mod's part of it
  const held = (await git(['rev-parse', '--verify', '-q', `${DOWNLOAD_REF}^{commit}`])).stdout.trim()
  if (!held || held !== commit) return { ok: false, fail: 'gone', detail: '' }
  const tree = (await git(['rev-parse', '--verify', '-q', `${commit}:${src.sub}`])).stdout.trim()
  if (!tree) return { ok: false, fail: 'gone', detail: '' }
  if (tree !== page.tree) return { ok: false, fail: 'mismatch', detail: '' }
  const tagged = (await git(['ls-remote', 'origin', `refs/tags/v${page.version}^{}`, `refs/tags/v${page.version}`], 60_000)).stdout
  const tagCommit = (tagged.split('\n').find(one => one.endsWith('^{}')) ?? tagged.split('\n')[0] ?? '').split(/\s/)[0] ?? ''
  if (!tagCommit) return { ok: false, fail: 'fetch', detail: 'GitHub did not answer' }
  if (tagCommit !== commit) return { ok: false, fail: 'mismatch', detail: '' }
  const record = src.kind === 'clone' ? src : src.record
  // Claude Code's steps, then what they installed checked; a copy that isn't the release has its record put back
  const viaClaudeCode = async (rec: NonNullable<typeof record>): Promise<Installed | undefined> => {
    const path = `${rec.plugins}/installed_plugins.json`
    const before = await io.read(path).catch(() => '')
    const id = `${rec.plugin}@${rec.marketplace}`
    for (const step of updateSteps(engine, rec, rec.scope)) {
      const out = await io.run(step, 300_000).catch(err => ({ exitCode: -1, stdout: '', stderr: String(err) }))
      if (out.exitCode !== 0) return { ok: false, fail: 'install', detail: lastLine(out) }
    }
    // The entry at the scope the update ran at, which must now name this version
    const text = await io.read(path).catch(() => '')
    const copy = (() => {
      try {
        const entries = (JSON.parse(text)?.plugins?.[id] ?? []) as { scope?: unknown; version?: unknown; installPath?: unknown }[]
        return entries.find(one => (one?.scope ?? 'user') === (rec.scope ?? 'user'))
      } catch {
        return undefined
      }
    })()
    const installPath = typeof copy?.installPath === 'string' && copy.version === page.version ? copy.installPath : ''
    const runnable = !hasNoModes
      ? []
      : (page.exec ??
        (await git(['ls-tree', '-r', `${commit}:${src.sub}`])).stdout
          .split('\n')
          .filter(line => line.startsWith('100755 '))
          .map(line => line.slice(line.indexOf('\t') + 1))
          .filter(Boolean))
    const got = installPath ? await treeOfFolder(io, installPath, runnable) : ''
    if (got === page.tree) return undefined
    if (before) await io.write(path, before)
    await io.log(`Codopus ${page.version}: the copy Claude Code installed (${installPath || 'none'}) is ${got || 'unreadable'}, not the release's ${page.tree}; its record was put back`)
    return { ok: false, fail: 'installed-mismatch', detail: '' }
  }
  if (src.kind === 'clone') {
    // Claude Code's refresh takes whatever is newest online: only when that is still this release are its steps run
    const online = (await git(['ls-remote', 'origin', 'HEAD'], 60_000)).stdout.trim().split(/\s/)[0] ?? ''
    if (!online) return { ok: false, fail: 'fetch', detail: 'GitHub did not answer' }
    if (online !== commit) return { ok: false, fail: 'newer-out', detail: '' }
    const failed = await viaClaudeCode(src)
    return failed ?? { ok: true, version: page.version, dirty: false }
  }
  const ready = await folderReady(io, src.repo)
  if (!ready.ok) return { ok: false, fail: 'moved', detail: ready.why }
  if ((await git(['merge-base', '--is-ancestor', 'HEAD', commit])).exitCode !== 0) return { ok: false, fail: 'own-commits', detail: '' }
  // Left on a released commit: main must reach the release by a fast-forward too, and is moved there only from the very commit read
  const main = ready.detached ? (await git(['rev-parse', '-q', '--verify', 'refs/heads/main'])).stdout.trim() : ''
  if (ready.detached && (!main || (await git(['merge-base', '--is-ancestor', main, commit])).exitCode !== 0)) return { ok: false, fail: 'own-commits', detail: '' }
  const merged = await git(['merge', '--ff-only', '--quiet', commit], 120_000)
  if (merged.exitCode !== 0) {
    const said = `${merged.stderr}\n${merged.stdout}`
    return /would be overwritten/.test(said) ? { ok: false, fail: 'overwrite', detail: '' } : { ok: false, fail: 'moved', detail: lastLine(merged) }
  }
  if (ready.detached) {
    const moved = await git(['update-ref', '-m', `Codopus ${page.version}`, 'refs/heads/main', commit, main])
    const back = moved.exitCode === 0 ? await git(['symbolic-ref', 'HEAD', 'refs/heads/main']) : moved
    if (back.exitCode !== 0) return { ok: false, fail: 'moved', detail: lastLine(back) }
  }
  const status = await git(['status', '--porcelain', '--untracked-files=no', '--', src.sub])
  const dirty = status.exitCode !== 0 || Boolean(status.stdout.trim())
  // An installed copy made from the folder is copied from it as it is on disk: with uncommitted changes there it is left as it was
  if (src.runs === 'copy' && dirty) {
    await io.log(`Codopus updated to ${page.version}, but changes of your own kept Claude Code's copy as it was`)
    return { ok: false, fail: 'kept-copy', detail: '' }
  }
  await io.log(`Codopus updated to ${page.version}${dirty ? ', with changes of your own kept' : ''}`)
  // Claude Code's record of the folder follows it, only from a folder with nothing uncommitted, as it copies the folder as it is
  if (src.record && !dirty) {
    const failed = await viaClaudeCode(src.record)
    if (failed) return failed
  }
  return { ok: true, version: page.version, dirty }
}

// The marketplace a copy run from a folder belongs to, when Claude Code knows that folder as a directory marketplace: its record
// then follows the folder too, so /plugin and new installs agree with it
export const folderMarketplace = (known: string, root: string): string | undefined => {
  try {
    const trim = (path = '') => path.replace(/\/+$/, '')
    const entries = Object.entries(JSON.parse(known) ?? {}) as [string, { source?: { source?: string; path?: string } }][]
    const found = entries.find(([name, one]) => /^[\w.-]+$/.test(name) && one?.source?.source === 'directory' && one.source.path && (trim(root) === trim(one.source.path) || trim(root) === `${trim(one.source.path)}/mods/codopus`))
    return found?.[0]
  } catch {
    return undefined
  }
}

// ---- The notice: one line of where updating stands for this chat ----

// What the panel says, worked out from what is true now: the version this chat runs, the version the Mac has (installed, or the
// folder it runs from), what the last look saw, the steps file, and what the person put off or skipped. `reload` is a chat behind
// what the Mac has, said only while nothing newer than that is out; `cannot` a set-up a release never reaches
// Whether a notice offers a version newer than the one the Mac has ready: that one is then not said to be ready
export const isPastReady = (n: Notice | undefined, installed: string) => Boolean(n && n.kind !== 'reload' && isVersion(installed) && isNewer(n.version, installed))
export type Notice =
  | { kind: 'available'; version: string; count: number }
  | { kind: 'downloading'; version: string; pct?: number; got?: number }
  | { kind: 'downloaded'; version: string; commit: string }
  | { kind: 'installing'; version: string }
  | { kind: 'reload'; version: string }
  | { kind: 'failed'; version: string; fail: Fail; step: 'download' | 'install' }
  | { kind: 'cannot'; version: string; what: string; why: string }
export const noticeOf = (at: {
  loaded: string
  installed: string
  seen: string
  steps?: Steps
  page?: Published
  skipped?: string
  later?: { version: string; until: number }
  cannot?: { what: string; why: string }
  now: number
}): Notice | undefined => {
  const { loaded, installed, steps, now } = at
  if (!isVersion(loaded)) return undefined
  const isPut = (version: string) => Boolean(at.later && at.later.version === version && now < at.later.until)
  const out = [at.seen, at.page?.version].filter(isVersion).sort((a, b) => (isNewer(a, b) ? -1 : 1))[0] ?? ''
  const isOut = (version: string) => isNewer(version, loaded) && !(isVersion(at.skipped) && !isNewer(version, at.skipped)) && !isPut(version)
  // What the Mac has, when that is newer than this chat runs
  const has = isVersion(installed) && isNewer(installed, loaded) ? installed : loaded
  // The Mac has a newer copy than this chat runs: what is left is this chat's reload. Not while a still newer one is out (8 Dec: 0.2.422
  // was said to be ready beside 0.2.423 out, two updates for one): then the newest is offered, and one update lands on it
  if (has !== loaded && !(out && isNewer(out, has) && isOut(out))) return isPut(has) ? undefined : { kind: 'reload', version: has }
  // A step on this Mac, for a version still newer than this chat's and the Mac's, and no older than the newest out
  if (steps && isNewer(steps.version, has) && !(out && isNewer(out, steps.version))) {
    const isLive = now - steps.at < STEP_STALE && now >= steps.at
    if (steps.stage === 'downloading' || steps.stage === 'installing')
      return isLive
        ? steps.stage === 'downloading'
          ? { kind: 'downloading', version: steps.version, pct: steps.pct, got: steps.got }
          : { kind: 'installing', version: steps.version }
        : isPut(steps.version) ? undefined : { kind: 'failed', version: steps.version, fail: 'stopped', step: steps.stage === 'downloading' ? 'download' : 'install' }
    if (isPut(steps.version)) return undefined
    if (steps.stage === 'downloaded' && steps.commit) return { kind: 'downloaded', version: steps.version, commit: steps.commit }
    if (steps.stage === 'failed' && steps.fail) return { kind: 'failed', version: steps.version, fail: steps.fail, step: steps.step ?? 'download' }
  }
  if (!out || !isOut(out)) return undefined
  if (at.cannot) return { kind: 'cannot', version: out, ...at.cannot }
  const count = at.page && at.page.version === out ? missedOn(at.page, loaded).length : 1
  return { kind: 'available', version: out, count: Math.max(1, count) }
}

// How often the look may run, as Config offers it, in hours; anything else is the hour as shipped
export const LOOK_EVERY_HOURS = [1, 6, 24, 168] as const
export const lookEveryOf = (hours: unknown) => ((LOOK_EVERY_HOURS as readonly number[]).includes(Number(hours)) ? Number(hours) : 1) * 3_600_000

// Whether a look is due: none yet, or the last one is older than `every` (a clock moved back counts as due)
export const isUpdateDue = (stamp: UpdateStamp | undefined, now: number, every = UPDATE_EVERY) => !stamp || now - stamp.at >= every || now < stamp.at

// Whether version a is newer than b, by its dotted numbers
export const isNewer = (a: string, b: string) => {
  const pa = a.split(/[.-]/).map(n => parseInt(n, 10) || 0)
  const pb = b.split(/[.-]/).map(n => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0)
  return false
}

export const stampOf = (text: string): UpdateStamp | undefined => {
  try {
    const v = JSON.parse(text)
    return typeof v?.at === 'number' ? { at: v.at, version: String(v.version ?? ''), result: String(v.result ?? '') } : undefined
  } catch {
    return undefined
  }
}

// ---- Claude Code's own program on Windows ----

// What a look for it reads of the disk, and the variables Windows names the places by
export type FolderIo = { exists: (path: string) => Promise<boolean>; list: (path: string) => Promise<readonly { name: string; kind: string }[]> }
export type WindowsPlaces = { path: string; profile: string; appData: string; localAppData: string }
// (a Windows path with forward slashes, as the mod keeps paths)
const forward = (path: string) => (/^(?:[A-Za-z]:\\|\\\\)/.test(path.trim()) ? path.trim().replace(/\\/g, '/') : path.trim()).replace(/\/+$/, '')
// The Claude app's own data folders on Windows, those that are there: %APPDATA%\Claude, %LOCALAPPDATA%\Claude-Data, or the Store
// app's own LocalCache\Roaming\Claude
export const windowsAppData = async (io: FolderIo, places: Pick<WindowsPlaces, 'appData' | 'localAppData'>) => {
  const [roaming, local] = [forward(places.appData), forward(places.localAppData)]
  const packages = local ? (await io.list(`${local}/Packages`).catch(() => [])).filter(one => one.kind === 'dir' && /claude/i.test(one.name)).map(one => `${local}/Packages/${one.name}/LocalCache/Roaming/Claude`) : []
  const there: string[] = []
  for (const one of [...(roaming ? [`${roaming}/Claude`] : []), ...(local ? [`${local}/Claude-Data`] : []), ...packages]) if (await io.exists(one).catch(() => false)) there.push(one)
  return there
}
// claude.exe (or npm's claude.cmd) on the PATH, whose folders ; parts there, then where Claude Code's installer puts it
// (%USERPROFILE%\.local\bin), then the newest engine the Claude app keeps in its data folder, <data>/claude-code/<version>/<hash>/
// claude.exe; '' for none
export const windowsEngine = async (io: FolderIo, places: WindowsPlaces) => {
  const exists = (path: string) => io.exists(path).catch(() => false)
  const folders = places.path
    .split(';')
    .map(one => forward(one.replace(/^\s*"|"\s*$/g, '')))
    .filter(one => /^[A-Za-z]:\//.test(one))
  const profile = forward(places.profile)
  for (const one of [...folders.flatMap(folder => [`${folder}/claude.exe`, `${folder}/claude.cmd`]), ...(profile ? [`${profile}/.local/bin/claude.exe`] : [])]) if (await exists(one)) return one
  const found: { version: string; path: string }[] = []
  for (const data of await windowsAppData(io, places)) {
    for (const version of await io.list(`${data}/claude-code`).catch(() => [])) {
      if (version.kind !== 'dir' || !/^\d+(\.\d+){0,3}$/.test(version.name)) continue
      for (const hash of await io.list(`${data}/claude-code/${version.name}`).catch(() => [])) {
        const path = `${data}/claude-code/${version.name}/${hash.name}/claude.exe`
        if (hash.kind === 'dir' && (await exists(path))) found.push({ version: version.name, path })
      }
    }
  }
  return found.reduce<{ version: string; path: string } | undefined>((best, one) => (!best || isNewer(one.version, best.version) ? one : best), undefined)?.path ?? ''
}
