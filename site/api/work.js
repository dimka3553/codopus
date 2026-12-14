// codopus.ai/api/work: how much work the people on the leaderboard have had done so far, added up, for the homepage's live
// count. It asks the board the leaderboard page asks and its answer is remembered for half a minute, so however many people
// read the homepage, the board is asked twice in that time
const LB_URL = 'https://wezffxcyofkyhoowwjwi.supabase.co'
const LB_KEY = 'sb_publishable_uUNtBu-IkFqW09L45yy4ig_Ap9KqT-U'
const WEEK = 7 * 864e5

const num = v => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0)
const sum = (rows, key) => rows.reduce((n, row) => n + num(row?.f?.[key]), 0)

// The board's rows for a range, undefined when the board could not be asked (tried twice, 4 s each)
const board = async range => {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`${LB_URL}/rest/v1/rpc/lb_board`, { method: 'POST', headers: { apikey: LB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_range: range, p_sort: 'work' }), signal: AbortSignal.timeout(4000) })
      if (r.ok) {
        const rows = await r.json()
        if (Array.isArray(rows)) return rows
      }
    } catch {}
  }
  return undefined
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const [all, week] = await Promise.all([board('all'), board('d7')])
  if (!all || !sum(all, 'work') || !sum(all, 'clock')) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(all ? 404 : 502).send('{}\n')
  }
  const body = {
    work: Math.round(sum(all, 'work')),
    clock: Math.round(sum(all, 'clock')),
    tasks: Math.round(sum(all, 'tasks')),
    // the board answers with its first ten people: `people` is how many are on it, `shown` how many are added up here
    shown: all.length,
    people: Math.max(all.length, Math.round(num(all[0]?.total))),
    // how fast the two grew over the last seven days: time of work, and time on the clock, for each moment that passes
    pace: { work: week ? sum(week, 'work') / WEEK : 0, clock: week ? sum(week, 'clock') / WEEK : 0 },
  }
  // kept for half a minute and never handed out older, so the count always starts from the board's figures of now
  res.setHeader('Cache-Control', 'public, s-maxage=30')
  return res.status(200).send(`${JSON.stringify(body)}\n`)
}
