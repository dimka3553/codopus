import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import * as zlib from 'node:zlib'

import { readChat } from '../src/read.js'

const folder = await mkdtemp(join(tmpdir(), 'codopus-read-'))
after(() => rm(folder, { recursive: true, force: true }))

const DAY = Date.parse('2026-12-01T10:00:00.000Z')
// Minutes after ten, as the chats write times
const at = minute => new Date(DAY + minute * 60_000).toISOString()
let files = 0
const stretches = async (kind, rows, pack = text => text, end = '') => {
  const path = join(folder, `${++files}.jsonl${end}`)
  await writeFile(path, pack(rows.map(row => (typeof row === 'string' ? row : JSON.stringify(row))).join('\n')))
  const agents = await readChat({ kind, path })
  return agents.map(all => all.map(one => [(one.from - DAY) / 60_000, (one.to - DAY) / 60_000]))
}

const asks = (minute, text = 'Do it', more = {}) => ({ type: 'user', uuid: `u${minute}`, timestamp: at(minute), message: { role: 'user', content: text }, ...more })
const answers = (minute, stop_reason = 'end_turn', more = {}) => ({
  type: 'assistant', uuid: `a${minute}`, timestamp: at(minute), message: { id: `m${minute}`, role: 'assistant', stop_reason, content: [{ type: 'text', text: 'Yes' }] }, ...more,
})
const works = (minute, more) => ({ ...answers(minute, 'tool_use', more), message: { id: `m${minute}`, stop_reason: 'tool_use', content: [{ type: 'tool_use', id: `t${minute}`, name: 'Bash', input: {} }] } })
const result = (minute, more = {}) => ({
  type: 'user', uuid: `r${minute}`, timestamp: at(minute), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: `t${minute}`, content: 'ok' }] }, ...more,
})

test('a Claude Code stretch begins with the message and ends with the last step', async () => {
  assert.deepEqual(await stretches('claude', [
    { type: 'summary', summary: 'A chat' }, asks(0), works(2), result(5), answers(6),
    asks(60), answers(61),
  ]), [[[0, 6], [60, 61]]])
})

test('a silence of over 15 minutes is not work', async () => {
  // A command left to run for 14 minutes counts, a laptop closed for 40 does not
  assert.deepEqual(await stretches('claude', [asks(0), works(1), result(15), works(16), result(56), answers(58)]), [[[0, 16], [56, 58]]])
})

test('a message sent while Claude works changes nothing, and one never answered counts for nothing', async () => {
  assert.deepEqual(await stretches('claude', [asks(0), works(1), asks(2, 'And this'), result(3), answers(4), asks(30)]), [[[0, 4]]])
})

test('stopping Claude ends the stretch', async () => {
  assert.deepEqual(await stretches('claude', [asks(0), works(1), asks(3, '[Request interrupted by user for tool use]'), asks(8), answers(9)]), [[[0, 3], [8, 9]]])
})

test('helpers written in the chat file are agents of their own', async () => {
  const helper = { isSidechain: true, agentId: 'one' }
  assert.deepEqual(await stretches('claude', [asks(0), works(1), asks(1, 'Search', helper), works(2, helper), result(4, helper), answers(5, 'end_turn', helper), result(6), answers(7)]), [
    [[0, 7]],
    [[1, 5]],
  ])
})

test('a line cut short or of another kind is passed over', async () => {
  assert.deepEqual(await stretches('claude', [asks(0), '{"type":"assistant","timesta', { type: 'user', message: { content: 'No time' } }, answers(3)]), [[[0, 3]]])
})

const event = (minute, type, more = {}) => ({ timestamp: at(minute), type: 'event_msg', payload: { type, ...more } })
const step = minute => ({ timestamp: at(minute), type: 'response_item', payload: { type: 'function_call' } })
const TURNS = [
  { timestamp: at(0), type: 'session_meta', payload: { id: 's' } },
  event(1, 'task_started', { turn_id: 'one' }), step(3), event(5, 'task_complete', { turn_id: 'one' }),
  event(20, 'task_started', { turn_id: 'two' }), step(22), event(24, 'turn_aborted', { turn_id: 'two' }), step(26),
]

test('a Codex stretch is a turn', async () => {
  assert.deepEqual(await stretches('codex', TURNS), [[[1, 5], [20, 24]]])
})

test('a Codex helper leaves out what it was handed of its parent', async () => {
  const rows = [{ timestamp: at(0), ordinal: 0, type: 'session_meta', payload: { id: 'h', subagent_history_start_ordinal: 3 } },
    ...[event(0, 'task_started', { turn_id: 'parent' }), step(4), event(10, 'task_started', { turn_id: 'own' }), step(12), event(13, 'task_complete')]
      .map(({ timestamp, ...row }, i) => ({ timestamp, ordinal: i + 1, ...row }))]
  assert.deepEqual(await stretches('codex', rows), [[[10, 13]]])
})

test('a packed Codex chat reads the same', { skip: !zlib.zstdCompressSync }, async () => {
  assert.deepEqual(await stretches('codex', TURNS, text => zlib.zstdCompressSync(text), '.zst'), [[[1, 5], [20, 24]]])
})
