// When one agent was at work, read from its chat's file. Only times and the kind of each line are used: nothing said is kept.
// A stretch of work begins with a message to the agent and ends with its last step before the next one. A silence of over
// 15 minutes inside it (a question left waiting, a closed laptop) is not work
import { createReadStream } from 'node:fs'
import * as zlib from 'node:zlib'

export const GAP = 15 * 60_000
const NEWLINE = 10
const LONGEST_LINE = 256 * 1024 * 1024

async function* linesOf(path, onBytes) {
  const file = createReadStream(path, { highWaterMark: 1 << 20 })
  const isPacked = path.endsWith('.zst')
  let stream = file
  if (isPacked) {
    if (!zlib.createZstdDecompress) throw new Error('This Node cannot unpack it')
    stream = file.on('data', chunk => onBytes(chunk.length)).pipe(zlib.createZstdDecompress())
    file.on('error', error => stream.destroy(error))
  }
  let kept = []
  let size = 0
  for await (const chunk of stream) {
    if (!isPacked) onBytes(chunk.length)
    let from = 0
    for (let at = chunk.indexOf(NEWLINE); at >= 0; at = chunk.indexOf(NEWLINE, from)) {
      const end = chunk.subarray(from, at)
      if (size + end.length <= LONGEST_LINE) yield kept.length ? Buffer.concat([...kept, end]) : end
      kept = []
      size = 0
      from = at + 1
    }
    if (from < chunk.length) {
      size += chunk.length - from
      if (size <= LONGEST_LINE) kept.push(chunk.subarray(from))
      else kept = []
    }
  }
  if (kept.length) yield Buffer.concat(kept)
}
const parsed = line => {
  try {
    return JSON.parse(line.toString('utf8'))
  } catch {
    return undefined // a line cut short, as its chat is still being written
  }
}

// One agent's stretches, each named by the first step in it, so the same one met again in a copied chat counts once
const agent = () => {
  const stretches = []
  let last
  return {
    stretches,
    begin: (at, id) => stretches.push((last = { id, from: at, to: at })),
    step: (at, id) => {
      if (last && at - last.to <= GAP) last.to = Math.max(last.to, at)
      else stretches.push((last = { id: `${id} ${at}`, from: at, to: at }))
    },
  }
}

const [USER, ASSISTANT] = [Buffer.from('"type":"user"'), Buffer.from('"type":"assistant"')]
const STOPPED = '[Request interrupted by user'
const readClaude = async (path, onBytes) => {
  const agents = new Map()
  for await (const line of linesOf(path, onBytes)) {
    if (!line.includes(ASSISTANT) && !line.includes(USER)) continue
    const row = parsed(line)
    if (row?.type !== 'user' && row?.type !== 'assistant') continue
    const at = Date.parse(row.timestamp)
    if (!Number.isFinite(at)) continue
    // Claude Code once wrote its helpers' steps into the chat's own file
    const name = row.isSidechain ? (row.agentId ?? 'helper') : ''
    let one = agents.get(name)
    if (!one) agents.set(name, (one = { ...agent(), asked: undefined, isIdle: true }))
    const content = row.message?.content
    const parts = Array.isArray(content) ? content : []
    if (row.type === 'user' && !parts.some(part => part?.type === 'tool_result')) {
      const text = typeof content === 'string' ? content : (parts.find(part => part?.type === 'text')?.text ?? '')
      if (text.startsWith(STOPPED)) {
        if (!one.isIdle) one.step(at, row.uuid)
        ;[one.asked, one.isIdle] = [undefined, true]
      } else if (one.isIdle) one.asked = at
      continue
    }
    const id = row.message?.id ?? parts.find(part => part?.type === 'tool_result')?.tool_use_id ?? row.uuid ?? String(at)
    if (one.isIdle && one.asked !== undefined) one.begin(at - one.asked <= GAP ? one.asked : at, id)
    one.step(at, id)
    one.asked = undefined
    const why = row.message?.stop_reason
    one.isIdle = row.type === 'assistant' && (why ? why !== 'tool_use' : !parts.some(part => part?.type === 'tool_use'))
  }
  return [...agents.values()].map(one => one.stretches)
}

const HEAD = /^\{"timestamp":"([^"]+)"(?:,"ordinal":(\d+))?,"type":"(\w+)"(?:,"payload":\{"type":"(\w+)")?/
const headOf = line => {
  const m = HEAD.exec(line.toString('latin1', 0, 240))
  if (m) return { timestamp: m[1], ordinal: m[2] === undefined ? undefined : Number(m[2]), type: m[3], kind: m[4] }
  const row = parsed(line)
  return row && { timestamp: row.timestamp, ordinal: row.ordinal, type: row.type, kind: row.payload?.type }
}
const readCodex = async (path, onBytes) => {
  const one = agent()
  let turn
  let own = 0 // where a helper's own work begins, after what it was handed of its parent's
  let isFirst = true
  for await (const line of linesOf(path, onBytes)) {
    const head = headOf(line)
    const at = Date.parse(head?.timestamp)
    if (!Number.isFinite(at)) continue
    if (head.type === 'session_meta') {
      if (isFirst) own = Number(parsed(line)?.payload?.subagent_history_start_ordinal) || 0
      isFirst = false
      continue
    }
    if (head.ordinal < own) continue
    const event = head.type === 'event_msg' ? head.kind : ''
    if (event === 'task_started' || event === 'turn_started' || (event === 'user_message' && !turn)) {
      turn = parsed(line)?.payload?.turn_id ?? `${at}`
      one.begin(at, turn)
    } else if (turn) {
      one.step(at, turn)
      if (event === 'task_complete' || event === 'turn_complete' || event === 'turn_aborted') turn = undefined
    }
  }
  return [one.stretches]
}

/** Each agent in the file, as the stretches it was at work in. `onBytes` hears how much of the file each step read */
export const readChat = async ({ kind, path }, onBytes = () => {}) =>
  (await (kind === 'codex' ? readCodex : readClaude)(path, onBytes)).map(all => all.filter(one => one.to > one.from)).filter(all => all.length)
