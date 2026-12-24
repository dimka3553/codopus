// Where Claude Code and Codex keep their chats on this computer. Each file is one agent: a chat, or a helper it started
import { readdir, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const listed = value => (value ?? '').split(',').map(one => one.trim()).filter(Boolean)

/** Every account's folder: the usual one, any beside it for a second account (.claude-work), and those named in the environment */
export const foldersOf = async (env = process.env, home = homedir()) => {
  const beside = (await readdir(home).catch(() => [])).map(name => [name, join(home, name)])
  const claude = [...listed(env.CLAUDE_CONFIG_DIR), ...beside.filter(([name]) => /^\.claude([-_].+)?$/.test(name)).map(([, dir]) => dir), join(home, '.config', 'claude')]
  const codex = [...listed(env.CODEX_HOME), ...beside.filter(([name]) => /^\.codex([-_].+)?$/.test(name)).map(([, dir]) => dir)]
  const folders = [
    ...claude.map(dir => ({ kind: 'claude', dir: join(dir, 'projects') })),
    ...codex.flatMap(dir => ['sessions', 'archived_sessions'].map(name => ({ kind: 'codex', dir: join(dir, name) }))),
  ]
  // Two accounts can share one folder of chats
  const real = await Promise.all(folders.map(async ({ kind, dir }) => ({ kind, dir: await realpath(dir).catch(() => undefined) })))
  return real.filter(({ dir }, i) => dir && real.findIndex(one => one.dir === dir) === i)
}

const walk = async (dir, found) => {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  await Promise.all(entries.map(async entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await walk(path, found)
    else if (entry.isFile() && /\.jsonl(\.zst)?$/.test(entry.name)) found.push(path)
  }))
  return found
}

// The largest first, so that the last file read is a short one
export const findChats = async folders => {
  const files = (await Promise.all(folders.map(async ({ kind, dir }) =>
    Promise.all((await walk(dir, [])).map(async path => ({ kind, path, size: (await stat(path).catch(() => ({ size: 0 }))).size })))))).flat()
  return files.filter(file => file.size).sort((a, b) => b.size - a.size)
}
