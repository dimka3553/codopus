// The leaderboard's figures, added up as Codopus does. AI time: every agent's work added up. Real time: the time any of them
// worked, once. Most at once: the most agents at work in the same moment
export const DAY = 86_400_000
export const RANGES = ['today', 'd7', 'd30', 'all']

export const rangeFrom = (range, now) => {
  if (range === 'today') return new Date(now).setHours(0, 0, 0, 0)
  return range === 'd7' ? now - 7 * DAY : range === 'd30' ? now - 30 * DAY : 0
}

// A chat carried on or copied into another file holds the same work twice: it stays where it is longest
export const onceEach = agents => {
  const longest = new Map()
  for (const all of agents)
    for (const one of all) {
      const known = longest.get(one.id)
      if (!known || one.to - one.from > known.to - known.from) longest.set(one.id, one)
    }
  return agents.map(all => all.filter(one => longest.get(one.id) === one)).filter(all => all.length)
}

const union = spans => {
  const out = []
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1)
    if (last && from <= last[1]) last[1] = Math.max(last[1], to)
    else out.push([from, to])
  }
  return out
}
const lengthOf = spans => spans.reduce((sum, [from, to]) => sum + to - from, 0)

export const figuresFrom = (agents, from, now) => {
  const busy = agents
    .map(all => union(all.map(one => [Math.max(one.from, from), Math.min(one.to, now)]).filter(([a, b]) => b > a)))
    .filter(spans => spans.length)
  const edges = busy.flat().flatMap(([a, b]) => [[a, 1], [b, -1]]).sort((x, y) => x[0] - y[0] || x[1] - y[1])
  let [at, most] = [0, 0]
  for (const [, step] of edges) most = Math.max(most, (at += step))
  return { work: busy.reduce((sum, spans) => sum + lengthOf(spans), 0), clock: lengthOf(union(busy.flat())), most }
}

export const figuresOf = (agents, now) => Object.fromEntries(RANGES.map(range => [range, figuresFrom(agents, rangeFrom(range, now), now)]))

// Claude Code deletes old chats, so what was sent before is kept and only what came after it is added
export const allTime = (now, before, since) => {
  if (!before) return now
  const more = { work: before.work + since.work, clock: before.clock + since.clock, most: Math.max(before.most, since.most) }
  return more.work >= now.work ? more : now
}
