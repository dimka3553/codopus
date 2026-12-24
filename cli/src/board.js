// The leaderboard on codopus.ai, and the username this computer joined it with. Joining makes a secret that only this computer
// keeps: with it the figures are updated, and taken off
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const HOST = process.env.CODOPUS_BOARD_HOST?.replace(/\/+$/, '') || 'https://wezffxcyofkyhoowwjwi.supabase.co'
// The board's publishable key: public by design, as on codopus.ai
const KEY = 'sb_publishable_uUNtBu-IkFqW09L45yy4ig_Ap9KqT-U'
export const NAME_RULE = /^[A-Za-z0-9_-]{3,20}$/
// How work is counted (leaderboard.lowers in the board's own rules): recorded work, helpers too
const WORK_RULE = 1

const call = async (fn, args) => {
  try {
    const r = await fetch(`${HOST}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(20_000),
    })
    return { ok: r.ok, status: r.status, body: await r.json().catch(() => undefined) }
  } catch {
    return { ok: false, status: 0 }
  }
}

const read = async path => {
  try {
    return JSON.parse(await readFile(path, 'utf8')) ?? {}
  } catch {
    return {}
  }
}
const FILE = join(process.env.XDG_CONFIG_HOME || (process.platform === 'win32' && process.env.APPDATA) || join(homedir(), '.config'), 'codopus', 'leaderboard.json')
export const loadMe = () => read(FILE)
export const saveMe = async me => {
  await mkdir(dirname(FILE), { recursive: true })
  await writeFile(`${FILE}.new`, JSON.stringify(me), { mode: 0o600 })
  await rename(`${FILE}.new`, FILE)
}
export const forgetMe = () => rm(FILE, { force: true })

/** The username Codopus itself joined with here: it keeps those figures up to date, so this command leaves them alone */
export const nameInCodopus = async () => {
  const folders = [process.env.CODOPUS_MEMORY_DIR, join(homedir(), '.codopus', 'memory'), join(homedir(), '.claude', 'codopus'), join(homedir(), '.claude', 'claudopus')]
  for (const folder of folders.filter(Boolean))
    for (const file of ['leaderboard-app.json', 'leaderboard.json']) {
      const { name, token } = await read(join(folder, file))
      if (name && token) return name
    }
  return undefined
}

const sentOf = figures => ({ ...figures, all: { ...figures.all, rule: WORK_RULE } })

/** Joined, or 'taken', 'bad' or 'unreached'. The secret is saved first, so an answer lost on its way is asked for again */
export const joinAs = async (name, figures) => {
  const me = await loadMe()
  const token = me.pending ?? randomBytes(32).toString('hex')
  await saveMe({ pending: token })
  const r = await call('lb_join_once', { p_name: name, p_token: token, p_stats: sentOf(figures) })
  if (r.status === 409) return 'taken'
  if (r.status === 400) return 'bad'
  if (!r.ok || typeof r.body !== 'string') return 'unreached'
  await saveMe({ name: r.body, token, sentAt: Date.now(), all: figures.all })
  return 'joined'
}
/** Sent, 'gone' when the username was taken off the board, or 'unreached' */
export const send = async (me, figures, now) => {
  const r = await call('lb_send', { p_token: me.token, p_public: null, p_timeline: false, p_was: null, p_now: now.toString(36), p_stats: sentOf(figures) })
  if (r.ok && r.body === 'gone') return 'gone'
  if (!r.ok || typeof r.body !== 'string') return 'unreached'
  if (r.body.startsWith('ok')) await saveMe({ ...me, sentAt: now, all: figures.all })
  return 'sent'
}
export const leave = async me => (await call('lb_leave', { p_token: me.token })).ok
export const linkCode = async me => (await call('lb_link_code', { p_token: me.token })).body

/** Where these hours would rank, when that is among the ten the board shows, and how many people are on it */
export const placeFor = async (work, range) => {
  const { body } = await call('lb_board', { p_range: range, p_sort: 'work' })
  if (!Array.isArray(body)) return undefined
  const total = body[0]?.total ?? 0
  const rank = body.filter(row => (row.f?.work ?? 0) > work).length + 1
  return { total, rank: rank <= 10 ? rank : undefined }
}
export const placeOf = async (name, range) => {
  const { body } = await call('lb_person', { p_name: name })
  return body?.ranks?.[range] ? { rank: body.ranks[range], total: body.total } : undefined
}
