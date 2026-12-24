import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'

const MAIN = new URL('../src/main.js', import.meta.url).href
const HOUR = 3_600_000

// A leaderboard of its own, which answers as codopus.ai's does
const board = { rows: new Map(), sent: [], isDown: false }
const answers = {
  lb_join_once: ({ p_name, p_token, p_stats }) => {
    if ([...board.rows.values()].some(row => row.name.toLowerCase() === p_name.toLowerCase())) return [409, { message: 'name taken' }]
    board.rows.set(p_token, { name: p_name, stats: p_stats })
    return [200, p_name]
  },
  lb_send: ({ p_token, p_stats }) => {
    const row = board.rows.get(p_token)
    if (!row) return [200, 'gone']
    row.stats = p_stats
    return [200, 'ok private']
  },
  lb_leave: ({ p_token }) => [200, board.rows.delete(p_token)],
  lb_link_code: ({ p_token }) => (board.rows.has(p_token) ? [200, 'ABCD2345'] : [400, {}]),
  lb_board: () => [200, [{ name: 'ana', total: 2, f: { work: 90 * HOUR } }, { name: 'bo', total: 2, f: { work: 0.1 * HOUR } }]],
  lb_person: ({ p_name }) => [200, { name: p_name, total: 3, ranks: { d30: 2 } }],
}
const server = createServer(async (req, res) => {
  let text = ''
  for await (const chunk of req) text += chunk
  const [name, args] = [req.url.split('/').at(-1), JSON.parse(text)]
  board.sent.push([name, args])
  const [status, body] = board.isDown ? [503, {}] : answers[name](args)
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
})

let folder, home, env
const chat = async (name, minutesAgo, minutes, account = 'claude') => {
  const at = ago => new Date(Date.now() - ago * 60_000).toISOString()
  const dir = join(home, account, 'projects', 'work')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, `${name}.jsonl`), [
    { type: 'user', uuid: 'u', timestamp: at(minutesAgo), message: { role: 'user', content: 'A secret plan' } },
    { type: 'assistant', uuid: 'a', timestamp: at(minutesAgo - minutes), message: { id: name, stop_reason: 'end_turn', content: [{ type: 'text', text: 'Done' }] } },
  ].map(row => JSON.stringify(row)).join('\n'))
}
before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'codopus-main-'))
  const start = `const { main } = await import(${JSON.stringify(MAIN)})\nprocess.exitCode = await main(process.argv.slice(2))\n`
  await writeFile(join(folder, 'plain.mjs'), start)
  await writeFile(join(folder, 'terminal.mjs'), `process.stdin.isTTY = process.stdout.isTTY = true\n${start}`)
  await new Promise(done => server.listen(0, '127.0.0.1', done))
})
after(async () => {
  server.close()
  await rm(folder, { recursive: true, force: true })
})
let homes = 0
beforeEach(async () => {
  Object.assign(board, { rows: new Map(), sent: [], isDown: false })
  home = join(folder, `${++homes}`)
  env = {
    ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: join(home, 'config'), CLAUDE_CONFIG_DIR: join(home, 'claude'), CODEX_HOME: join(home, 'codex'),
    CODOPUS_MEMORY_DIR: join(home, 'memory'), CODOPUS_BOARD_HOST: `http://127.0.0.1:${server.address().port}`, NO_COLOR: '1',
  }
  await chat('one', 60 * 48, 14)
  await chat('two', 60 * 48, 10)
})

// The command as in a terminal, with each line typed once it asks for a username
const codopus = (args = [], typed = [], isTerminal = true) =>
  new Promise(done => {
    const child = spawn(process.execPath, [join(folder, isTerminal ? 'terminal.mjs' : 'plain.mjs'), ...args], { env })
    let [text, asked] = ['', 0]
    child.stderr.on('data', chunk => (text += chunk))
    child.stdout.on('data', chunk => {
      text += chunk
      while (text.split('Pick a username to join: ').length - 1 > asked) {
        const line = typed[asked++]
        if (line === undefined) child.stdin.end()
        else child.stdin.write(`${line}\n`)
      }
    })
    child.on('close', code => done({ code, text }))
  })
const calls = () => board.sent.map(([name]) => name)
const kept = () => readFile(join(home, 'config', 'codopus', 'leaderboard.json'), 'utf8').then(JSON.parse)

test('it shows the last 30 days, and sends nothing when no username is given', async () => {
  const { code, text } = await codopus([], [''])
  assert.equal(code, 0)
  assert.match(text, /Your last 30 days\nAI time +24m\nReal time +14m\nEfficiency +1\.71×\nMost agents at once +2\n/)
  assert.match(text, /That puts you #2 of 3 on the leaderboard\./)
  assert.match(text, /Nothing was sent\./)
  assert.deepEqual(calls(), ['lb_board'])
})

test('closing the terminal at the question sends nothing', async () => {
  assert.match((await codopus()).text, /Nothing was sent\./)
  assert.deepEqual(calls(), ['lb_board'])
})

test('a username joins with sums alone, once one is free', async () => {
  board.rows.set('other', { name: 'ana' })
  const { code, text } = await codopus([], ['a b', 'Ana', 'dee'])
  assert.equal(code, 0)
  assert.match(text, /Use 3 to 20 letters, numbers, - or _\./)
  assert.match(text, /Someone already has Ana\./)
  assert.match(text, /You're on it\. https:\/\/www\.codopus\.ai\/leaderboard\/dee/)
  const [, args] = board.sent.filter(([name]) => name === 'lb_join_once').at(-1)
  assert.match(args.p_token, /^[0-9a-f]{64}$/)
  assert.deepEqual(args.p_stats, {
    today: { work: 0, clock: 0, most: 0 },
    d7: { work: 24 * 60_000, clock: 14 * 60_000, most: 2 },
    d30: { work: 24 * 60_000, clock: 14 * 60_000, most: 2 },
    all: { work: 24 * 60_000, clock: 14 * 60_000, most: 2, rule: 1 },
  })
  assert.doesNotMatch(JSON.stringify(board.sent), /secret|plan|\.jsonl/)
  if (process.platform !== 'win32') assert.equal((await stat(join(home, 'config', 'codopus', 'leaderboard.json'))).mode & 0o777, 0o600)
})

test('run again, it updates, and old chats that are gone still count', async () => {
  await codopus([], ['dee'])
  await rm(join(home, 'claude'), { recursive: true })
  await new Promise(done => setTimeout(done, 30))
  await chat('three', 30, 5)
  const { text } = await codopus()
  assert.match(text, /Updated\. You're #2 of 3\.\nhttps:\/\/www\.codopus\.ai\/leaderboard\/dee/)
  const [, args] = board.sent.find(([name]) => name === 'lb_send')
  assert.equal(args.p_public, null)
  assert.equal(args.p_stats.d30.work, 5 * 60_000)
  assert.equal(args.p_stats.all.work, 24 * 60_000)
})

test('with Codopus on the computer, it never sends', async () => {
  await mkdir(env.CODOPUS_MEMORY_DIR)
  await writeFile(join(env.CODOPUS_MEMORY_DIR, 'leaderboard-app.json'), JSON.stringify({ name: 'dee', token: 'kept' }))
  assert.match((await codopus()).text, /You're on the leaderboard as dee, and Codopus keeps it up to date\./)
  assert.match((await codopus(['leave'])).text, /dee joined from Codopus/)
  assert.deepEqual(calls(), [])
})

test('leaving takes the username off and forgets it', async () => {
  await codopus([], ['dee'])
  assert.match((await codopus(['link'])).text, /Your code: ABCD2345/)
  assert.match((await codopus(['leave'])).text, /dee is off the leaderboard, and its totals are deleted\./)
  assert.equal(board.rows.size, 0)
  assert.match((await codopus(['leave'])).text, /You haven't joined the leaderboard from this computer\./)
})

test('a username taken off the board can be picked again', async () => {
  await codopus([], ['dee'])
  board.rows.clear()
  assert.match((await codopus([], ['dee'])).text, /dee is no longer on the leaderboard\.[^]*You're on it\./)
  assert.equal(board.rows.size, 1)
})

test('a leaderboard out of reach loses nothing, and the next try is the same person', async () => {
  board.isDown = true
  assert.match((await codopus([], ['dee'])).text, /Couldn't reach the leaderboard\. Try again in a minute\./)
  const { pending } = await kept()
  board.isDown = false
  await codopus([], ['dee'])
  assert.deepEqual([...board.rows.keys()], [pending])
})

test('outside a terminal it only shows', async () => {
  const { code, text } = await codopus([], [], false)
  assert.equal(code, 0)
  assert.match(text, /Run npx codopus in a terminal to join/)
  assert.deepEqual(calls(), ['lb_board'])
})

test('every account on the computer counts, and chats that two of them share count once', async () => {
  await chat('three', 60 * 72, 6, '.claude-work')
  await mkdir(join(home, '.claude_shared'))
  await symlink(join(home, '.claude-work', 'projects'), join(home, '.claude_shared', 'projects'), 'junction')
  assert.match((await codopus([], [''])).text, /AI time +30m\nReal time +20m\n/)
})

test('a computer with no chats says so', async () => {
  await rm(join(home, 'claude'), { recursive: true })
  const { code, text } = await codopus()
  assert.equal(code, 1)
  assert.match(text, /No Claude Code or Codex chats found on this computer\./)
})
