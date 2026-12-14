// Made by src/codopus/build.mjs from the parts in src/codopus/tests: change them there and build again, never this file. Its tests run with the engine's plugin test.
import { expect, mock, test as kitTest } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import type { On } from 'claude-code'
import { ANSWER_KEPT, answerFault, headLine, headMood, OFF_LOOK, offOf, openTake, opensOf, shareable, stuckOf, trip } from '../shared'
import { timelineRows } from '../stats'

// The world beneath the mod in every test: files in memory, the app's session tools, a cheap model; and small helpers

const HOME = '/home/sam'
// The same person's profile on a Windows PC, and Git for Windows' bash there
const WINDOWS_HOME = 'C:\\Users\\sam'
const GIT_BASH = 'C:/Program Files/Git/bin/bash.exe'
// The mod's own folder on this machine: each area's tests are built into mods/codopus/hooks/tests/
// (on Windows a file URL's path is /D:/..., which names D:/...)
const PLUGIN = new URL('../..', (import.meta as unknown as { url: string }).url).pathname.replace(/\/$/, '').replace(/^\/(?=[A-Za-z]:\/)/, '')
// Every test may take three minutes, not the kit's 5 seconds: the areas' files run side by side, and on a busy machine or GitHub's
// runner (two to three times as slow as a Mac) the longest scenarios passed or failed by the machine's load, not by the mod. Those
// that run the clock through hours fire the mod's timers each second of it, as in a chat: 10 to 20 seconds alone on a Mac, 30 to 60
// on GitHub's, where a minute's limit failed them, and a test that ran out took its whole file's results with it ("the file did
// not load"). SLOW is that limit, kept for the tests that name it
const SLOW = { timeoutMs: 180_000 }
// The test now running, for the world's clock (below): the tests of a file run one after another
let driver: Parameters<TestBody>[0] | undefined
// The tests of a long area run in pieces, each a process of its own beside the others (build.mjs's PIECES): a piece's file says
// which it is and how many there are. The build gives each test of the area its piece, so the pieces take about as long as each
// other (by src/codopus/tests/seconds.json); a test it could not name, one a loop makes, goes by its place, the nth to piece n
const PIECE = (globalThis as { codopusPiece?: readonly [number, number] }).codopusPiece ?? [0, 1]
const PIECE_OF: { readonly [name: string]: number } = {}
let declared = 0
function test(name: string, body: TestBody): void
function test(name: string, options: { timeoutMs?: number }, body: TestBody): void
function test(name: string, options: TestBody | { timeoutMs?: number }, body?: TestBody) {
  const at = declared++
  if ((PIECE_OF[name] ?? at % PIECE[1]) !== PIECE[0]) return
  const run = (typeof options === 'function' ? options : body) as TestBody
  const kept: TestBody = ($, on) => ((driver = $), run($, on))
  if (typeof options === 'function') kitTest(name, SLOW, kept)
  else kitTest(name, { ...SLOW, ...options }, kept)
}
// A test of a parked feature (Talk, meetings.ts's TALK_PARKED): kept and type checked as it was, never run, until the feature is back
const parked = (_name: string, _body: TestBody) => undefined
const MEMORY = `${HOME}/.claude/codopus`
// This Mac's keychain, there unless a test takes it away as a home of a trial chat's own has none
const KEYCHAIN = `${HOME}/Library/Keychains/login.keychain-db`
const composer = { kind: 'composer' } as const
const start = { cwd: '/repo', surface: 'desktop', isInteractive: true } as const
const PANE = {
  plugin: 'codopus',
  component: 'Pane',
  requestId: 'servers',
  props: { title: 'Servers', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const
const BAND = {
  plugin: 'codopus',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const
const LIST = {
  plugin: 'codopus',
  component: 'Pane',
  requestId: 'codopus',
  props: { title: 'Codopus', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const
// The most the engine's fs.read gives whole
const FS_READ_MOST = 4_194_304
declare const setTimeout: (run: () => void, ms: number) => unknown
// The principles and working rules the mod ships
const PRINCIPLES = '# How I work with Claude\n\n## Principles\n\n1. My words are the spec.\n'
// The principles exactly as the mod ships them: the build puts the file's text in place of this line's string
const SHIPPED_PRINCIPLES: string = "# How I work with Claude\n\nThese are my principles. Every chat and every task follows them.\n\n## Core truths\n\n- My words are the spec. They beat Claude's earlier suggestions.\n- Solutions, not questions. Ask only when it needs my hands or can't be undone: one recommendation, yes or no.\n- Build what I asked for and what it plainly needs to work where I will use it, and name everything that was built.\n- Show me the result. My yes or no is the gate, not the agent's verdict.\n\n## Boundaries\n\n- A new message adds to the current task. It switches to a new task only if I say so.\n- If the work doesn't depend on it right now, drop it.\n- A repo's own files and notes win over these principles for that repo.\n\n## Vibe\n\n- Short replies and short rules. Say it once, in general terms, without examples.\n\n## Checking\n\n- Build it once and tell me where to look. No second agent and no rounds of pictures unless I ask.\n- A report is text I can read in the chat. A picture is for what I must see, never for a page of text.\n- After two or three failed fixes, question the approach.\n- A surprising number means checking our own code first.\n\n## Continuity\n\n- Context lives in files. Chats are disposable and stay small.\n- Read files in one batch. Send big searches and outputs to helpers.\n- Each session ends with what shipped and what's left.\n"
// The prompt each piece of work started with, as the mod left it
const prompts: string[] = []

// A release on GitHub as the test world gives it: its version, commit and the tree it published; `got` a different tree that came
// down instead, `manifest` a different version in it, `online` a newer commit online, and a fetch that fails, a folder with commits of its
// own, or uncommitted changes the move would overwrite; a checkout on no branch, at a commit its online main holds (`detached`) or
// one it doesn't (`noBranch`, a test copy); with a bisect or rebase under way, a main with commits online main lacks, or a main past
// the release
type Release = { version: string; commit: string; tree: string; got?: string; manifest?: string; online?: string; fetchFails?: boolean; ownCommits?: boolean; overwrite?: boolean; worktree?: boolean; noBranch?: boolean; detached?: boolean; midWay?: boolean; mainAhead?: boolean; mainPast?: boolean }
// The world beneath the mod: files in memory, the app's session tools, a cheap model
const world = (on: On, options: { uses?: (e: { index: number; agentId?: string }) => { name: string; input: unknown }[] | undefined; windows?: boolean; tailscale?: string; reply?: string; complete?: (e: { model: string; system?: string; prompt: string }) => string | null | undefined; tokens?: number; agents?: Record<string, string>; kinds?: Record<string, string>; parents?: Record<string, string>; panes?: string[]; talk?: unknown; model?: string; answered?: { by?: string }; art?: boolean; chatRole?: string; app?: { noSurface: boolean; codopus?: number; asks?: number }; isNew?: boolean; ended?: Set<string>; unseen?: string[]; unresumable?: Set<string>; env?: Record<string, string>; sips?: (argv: string[]) => string | undefined; bytes?: (path: string) => string | undefined; unplaced?: boolean; blind?: boolean; raises?: boolean; live?: { id: string; isShown: boolean; isPlaced: boolean; isFocused?: boolean }[]; changelog?: string; drawings?: (name: string) => string | undefined; headless?: boolean; shipped?: boolean; narrow?: { isPressing: boolean }; jobs?: { output: (file: string) => string; wroteAt: (file: string) => number; ps?: () => string; shells?: () => string; fd?: () => string; pid?: () => string; alive?: (pid: string) => boolean; live?: (file: string) => number | undefined; owner?: (pid: string) => 'mine' | 'other' | 'hidden' }; usage?: (script: string) => string; pace?: (argv: string[]) => string; startedOn?: Record<string, string>; release?: Release; stream?: (e: { agentId?: string }) => AsyncGenerator<unknown, void>; slow?: (what: string) => Promise<void> | number | undefined } = {}) => {
  const files = new Map<string, string>()
  files.set(KEYCHAIN, '')
  // Someone already set up has an index.md; a new person has no memory folder at all
  if (!options.isNew) files.set(`${MEMORY}/index.md`, '# Streams\n\nname | repo | session | state | summary\n\n')
  const titles: string[] = []
  // Each request to a model, as asked
  const completed: { model: string; system?: string; prompt: string }[] = []
  const compacts: (string | undefined)[] = []
  const opened: string[] = []
  // Folders listed and panes opened, in the order they happened
  const events: string[] = []
  // Each pane opened, with its tab's title
  const tabs: string[] = []
  const stopped: string[] = []
  const killed: string[] = []
  const gitRan: string[] = []
  const closed: string[] = []
  const logged: string[] = []
  const copied: string[] = []
  // The terminal tabs opened beside the chat, by what they were opened with
  const terminals: unknown[] = []
  // What the app's view tool was asked to show beside the chat; it refuses where the test lays ccd_view:refused
  const viewed: unknown[] = []
  // What was sent on to an agent, what the mod wrote into an agent's chat, and what it submitted to this one
  const sent: string[] = []
  const appended: string[] = []
  const submitted: string[] = []
  // (and what each of those carried for the chat's model to read with it)
  const submittedContext: string[] = []
  // What the mod sent to an agent with $.session.send, which starts again one that has ended, as "<agent>: <text>"
  const resumed: string[] = []
  const pressRuns: string[][] = []
  // How many lines the mod had written into chats as each SubagentHandback reached the engine
  const atHandback: number[] = []
  const resumedAtHandback: number[] = []
  // The model each step of a piece of work was sent to
  const stepped: string[] = []
  // The model each Agent call reached the engine with, and each spawn was asked to start on (none: left to the agent's kind or parent)
  const agentModels: (string | undefined)[] = []
  const asked: (string | undefined)[] = []
  // and the kind of agent each spawn was asked to start as
  const types: (string | undefined)[] = []
  const registered: string[] = []
  // and the tools each kind is given, by its name
  const kindTools: Record<string, string[]> = {}
  const played: string[] = []
  const notified: string[] = []
  // What was handed to osascript
  const osa: string[][] = []
  const keychain: string[] = []
  // What was handed to Codopus.app, the mod's own notifier
  const own: string[][] = []
  // The talking window: what was said aloud and not yet handed over, its watch waiting for it, and each window open until it ends
  const talkHeard: string[] = []
  const talkNexts: ((line: string) => void)[] = []
  const talkEnds: (() => void)[] = []
  const hear = (e: Record<string, unknown>) => {
    const next = talkNexts.shift()
    if (next) next(JSON.stringify(e))
    else talkHeard.push(JSON.stringify(e))
  }
  // What was handed to open: a folder shown in Finder
  const shown: string[][] = []
  // What was handed to Tailscale to send to another device
  const dropped: string[][] = []
  // What was run over ssh, with what it was handed
  const sshed: string[][] = []
  // Each call of the leaderboard's functions, by name, with what it was sent
  const boarded: { fn: string; body: Record<string, unknown> }[] = []
  prompts.length = 0
  let spawned = 0
  let gateKeys = 0
  const sleepers: (() => void)[] = []
  // Whether each agent started ran in the background, as the engine was asked
  const backgrounds: boolean[] = []
  const wake = () => void sleepers.splice(0).forEach(one => one())
  // What each Bash call that ran the admin runner found waiting for it: the grants, as bin/admin would read them
  const admins: { command: string; grants: { host: string; command: string; seal: string; at: number; id: string }[] }[] = []
  // The kit's clock moves only as a test moves it: the mod's look at how late its timer comes is left out, unless a test asks for it
  // `windows`: a Windows PC, as the Claude app runs the engine there: no HOME, the person's profile, and Git for Windows' bash where
  // Claude Code finds it. Each command the mod runs is kept as it was sent (`windowsRuns`) and answered as the command it carries
  if (options.windows) files.set(GIT_BASH, '')
  mock.env(on, { ...(options.windows ? { OS: 'Windows_NT', USERPROFILE: WINDOWS_HOME, HOME: '', SHELL: GIT_BASH.replace(/\//g, '\\') } : { HOME }), CODOPUS_TIMING: 'test', CODOPUS_ASKS: 'bare', ...options.env })
  const kitClock = mock.clock(on, { now: 1_700_000_000_000 })
  // A hook of the mod follows each move of the clock, as in the app, where a drawing or a step of some task is never far: what the
  // mod's timers leave for a hook to send (sendHeld) goes then. A test that names `unseen` moves the clock bare, and brings the
  // hook itself, and every agent a message started while its clock moved is listed in `unseen`
  let moving = 0
  const bare = async (ms: number) => {
    moving += 1
    try {
      return await kitClock.advance(ms)
    } finally {
      moving -= 1
    }
  }
  const clock: typeof kitClock = options.unseen
    ? { ...kitClock, advance: bare as never }
    : {
        ...kitClock,
        // (in moves of half a minute at most, each followed by its hook: a long move with none would be a chat where nothing ran)
        advance: (async (ms: number) => {
          for (let left = ms; left > 0; left -= 30_000) {
            await kitClock.advance(Math.min(left, 30_000))
            await driver?.session.measure({ context: {}, rateLimits: [], changed: [] } as never).catch(() => undefined)
          }
        }) as never,
      }
  // What the engine draws where the mod draws nothing
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>the engine's own</Text>
  })
  // Each path as the mod asked for it, on whichever system the kit runs. The kit on Windows gives it with backslashes and from a
  // drive: /home/sam/x comes as D:\home\sam\x, and the plugin's own files as D:\a\...\mods\codopus\x, which stay whole (by
  // the checkout's folder, as the kit's own plugin.root there is a copy in the temp folder). On a Mac or Linux a Windows PC's path
  // from a drive (C:/Users/sam/...) comes under the folder the kit runs in
  const inProfile = <T extends { path: string }>($: { plugin: { root: string } }, e: T): T => {
    const path = /^[A-Za-z]:\\/.test(e.path) ? e.path.replace(/\\/g, '/') : e.path
    if (options.windows) return { ...e, path: path.replace(/^.*?\/(?=[A-Za-z]:\/)/, '').replace(/^[a-z](?=:)/, d => d.toUpperCase()) }
    const tops = [$.plugin.root, PLUGIN].map(one => one.replace(/\\/g, '/').replace(/\/mods\/codopus\/?$/, '').toLowerCase())
    return { ...e, path: /^[A-Za-z]:\//.test(path) && !tops.some(top => path.toLowerCase().startsWith(top)) ? path.slice(2) : path }
  }
  on('fs.read', (_, raw) => {
    const e = inProfile(_, raw)
    // A picture's bytes, as base64, where the test gives them
    const bytes = options.bytes?.(e.path)
    if (bytes !== undefined) return { value: { base64: bytes } as never }
    // The octopus drawings, each an SVG naming its file, when a test asks for them
    const drawing = options.art ? /\/art\/([\w-]+)\.svg$/.exec(e.path)?.[1] : undefined
    if (drawing) return { value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${drawing}</title></svg>` }
    // Or drawn as the mod's own are, where the test gives them
    const drawn = options.drawings?.(/\/art\/([\w-]+)\.svg$/.exec(e.path)?.[1] ?? '')
    if (drawn !== undefined) return { value: drawn }
    // The texts the mod ships; a copy of one in the memory folder is the person's own, kept in files
    const isShipped = !e.path.startsWith(MEMORY)
    if (isShipped && e.path.endsWith('roles/chat.md')) return { value: options.chatRole ?? 'CHAT ROLE' }
    if (isShipped && e.path.endsWith('roles/work.md')) return { value: 'WORK ROLE; an admin command runs through `{admin}`; a key runs as `{secret} NAME`; main is reached through `{release}`; a file goes into a page through `{pane-file}`; a page is drawn by `{picture}`; a heavy command runs through `{turn}`; the rest is in `{more}`' }
    if (isShipped && e.path.endsWith('roles/work-more.md')) return { value: 'MORE ROLE; On your own screen, `{screen} NAME look`; a sign-in for {name} is typed with `{screen} NAME type --key KEY`' }
    if (isShipped && e.path.endsWith('rules/CLAUDE.md')) return { value: options.shipped ? SHIPPED_PRINCIPLES : PRINCIPLES }
    if (isShipped && options.changelog !== undefined && e.path.endsWith('/CHANGELOG.md')) return { value: options.changelog }
    // A release on GitHub, where the test gives one: the mod's folder is a main checkout, whose version a reload loads
    if (options.release && e.path.endsWith('/.git/HEAD')) return { value: 'ref: refs/heads/main\n' }
    if (e.path.endsWith('.claude-plugin/plugin.json')) return { value: files.get('manifest') ?? '{ "name": "codopus", "version": "0.1.0" }' }
    const text = files.get(e.path)
    if (text === undefined) throw new Error(`ENOENT ${e.path}`)
    // As the engine: no file over 4 MB is given whole
    if (text.length > FS_READ_MOST) throw new Error(`${e.path} refused: the file is over the ${FS_READ_MOST}-byte limit`)
    return { value: text }
  })
  on('fs.write', (_, raw) => {
    const e = inProfile(_, raw)
    files.set(e.path, e.text)
    return { value: undefined }
  })
  on('fs.exists', (_, e) => ({ value: files.has(inProfile(_, e).path) }))
  // What a folder holds: its files, and the folders its deeper files are in
  // `slow`: what the test holds until it lets it go (`list <folder>`, `run <argv>`), as a Mac under load is slow to give it
  on('fs.list', (_, raw) => { const e = inProfile(_, raw); const slowed = options.slow?.(`list ${e.path}`); const held = typeof slowed === 'number' ? undefined : slowed; const value = () => (events.push(`list ${e.path}`), {
    value: [...new Set([...files.keys()].filter(path => path.startsWith(`${e.path}/`)).map(path => path.slice(e.path.length + 1)))]
      // A file's time is 0 unless the test lays it as mtime:<path>
      .map(rest => ({ name: rest.split('/')[0] ?? rest, kind: rest.includes('/') ? 'dir' : 'file', size: 1, mtimeMs: Number(files.get(`mtime:${e.path}/${rest}`) ?? 0), isLink: false }))
      .filter((one, i, all) => all.findIndex(other => other.name === one.name) === i) as never,
  }); return held ? held.then(value) : value() })
  on('fs.stat', (_, raw) => {
    const e = inProfile(_, raw)
    const kind = files.has(e.path) ? 'file' : [...files.keys()].some(path => path.startsWith(`${e.path}/`)) ? 'dir' : ''
    if (!kind) throw new Error(`ENOENT ${e.path}`)
    return { value: { kind, size: 1, mtimeMs: Number(files.get(`mtime:${e.path}`) ?? 0), isLink: false } as never }
  })
  // Every tool call the mod makes of another server, as made
  const mcps: { server: string; tool: string; args: unknown }[] = []
  on('mcp.call', (_, e) => {
    mcps.push({ server: e.server, tool: e.tool, args: e.args })
    if (e.server === 'terminal') terminals.push(e.args)
    if (e.server === 'ccd_view') {
      viewed.push(e.args)
      if (files.has('ccd_view:refused')) return { value: { content: [{ type: 'text', text: files.get('ccd_view:refused') ?? '' }], isError: true } }
    }
    if (e.tool === 'set_session_title') titles.push(String(e.args.title))
    const text = e.tool === 'get_session' ? JSON.stringify({ sessionId: 'local_1', title: 'Old title' }) : '[]'
    return { value: { content: [{ type: 'text', text }], isError: false } }
  })
  // (another chat, where the test lays session:id)
  on('session.id', () => ({ value: files.get('session:id') ?? 'engine-id' }))
  // The mod's pause in a long step (breathe): answered after the test's own timers have had their turn, as the engine answers from
  // outside the helper
  on('session.turns', async () => (await new Promise(done => setTimeout(() => done(undefined), 0)), { value: 1 }))
  // A chat drawn on the desktop app, as most are; `headless` none, as a -p run
  // `narrow`: a terminal under 144 columns, as a phone over ssh, which draws only a tab opened as the person asked: here, one opened
  // while the test's press is still being answered (isPressing). The engine counts only what the press's own hook opens, which the kit
  // cannot tell from what a button's closure opens in that time; tabmoves.test.tsx holds the hand-over to the hook itself
  on('session.surfaces', () => ({ value: options.headless ? [] : options.narrow ? ['terminal'] : ['desktop'] }) as never)
  on('session.version', () => ({ value: { version: '2.1.321', base: '2.1.321' } }))
  // The chat of a piece of work as the engine keeps it, or its refusal to read one
  // A promise given as the chat is one the app is slow to give
  on('session.messages', async () => ({ value: (await (options.talk ?? [])) as never }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: options.tokens ?? 1000, window: 500_000 }, rateLimits: [] } }))
  // `complete`: the model's answer to each request, by what it was asked (a small model naming commands), or none
  on('model.complete', (_, e) => {
    completed.push(e as never)
    const own = options.complete?.(e as never)
    if (own !== undefined) return own === null ? { value: { isAnswered: false, reason: 'api-error', status: 529, error: 'overloaded', usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } } as never : { value: { isAnswered: true, text: own, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }
    return {
    value: {
      isAnswered: true,
      text: options.reply ?? 'title: Old title',
      usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    },
  }
  })
  // One response of a model: its text, then what the API says it was answered over
  on('turn.step', async function* (_, e) {
    stepped.push(e.model)
    // `stream`: the pieces of a response as a test hands them out, one at a time
    if (options.stream) for await (const chunk of options.stream(e)) yield chunk as never
    else yield { kind: 'text', index: 0, text: 'Looking at the nose.' } as never
    return {
      turnId: e.turnId,
      index: e.index,
      answer: '',
      toolUses: options.uses?.(e) ?? [],
      stopReason: 'tool_use',
      usage: { model: options.answered?.by ?? e.model, input_tokens: 5000, output_tokens: 10, cache_read_input_tokens: 290_000, cache_creation_input_tokens: 10_000 },
    } as never
  })
  on('ui.log', (_, e) => {
    logged.push(e.text)
    return { value: undefined }
  })
  // `live`: panes as a surface keeps them, opened and closed as asked; a surface that never says one is shown (a chat the app runs on
  // another Mac over ssh) is told by isShown false on every open
  on('ui.panes', () => ({ value: options.live ? options.live.map(one => ({ id: one.id, title: one.id, isShown: one.isShown, isFocused: Boolean(one.isFocused), isPlaced: one.isPlaced })) : (options.panes ?? []).map(id => ({ id, title: id, isShown: true, isFocused: false, isPlaced: true })) }))
  on('ui.close', (_, e) => {
    closed.push(e.id)
    if (options.live) options.live.splice(0, options.live.length, ...options.live.filter(one => one.id !== e.id))
    return { value: undefined }
  })
  // What the Mac answers: a dev server on 3100 started by a chat, and the system's own listener, which is not the person's
  const windowsRuns: string[][] = []
  on('process.run', (_, e) => {
    const held = options.slow?.(`run ${e.argv.join(' ')}`)
    // (a number is the exit the command ends with, as a runner that ends saying what happened)
    if (typeof held === 'number') return { value: { exitCode: held, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    if (held) return held.then(() => runOne(e))
    return runOne(e)
  })
  const runOne = (e: { readonly argv: readonly string[]; readonly init?: { readonly stdin?: string; readonly env?: { readonly [x: string]: string }; readonly cwd?: string; readonly timeoutMs?: number } }) => {
    if (options.windows) windowsRuns.push([...e.argv])
    const [tool, ...rest] = options.windows && e.argv[0] === GIT_BASH && e.argv[1] === '-c' && e.argv[2] === 'exec "$0" "$@"' ? e.argv.slice(3) : e.argv
    const ok = (stdout = '', exitCode = 0) => ({ value: { exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    // The admin gate's wait between two looks at what was pressed: it lasts until the test lets it go with wake(), as a second passing
    // The end or the first line of a file, as tail and head give them
    if (tool === 'tail' && rest[0] === '-c') return files.has(String(rest[2])) ? ok((files.get(String(rest[2])) ?? '').slice(-Number(rest[1]))) : ok('', 1)
    if (tool === 'head' && rest[0] === '-n') return files.has(String(rest[2])) ? ok((files.get(String(rest[2])) ?? '').split('\n').slice(0, Number(rest[1])).join('\n') + '\n') : ok('', 1)
    // The chat's own process, as the shell the mod starts names its parent
    if (tool === '/bin/sh' && rest[1] === 'echo $PPID') return ok('4242\n')
    // A lock of the mod's, a folder only one chat makes (takeLock): held while its time is in it
    if (tool === '/bin/sh' && String(rest[1]).startsWith('mkdir -p "$(dirname "$1")" && mkdir "$1"')) return files.has(`${rest[3]}/at`) ? ok('', 1) : (files.set(`${rest[3]}/at`, String(rest[4])), ok())
    // A task's own screen: the page its browser shows, as the test lays it (screen:page), or none
    if (tool?.endsWith('/bin/screen') && rest[1] === 'js') return files.has('screen:page') ? ok(files.get('screen:page')) : ok('', 1)
    // (and what shows on it, by app, as the test lays it: screen:windows)
    if (tool?.endsWith('/bin/screen') && rest[1] === 'windows') return files.has('screen:windows') ? ok(files.get('screen:windows')) : ok('', 1)
    if (tool === '/bin/sleep') return new Promise(done => sleepers.push(() => done(ok()))) as never
    // bin/run-it, as a command Claude Code refused is run on the person's press: started detached, it prints its process group's
    // number; it runs until the test lays run:gone; stopped, it is gone and its output says so
    if (tool?.endsWith('/bin/run-it') && rest[0] === 'start') return (pressRuns.push([...e.argv]), ok('51234\n'))
    if (tool?.endsWith('/bin/run-it') && rest[0] === 'alive') return ok('', files.has('run:gone') ? 1 : 0)
    if (tool?.endsWith('/bin/run-it') && rest[0] === 'stop') return (pressRuns.push([...e.argv]), files.set('run:gone', ''), files.set(String(rest[2]), `${files.get(String(rest[2])) ?? ''}claudopus-exit 143 stopped\n`), ok())
    // Every admin password an earlier version kept, taken out of the keychain as the mod loads
    if (tool === '/bin/sh' && String(rest[1]).includes('delete-generic-password -s claudopus-admin')) return (files.set('keychain:admin-forgotten', 'yes'), ok())
    // What a password box sends, sealed by openssl to the key of the runner that asked: the test's own stand-in for it
    if (tool === '/bin/bash' && String(rest[1]).includes('pkeyutl -encrypt')) return ok(`${boxSealed(String(rest[3]), String(e.init?.stdin ?? ''))}\n`)
    // The admin gate's seals: one for each message, under the key the keychain holds as keychain:gate; "make" makes a key where
    // there is none and "new" always, as the Mac's own shell does
    if (tool === '/bin/sh' && String(rest[1]).includes('claudopus-admin-gate')) {
      // Where the home holds no keychain, macOS asks on the person's screen for one to keep the key in
      if (!files.has(KEYCHAIN)) files.set('keychain:dialog', 'the gate')
      const [, , , said, ...messages] = rest
      // The kept copy of the settings and texts has its key apart, as keychain:known
      const item = String(said).startsWith('known-') ? 'keychain:known' : 'keychain:gate'
      // A keychain that does not answer (locked over ssh, or refusing)
      if (files.has('keychain:refused')) return ok('', 1)
      const mode = String(said).replace(/^known-/, '')
      if (mode === 'new' || (mode === 'make' && !files.has(item))) files.set(item, `key-${(gateKeys += 1)}`)
      const key = files.get(item)
      if (mode === 'has') return ok('', key ? 0 : 3)
      return key ? ok(messages.map(one => `${fakeSeal(key, String(one))}\n`).join('')) : ok('', 3)
    }
    // A line added to the end of a file, as the log is written
    if (tool === 'sh' && rest[1] === 'printf %s "$2" >> "$1"' && rest[3] !== undefined) {
      files.set(rest[3], `${files.get(rest[3]) ?? ''}${rest[4] ?? ''}`)
      return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    // How the computer is used, as the line above the prompt looks at it: what the test gives, else nothing to read
    if (tool === 'sh' && String(rest[1]).startsWith('echo "@@SELF@@')) return ok(options.usage?.(String(rest[1])) ?? '')
    // Claude's commands taking their turn on the processor: the processes, their threads and the background mode, as the test gives them
    if (tool === 'sh' && /^echo "@@PACE@@|^for p in \$1; do taskpolicy/.test(String(rest[1]))) return ok(options.pace?.(rest.map(String)) ?? '')
    // The jobs' outputs as the panel reads them in one go, where the test gives them: each output it asks for ends in what the test
    // says, last written when it says, and every detached process it names still runs
    // (and, where the test gives them, the processes and the file each held-open command's shell writes to)
    // (as the mod asks now: every word after the script's name is an output, with no count before them, and nothing follows the last)
    // (a log's end, as its tab reads it; and how much of the processor the programs that hold each silent log open use)
    if (options.jobs && tool === 'sh' && String(rest[1]).includes('# the log tab')) return ok(options.jobs.output(String(rest[3])))
    if (options.jobs && tool === 'sh' && String(rest[1]).includes('@@LIVE@@'))
      return ok(rest.slice(3).flatMap(file => { const use = options.jobs?.live?.(String(file)); return use === undefined ? [] : [`@@LIVE@@ ${use} ${String(file)}`] }).join('\n'))
    if (options.jobs && tool === 'sh' && String(rest[1]).startsWith('for f; do ') && String(rest[1]).includes('@@JOB@@'))
      return ok(rest.slice(3).map(file => `\n@@JOB@@ ${Math.floor((options.jobs?.wroteAt(String(file)) ?? 0) / 1000)} ${String(file)}\n${options.jobs?.output(String(file)) ?? ''}`).join(''))
    if (options.jobs && tool === 'sh' && String(rest[1]).includes('@@JOB@@')) {
      const n = Number(rest[3] ?? 0)
      const asked = rest.slice(4, 4 + n).map(String)
      const pids = [...String(rest[1]).matchAll(/for p in ([\d ]*); do kill/g)].flatMap(m => (m[1] ?? '').trim().split(/\s+/).filter(Boolean))
      const ps = String(rest[1]).includes('@@PS@@') && options.jobs.ps ? `@@PS@@\n${options.jobs.ps()}\n` : ''
      return ok(`${asked.map(file => `\n@@JOB@@ ${Math.floor((options.jobs?.wroteAt(file) ?? 0) / 1000)} ${file}\n${options.jobs?.output(file) ?? ''}`).join('')}\n@@ALIVE@@${pids.filter(p => options.jobs?.alive?.(p) ?? true).map(p => ` ${p}`).join('')}\n${ps}`)
    }
    // The newest process number, as a shell started now gets it, and the processes as a command that has just ended leaves them
    if (options.jobs?.pid && tool === 'sh' && String(rest[1]).includes('# pid now')) return ok(`${options.jobs.pid()}\n`)
    if (options.jobs?.ps && tool === 'sh' && String(rest[1]).includes('@@LEFT@@')) return ok(`@@LEFT@@\n${options.jobs.ps()}\n`)
    // (and as they are while a command runs, where its shell is looked for: with the shells the test says run then)
    if (options.jobs?.ps && tool === 'sh' && String(rest[1]).includes('@@SHELLS@@')) return ok(`@@SHELLS@@\n${options.jobs.shells?.() ?? ''}\n${options.jobs.ps()}\n`)
    if (options.jobs?.fd && tool === 'sh' && String(rest[1]).includes('/proc/$p/fd/1')) return ok(options.jobs.fd())
    // Whose each process is by its environment, as the test says (this chat's where it says nothing)
    if (options.jobs && tool === 'sh' && String(rest[1]).includes('# whose runs')) return ok(rest.slice(4).map(p => `${p} ${options.jobs?.owner?.(String(p)) ?? 'mine'}\n`).join(''))
    // The engine's tasks folder, where the test reads jobs
    if (options.jobs && tool === 'sh' && String(rest[1]).includes('"$1"/tasks')) return ok('/tmp/claude-501/x/s1/tasks\n')
    // What sips says of a picture, where the test gives it
    const sipsSaid = tool === 'sips' ? options.sips?.([...e.argv]) : undefined
    if (sipsSaid !== undefined) return { value: { exitCode: 0, stdout: sipsSaid, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    if (tool === 'osascript') osa.push([...e.argv])
    // The file picker Attach opens: what the test lays as picker:chosen is picked, else the person cancels it
    if (tool === 'osascript' && e.argv.some(one => String(one).includes('choose file'))) return files.has('picker:chosen') ? ok(files.get('picker:chosen') ?? '') : ok('', 1)
    // What Paste finds on the clipboard: files copied, by their paths, as the test lays clipboard:files; a picture copied
    // (clipboard:picture), saved where the mod asks; else nothing
    if (tool === 'osascript' && e.argv.some(one => String(one).includes('NSPasteboard'))) {
      const to = String(e.argv.at(-1))
      if (files.has('clipboard:picture')) return (files.set(to, files.get('clipboard:picture') ?? ''), ok(`${to}\n`))
      return ok(files.get('clipboard:files') ?? '')
    }
    // The clipboard's text, as the test lays clipboard:text
    if (tool === 'pbpaste') return ok(files.get('clipboard:text') ?? '')
    // On Windows the same through Windows PowerShell: its Open box, and its clipboard, a picture saved where CODOPUS_PASTE_TO says
    // (each line ends as Windows ends lines)
    if (tool === 'powershell' && e.argv.some(one => String(one).includes('OpenFileDialog'))) return files.has('picker:chosen') ? ok((files.get('picker:chosen') ?? '').replace(/\n/g, '\r\n')) : ok('')
    if (tool === 'powershell' && e.argv.some(one => String(one).includes('GetFileDropList'))) {
      const to = String(e.init?.env?.CODOPUS_PASTE_TO ?? '')
      if (files.has('clipboard:picture')) return (files.set(to, files.get('clipboard:picture') ?? ''), ok(`${to}\r\n`))
      return ok((files.get('clipboard:files') ?? '').replace(/\n/g, '\r\n'))
    }
    // What was handed to this Mac's keychain on security's stdin
    if (tool === '/usr/bin/security' && !files.has(KEYCHAIN)) files.set('keychain:dialog', String(rest[0]))
    if (tool === '/usr/bin/security') return (keychain.push(String(e.init?.stdin ?? '')), { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    // bin/catch-up, started in a session of its own
    if (tool === '/bin/sh' && String(rest[4] ?? '').endsWith('/bin/catch-up')) return (own.push([...e.argv]), { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    // bin/tidy, started the same way
    if (tool === '/bin/sh' && String(rest[4] ?? '').endsWith('/bin/tidy')) return (own.push([...e.argv]), ok())
    // The disk left, as df's last line, where the test lays it as df
    if (tool === 'sh' && String(rest[1]).startsWith('# disk left')) return ok(files.get('df') ?? '')
    // Codopus.app, and Codopus Asks for --asks, answer as the apps on this Mac are set: 0 shown, 2 turned off in System Settings
    if (tool?.endsWith('bin/notify')) {
      own.push([...e.argv])
      return { value: { exitCode: (rest[0] === '--asks' ? options.app?.asks : options.app?.codopus) ?? 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    if (tool === 'open') shown.push([...e.argv])
    // The talking window's own process, started apart (TALK_START): as bin/meet open, below
    if (tool === '/bin/sh' && String(rest[4] ?? '').endsWith('/bin/meet') && rest[5] === 'open') return (own.push(rest.slice(4).map(String)), files.set(`${rest[6]}/room.json`, JSON.stringify({ port: 47831, token: 't', window: 'open', talk: true })), ok())
    // The talking window's own command (bin/meet): open runs until end and writes room.json meanwhile; next --json hands over what
    // the test says was said aloud (hear), waiting until then; join, say and end are kept with the rest of the mod's own
    if (tool?.endsWith('/bin/meet')) {
      own.push([...e.argv])
      const folder = String(rest[1] ?? '')
      if (rest[0] === 'open') return (files.set(`${folder}/room.json`, JSON.stringify({ port: 47831, token: 't', window: 'open', talk: true })), new Promise(done => talkEnds.push(() => (files.delete(`${folder}/room.json`), done(ok()))))) as never
      if (rest[0] === 'end') return (files.delete(`${folder}/room.json`), talkEnds.splice(0).forEach(end => end()), talkNexts.splice(0).forEach(next => next('{"kind":"ended","why":"ended"}')), ok('the call is ending\n'))
      if (rest[0] === 'next') return (talkHeard.length ? ok(`${talkHeard.shift()}\n`) : new Promise(done => talkNexts.push(line => done(ok(`${line}\n`))))) as never
      return ok(rest[0] === 'join' ? 'the window is open again\n' : 'passed on to the voice\n')
    }
    // Tailscale's file sending, where the test says this Mac has it: the devices it reaches, and what was sent
    if (tool === 'tailscale' || tool?.endsWith('/Tailscale')) {
      if (options.tailscale === undefined) return { value: { exitCode: 127, stdout: '', stderr: 'not found', isStdoutTruncated: false, isStderrTruncated: false } }
      if (!rest.includes('--targets')) dropped.push([...e.argv])
      return { value: { exitCode: 0, stdout: rest.includes('--targets') ? options.tailscale : '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    if (tool === 'kill') killed.push(...rest.map(String))
    // A run stopped from the panel: its processes asked to end, then made to, all of them gone
    if (tool === 'sh' && String(rest[1]).startsWith('kill -TERM "$@"')) return (killed.push(...rest.slice(3).map(String)), ok(''))
    // A release on GitHub, where the test gives one: the mod's folder is Codopus's main checkout on main, a fetch of the release's
    // tag lays its commit under the download ref (and git's progress where the step reads it), and the folder's tree in that commit
    // is the one the release published unless the test says what came down instead
    const release = options.release
    if (release && tool === 'sh' && rest[1] === '"$@" 2>"$0"') {
      const argv = rest.slice(3).map(String)
      gitRan.push(argv.slice(argv.indexOf('-C') + 2).join(' '))
      if (release.fetchFails) return (files.set(String(rest[2]), 'fatal: unable to access GitHub: Could not resolve host'), ok('', 128))
      files.set(String(rest[2]), 'Receiving objects:  50% (10/20), 1.00 MiB | 2.00 MiB/s\rReceiving objects: 100% (20/20), 2.00 MiB | 2.00 MiB/s, done.\nResolving deltas: 100% (5/5), done.\n')
      files.set('git:ref', release.commit)
      return ok()
    }
    if (release && tool === 'git' && rest.includes('--show-toplevel')) return ok('/plugins-src\n')
    // No bisect or rebase under way in it, unless the test says one is
    if (release && tool === 'sh' && String(rest[1]).includes('BISECT_LOG')) return ok(release.midWay ? '' : 'clear\n')
    if (release && tool === 'sh' && String(rest[1]).includes('write-tree')) return ok(`${files.get('tree:installed') ?? release.tree}\n`)
    if (release && tool === 'env' && rest.includes('git')) {
      const args = rest.slice(rest.indexOf('-C') + 2).map(String)
      gitRan.push(args.join(' '))
      const at = (arg?: string) => (arg ?? '').replace(/\^\{commit\}$/, '')
      if (args[0] === 'rev-parse' && args.includes('--show-toplevel')) return ok('/plugins-src\n')
      if (args[0] === 'ls-files') return ok('mods/codopus/.claude-plugin/plugin.json\n')
      if (args[0] === 'rev-parse' && args.includes('--git-dir')) return ok(release.worktree ? '/plugins-src/.git/worktrees/fix\n/plugins-src/.git\n' : '/plugins-src/.git\n/plugins-src/.git\n')
      if (args[0] === 'symbolic-ref' && args[1] === 'HEAD') return ok()
      if (args[0] === 'symbolic-ref') return release.noBranch || release.detached ? ok('', 1) : ok(release.worktree ? 'fix-bar\n' : 'main\n')
      if (args.includes('--symbolic-full-name')) return ok('origin/main\n')
      if (args[0] === 'rev-parse' && args.includes('--verify')) {
        const what = args.at(-1) ?? ''
        if (what.startsWith('refs/codopus/update')) return files.has('git:ref') ? ok(`${files.get('git:ref')}\n`) : ok('', 1)
        if (what.includes(':')) return what.startsWith(`${release.commit}:`) && files.has('git:ref') ? ok(`${release.got ?? release.tree}\n`) : ok('', 1)
        return ok(`${at(what)}\n`)
      }
      if (args[0] === 'show') return ok(JSON.stringify({ name: 'codopus', version: release.manifest ?? release.version }))
      if (args[0] === 'update-ref' && args[1] === '-d') return (files.delete('git:ref'), ok())
      if (args[0] === 'merge-base') {
        const isMain = args.includes('refs/heads/main')
        const isOwn = release.ownCommits || (release.noBranch && args.includes('origin/main')) || (release.mainAhead && isMain) || (release.mainPast && isMain && !args.includes('origin/main'))
        return ok('', isOwn ? 1 : 0)
      }
      if (args[0] === 'merge') {
        if (release.overwrite) return { value: { exitCode: 1, stdout: '', stderr: 'error: Your local changes to the following files would be overwritten by merge', isStdoutTruncated: false, isStderrTruncated: false } }
        files.set('manifest', JSON.stringify({ name: 'codopus', version: release.version }))
        return ok()
      }
      if (args[0] === 'ls-remote') return ok(`${release.online ?? release.commit}\tHEAD\n`)
      return ok()
    }
    // git in the mod's folder: no checkout unless the test lays git:online, the version its branch online has; then the folder is on
    // main following origin/main, behind it, and a fast-forward (refused with what git:merge says, where laid) moves the manifest there
    if (tool === 'env' && rest.includes('git')) {
      const args = rest.slice(rest.indexOf('-C') + 2)
      const online = files.get('git:online')
      if (online === undefined) return ok('', 128)
      gitRan.push(args.join(' '))
      if (args[0] === 'merge' && args[1] !== undefined && args[1].startsWith('--ff')) {
        if (files.has('git:merge')) return { value: { exitCode: 1, stdout: '', stderr: files.get('git:merge') ?? '', isStdoutTruncated: false, isStderrTruncated: false } }
        files.set('manifest', JSON.stringify({ name: 'codopus', version: online }))
        return ok()
      }
      if (args.includes('--symbolic-full-name')) return ok('origin/main\n')
      if (args[0] === 'symbolic-ref') return ok('main\n')
      if (args[0] === 'rev-parse' && args.at(-1) === 'HEAD') return ok('aaa\n')
      if (args[0] === 'rev-parse' && args.at(-1) === '@{u}') return ok('bbb\n')
      return ok()
    }
    // Another Mac over ssh: what it answers is laid by the test as ssh:<what>; an answer sent there is kept as it was handed over
    if (tool === 'ssh') {
      sshed.push([String(e.argv.at(-1)), String(e.init?.stdin ?? '')])
      const command = String(e.argv.at(-1))
      // Presses left there for this Mac are taken once, as moving each aside there takes it
      const opens = files.get('ssh:opens') ?? ''
      if (command.startsWith("sh -c 'cd $HOME/.claude/codopus/live/outbox/")) files.delete('ssh:opens')
      const said = command.startsWith("sh -c 'cd $HOME/.claude/codopus/live/outbox/") ? opens : command.startsWith("sh -c 'L=") ? files.get('ssh:fetch') : command.startsWith("sh -c 'echo $HOME;") ? files.get('ssh:results') : files.has('ssh:down') ? undefined : ''
      return { value: { exitCode: said === undefined ? 255 : 0, stdout: said ?? '', stderr: said === undefined ? 'ssh: connect to host m4: timed out' : '', isStdoutTruncated: command.startsWith("sh -c 'echo $HOME;") && files.has('ssh:cut'), isStderrTruncated: false } }
    }
    // The looks for chats running without Codopus here and for what the app's log says: what the test lays as sh:off and sh:applog.
    // A notification told once makes its folder under live/macs/told, which a second try finds there
    if (tool === 'sh' && (String(rest[1]).includes('custom-title.json') || String(rest[1]).includes('Starting app'))) {
      const said = files.get(String(rest[1]).includes('Starting app') ? 'sh:applog' : 'sh:off') ?? ''
      return { value: { exitCode: 0, stdout: said, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    if (tool === 'sh' && String(rest[1]).startsWith('mkdir -p "$1" && mkdir "$2"')) {
      const told = `told:${String(rest[4])}`
      const isNew = !files.has(told)
      files.set(told, '')
      return { value: { exitCode: isNew ? 0 : 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    // A file made only where none is, as the update's lock is taken with the shell's noclobber
    if (tool === 'sh' && rest[1] === 'set -C; printf %s "$2" > "$1"' && rest[3] !== undefined) {
      if (files.has(String(rest[3]))) return ok('', 1)
      files.set(String(rest[3]), String(rest[4] ?? ''))
      return ok()
    }
    // A shell run here: bringing results from another Mac lays there what the test laid as remote:<folder>/<file>, and a folder moved
    // into place goes only where none has its name
    // Another chat's transcript, read for its work's Details: the file under the projects folder named by its folder, if kept
    if (tool === 'sh' && String(rest[1]).startsWith('for f in "$1/$2/$3"')) {
      const path = `${rest[3]}/${rest[4]}/${rest[5]}`
      return files.has(path) ? ok(files.get(path)) : ok('', 1)
    }
    // The lines a task added to and took from its files, as the test lays git:numstat
    // (git:numstat:<repo> for a repo of its own)
    if (tool === 'sh' && String(rest[1]).includes('git diff --numstat')) return ok(files.get(`git:numstat:${String(rest[3])}`) ?? files.get('git:numstat') ?? '')
    // Where a repo's work is, as the test lays git:place:<repo> or git:place (its facts, then status= and the files not committed),
    // and its branch's pull requests as git:prs (gh's JSON); none laid, gh is not there
    if (tool === 'sh' && String(rest[1]).startsWith('# where the work is')) return ok(files.get(`git:place:${String(rest[3])}`) ?? files.get('git:place') ?? '')
    if (tool === 'sh' && String(rest[1]).startsWith('# its pull requests')) return files.has('git:prs') ? ok(files.get('git:prs')) : ok('', 127)
    // What changed in one file, as the test lays git:diff:<the file in its repo>; a file it lays none for is new
    if (tool === 'sh' && String(rest[1]).includes('# the changes tab')) return ok(files.get(`git:diff:${String(rest.at(-1))}`) ?? 'NEW\n')
    // The move of the memory folder from its name before Codopus (chat.tsx, MEMORY_MOVE): nothing to move in the fake world
    if (tool === 'sh' && String(rest[1]).includes('export MSYS=winsymlinks')) return ok()
    if (tool === 'sh' || tool === 'bash') {
      sshed.push([String(rest[1]), String(rest.slice(3).join(' '))])
      // A stream cut short lays half of what it carried and fails
      if (String(rest[1]).includes('tar xf - -C "$S"')) {
        for (const [key, text] of [...files]) if (key.startsWith('remote:') && !(files.has('pull:cut') && key.endsWith('report.md'))) files.set(`${rest[3]}/${key.slice(7)}`, text)
        // Cut between two files, tar may end well: only the _end it closes with is missing
        if (files.get('pull:cut') === 'between') return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
        if (files.has('pull:cut')) return { value: { exitCode: 1, stdout: '', stderr: 'tar: Truncated input file', isStdoutTruncated: false, isStderrTruncated: false } }
        files.set(`${rest[3]}/_end`, '')
      }
      if (String(rest[1]).startsWith('mkdir "$3"')) {
        const [from = '', to = ''] = [String(rest[3]), String(rest[4])]
        if (![...files.keys()].some(key => key.startsWith(`${to}/`))) for (const [key, text] of [...files]) if (key.startsWith(`${from}/`)) (files.set(`${to}${key.slice(from.length)}`, text), files.delete(key))
      }
      return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    // This Mac's own name, as its Sharing settings give it
    if (tool === 'scutil') return { value: { exitCode: 0, stdout: 'Sams-MacBook-Air\n', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    if (tool === 'rm') (files.delete(String(rest.at(-1))), files.delete(`${String(rest.at(-1))}/at`))
    // A file moved aside
    if (tool === 'mv') (files.set(String(rest.at(-1)), files.get(String(rest.at(-2))) ?? ''), files.delete(String(rest.at(-2))))
    // A copy the mod makes of a file
    if (tool === 'cp') (copied.push(String(rest[2])), files.set(String(rest[2]), files.get(String(rest[1])) ?? ''))
    const isGone = killed.includes('700')
    // bin/details, as the mod records a sign-in typed in its boxes: each call laid as details:<its words>
    if (tool?.endsWith('bin/details')) return (files.set(`details:${rest.join(' ')}`, ''), ok())
    // bin/keyring, as the runners keep a value: laid by the test as keyring:<service>/<account>
    if (tool?.endsWith('bin/keyring')) {
      const key = `keyring:${rest[1]}/${rest[2]}`
      if (rest[0] === 'get') return files.has(key) ? ok(files.get(key)) : ok('', 1)
      if (rest[0] === 'has') return ok('', files.has(key) ? 0 : 1)
      if (rest[0] === 'set') return (files.set(key, String(e.init?.stdin ?? '').replace(/\n$/, '')), ok())
      if (rest[0] === 'delete') return files.has(key) ? (files.delete(key), ok()) : ok('', 1)
      if (rest[0] === 'list') return ok([...files.keys()].filter(one => one.startsWith(`keyring:${rest[1]}/`)).map(one => `${one.split('/').pop()}\n`).join(''))
      // Every service and account a value is kept under, never a value: the keys laid as secret:<name> and keychain-entry:<service>\t<account>
      // (a keychain that does not answer, where the test lays keyring:refused, fails it)
      if (rest[0] === 'entries' && files.has('keyring:refused')) return ok('', 1)
      if (rest[0] === 'entries') return ok([...files.keys()].flatMap(one => (one.startsWith('secret:') && one !== 'secret:refused' ? [`claudopus-secret\t${one.slice(7)}\n`] : one.startsWith('keychain-entry:') ? [`${one.slice(15)}\n`] : [])).join(''))
      return ok('', 2)
    }
    // git, asked what a folder is as a command would change it: a main checkout where the test lays checkout:<folder>, a worktree
    // of it where that says worktree, else no repo
    if (tool === 'git' && rest.includes('--path-format=absolute') && rest.includes('--git-common-dir') && rest.includes('--show-toplevel')) {
      const folder = String(rest[rest.indexOf('-C') + 1])
      const on = files.get(`checkout:${folder}`)
      if (on === undefined) return ok('', 128)
      return ok(`${on === 'worktree' ? `${folder}/../.git/worktrees/x` : `${folder}/.git`}\n${folder}/.git\n${folder}\n`)
    }
    // git grep, as the test lays what it finds in git:grep
    if (tool === 'git' && rest.includes('grep')) return ok(files.get('git:grep') ?? '', files.has('git:grep') ? 0 : 1)
    // git, asked where a worktree is and which branch it is on, as the test lays git:top and git:branch
    // (git:top:<folder> for a folder in a repo of its own)
    const topLaid = files.get(`git:top:${String(rest[rest.indexOf('-C') + 1])}`) ?? files.get('git:top')
    if (tool === 'git' && rest.includes('rev-parse') && rest.includes('--show-toplevel')) return ok(topLaid !== undefined ? `${topLaid}\n` : '', topLaid !== undefined ? 0 : 128)
    // and where the repo a worktree belongs to keeps its git folder, as git:common lays it
    if (tool === 'git' && rest.includes('rev-parse') && rest.includes('--git-common-dir')) return ok(files.has('git:common') ? `${files.get('git:common')}\n` : '', files.has('git:common') ? 0 : 128)
    if (tool === 'git' && rest.includes('rev-parse') && rest.includes('--abbrev-ref')) return ok(files.has('git:branch') ? `${files.get('git:branch')}\n` : '', files.has('git:branch') ? 0 : 128)
    // and what a branch adds to main: its commits' subjects as git:log lays them, the files it changes as git:diff does
    // and what a repo's main holds as a task starts: its release commits as git:releases lays them, its newest commit as git:newest does
    if (tool === 'git' && rest.includes('log') && rest.includes('--glob=refs/heads/mai[n]')) return ok(files.get(rest.includes('-1') ? 'git:newest' : rest.includes('--no-merges') ? 'git:since' : 'git:releases') ?? '')
    // (and what is online fetched first, the repo kept as git:fetched)
    if (tool === 'git' && rest.includes('fetch') && rest.includes('--no-tags')) return (files.set('git:fetched', String(rest[1])), ok())
    if (tool === 'git' && rest.includes('log') && rest.includes('--format=%s')) return ok(files.get('git:log') ?? '')
    if (tool === 'git' && rest.includes('diff') && rest.includes('--name-only')) return ok(files.get('git:diff') ?? '')
    // and where a branch's work is, as Mark as done looks (keep.tsx placeWork): its remote as git:origin lays it, the remote branches
    // holding its tip as git:remote does, its commits on no remote as git:ahead counts them, what its worktree has not committed as
    // git:status:<folder> lays it, and its push, kept as git:pushed:<folder>, refused where git:push:<folder> is laid
    const gitAt = String(rest[rest.indexOf('-C') + 1])
    if (tool === 'git' && rest.includes('remote') && rest.includes('get-url')) return ok(files.has('git:origin') ? `${files.get('git:origin')}\n` : '', files.has('git:origin') ? 0 : 2)
    if (tool === 'git' && rest.includes('branch') && rest.includes('--contains')) return ok(files.get('git:remote') ?? '')
    if (tool === 'git' && rest.includes('rev-list') && rest.includes('--count')) return ok(`${files.get('git:ahead') ?? '0'}\n`)
    if (tool === 'git' && rest.includes('status') && rest.includes('--porcelain')) return ok(files.get(`git:status:${gitAt}`) ?? '')
    if (tool === 'git' && rest.includes('push')) return (files.set(`git:pushed:${gitAt}`, rest.slice(rest.indexOf('push')).join(' ')), ok('', files.has(`git:push:${gitAt}`) ? 1 : 0))
    // and a branch's tip as git:tip lays it, and main as the remote has it as git:main lays its commits, newest first: a commit's
    // merge base with main is the commit itself only when main holds it
    if (tool === 'git' && rest.includes('rev-parse') && rest.some(arg => String(arg).startsWith('refs/heads/'))) return ok(files.has('git:tip') ? `${files.get('git:tip')}\n` : '', files.has('git:tip') ? 0 : 1)
    if (tool === 'git' && rest.includes('merge-base')) {
      const commit = String(rest[rest.indexOf('merge-base') + 1])
      return (files.get('git:main') ?? '').split(' ').includes(commit) ? ok(`${commit}\n`) : ok('base0\n')
    }
    // The secret runner: one key kept when the test lays its value, swapped for its name in what it is handed
    const kept = files.get('keychain:API_KEY')
    if (tool?.endsWith('bin/secret')) {
      // and the keys a test lays as secret:<name>, each listed by its name and hidden in what passes through
      const more = [...files].filter(([key]) => key.startsWith('secret:')).map(([key, value]) => [key.slice(7), value] as const)
      if (rest[0] === '--hide' && files.has('secret:refused')) return ok('', 1)
      const hidden = more.reduce((text, [name, value]) => text.replaceAll(value, `[hidden ${name}]`), kept ? String(e.init?.stdin ?? '').replaceAll(kept, '[hidden API_KEY]') : String(e.init?.stdin ?? ''))
      const said = rest[0] === '--list' ? `${kept ? 'API_KEY\n' : ''}${more.map(([name]) => `${name}\n`).join('')}` : hidden
      return { value: { exitCode: 0, stdout: said, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    // The leaderboard's functions and the feedback function through curl, answered as the test lays board:<fn> ("<body>\n<status>"); none laid, curl couldn't connect
    if (tool === 'curl' && /\/rest\/v1\/rpc\/|\/functions\/v1\//.test(String(e.argv.at(-1)))) {
      const fn = String(e.argv.at(-1)).split('/').at(-1) ?? ''
      boarded.push({ fn, body: JSON.parse(String(e.init?.stdin ?? '{}')) as Record<string, unknown> })
      const said = files.get(`board:${fn}`)
      const answer = () => (said === undefined ? ok('', 7) : ok(said))
      // hold:<fn> keeps the call on its way until the test lets it go: held.get(fn)?.('')
      return files.has(`hold:${fn}`) ? (new Promise(done => held.set(fn, () => done(answer()))) as never) : answer()
    }
    // jq:missing: none on the PATH (as on Windows, where Git for Windows has none), only one at its own full path
    if (tool === 'jq' && files.has('jq:missing')) return ok('', 127)
    // hold:jq keeps every chat's records being read, as they are for half a minute after a reload, until the test lets them go
    if (/jq(?:\.exe)?$/.test(tool ?? '') && files.has('hold:jq')) {
      const sum = files.get(`${String(e.argv.at(-1))}.sum`) ?? '{"s":[],"u":[],"d":[]}'
      return new Promise(done => held.set(`jq:${String(e.argv.at(-1))}`, () => done(ok(sum)))) as never
    }
    // grep -oF -e <words>... <file>: each of the words the file holds, as the look over a chat's transcript asks it (resultsUnsaid)
    if (tool === '/usr/bin/grep' && rest[0] === '-oF') {
      const text = files.get(String(rest.at(-1)))
      if (text === undefined) return ok('', 2)
      const found = rest.filter((_, n) => rest[n - 1] === '-e').filter(one => String(text).includes(one))
      return ok(found.map(one => `${one}\n`).join(''), found.length ? 0 : 1)
    }
    // grep handed a .env file for the names before each =, as the list of keys reads one: only what -o matches comes back
    if (tool === '/usr/bin/grep' && rest[0] === '-ohE') return ok((files.get(String(rest[2])) ?? '').split('\n').flatMap(line => line.match(/^\s*(?:export\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=/)?.[0] ?? []).map(one => `${one}\n`).join(''))
    const stdout = /jq(?:\.exe)?$/.test(tool ?? '')
      ? // What jq makes of a transcript: the test lays it beside it
        (files.get(`${String(e.argv.at(-1))}.sum`) ?? '{"s":[],"u":[],"d":[]}')
      : tool === 'grep'
        ? // grep -rniF --include=*.md -e <phrase> <folder>, as recall asks it, over the .md files the test laid there
          [...files]
            .filter(([path]) => path.startsWith(`${String(rest.at(-1)).replace(/\/$/, '')}/`) && path.endsWith('.md'))
            .flatMap(([path, text]) => String(text).split('\n').flatMap((line, i) => (line.toLowerCase().includes(String(rest[rest.indexOf('-e') + 1]).toLowerCase()) ? [`${path}:${i + 1}:${line}\n`] : [])))
            .join('')
        : tool === 'lsof' && rest.includes('-iTCP')
          ? `p635\nn*:7000\n${isGone ? '' : 'p700\nn127.0.0.1:3100\nn[::1]:3100\n'}`
          : tool === 'lsof'
            ? `p635\nfcwd\nn/\np700\nfcwd\nn${HOME}/Documents/GitHub/3d-sandbox\n`
            : tool === 'ps' && rest.includes('-ww')
              ? // The commands running on this Mac, as a test lays them
                (files.get('ps:running') ?? '')
            : tool === 'ps' && rest.includes('-A')
              ? '  1 0 /sbin/launchd\n500 1 /Users/sam/Library/claude.app/Contents/MacOS/claude\n600 500 /bin/zsh\n700 600 /usr/local/bin/node\n635 1 /System/ControlCenter\n'
              : tool === 'ps'
                ? '700 node /repo/node_modules/.bin/next dev -p 3100\n635 /System/ControlCenter\n'
                : tool === 'stat'
                  ? // A folder's birth in seconds, as a test lays it as born:<folder>
                    (files.get(`born:${String(rest.at(-1))}`) ?? '')
                  : ''
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  }
  on('tool.register', (_, e) => ({ value: { tool: `mcp__codopus__${e.name}` } }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('ui.open', (_, e) => {
    events.push(`open ${e.id}`)
    opened.push(e.id)
    tabs.push(`${e.id}: ${e.title}`)
    // A screen with nowhere to draw a pane, as a Remote Control chat seen from another device
    if (options.unplaced) return { value: { isPlaced: false, reason: 'no-surface' } } as never
    if (options.narrow && !options.narrow.isPressing) {
      if (options.live && !options.live.some(one => one.id === e.id)) options.live.push({ id: e.id, isShown: false, isPlaced: false })
      return { value: { isPlaced: false, reason: 'unasked below 144 columns (42 now)' } } as never
    }
    // `blind`: an engine with no surface to ask (a chat the app runs on another Mac over ssh) says nothing of any tab, drawn or not
    if (options.live && !options.live.some(one => one.id === e.id)) options.live.push({ id: e.id, isShown: false, isPlaced: !options.blind })
    // `raises`: the app brings forward a tab the mod asks for from a press in one of its own tabs, and gives it the keyboard
    if (options.live && options.raises && e.focus) for (const one of options.live) Object.assign(one, { isShown: one.id === e.id, isFocused: one.id === e.id })
    return { value: { isPlaced: true } }
  })
  on('session.append', (_, e, next) => {
    if (e.agentId !== undefined && options.ended?.has(e.agentId)) return { deny: 'no running loop' } as never
    appended.push(`${e.agentId}: ${(e.message.content[0] as { text?: string }).text ?? ''}`)
    return next(e)
  })
  // (`slow`: `send <agent>` is held until the test lets it go, as a task's message is slow to go out on a Mac under load)
  on('session.send', async (_, e) => {
    await options.slow?.(`send ${e.to}`)
    if (options.unresumable?.has(e.to)) return { isDelivered: false, reason: 'no such agent' } as never
    // `unseen`: the agents a message started from a timer of the mod's, as the clock moved with no hook around it: the engine
    // leaves every hook of the mod out of such a run (seen in the kit: a hook of the mod's own answers its call from inside a hook,
    // and is left out of the same call from a timer)
    if (options.unseen && moving) options.unseen.push(e.to)
    resumed.push(`${e.to}: ${e.text}`)
    return { isDelivered: true } as never
  })
  // A command a test holds running until it lets it go, with what it then prints: `held.get(id)?.(text)`
  const held = new Map<string, (text: string) => void>()
  // A call a test starts and leaves running, kept so its test can end it: `keep(call)`, then `await settle()` as the test ends.
  // Left running, the call ends after its test, and the look the mod takes as a call ends runs against a later test's files
  const kept: Promise<unknown>[] = []
  const keep = <T,>(call: Promise<T>) => (kept.push(call.catch(() => undefined)), call)
  // Lets every held command go and every wait for a second end, until each kept call has ended
  const settle = async () => {
    let isDone = false
    const all = Promise.all(kept.splice(0)).then(() => (isDone = true))
    for (let n = 0; n < 2000 && !isDone; n++) {
      for (const [id, go] of [...held]) (held.delete(id), go(''))
      wake()
      await Promise.race([all, new Promise<void>(resolve => setTimeout(() => resolve(), 5))])
    }
    if (!isDone) throw new Error('a call the test kept did not end')
  }
  on('tool.call', async (_, e) => {
    if (e.tool === 'Agent') agentModels.push((e as { model?: string }).model)
    const command = String((e as { command?: string }).command ?? '')
    // The person says no to the app's prompt for this tool
    // as the engine says it: an error result in words, the same for an approval cut short
    if (files.get('refuse') === e.tool) return { result: "The user doesn't want to proceed with this tool use. The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file). STOP what you are doing and wait for the user to tell you how to proceed.", isError: true } as never
    if (files.get('interrupt') === e.tool) return { result: '[Request interrupted by user for tool use]', isError: true } as never
    // A command marked to fail at its end (npm run build # fails) fails as the engine's does, with what the test lays in `fails`
    if (e.tool === 'Bash' && command.endsWith(' # fails')) return { result: `Exit code 1\n${files.get('fails') ?? ''}`, isError: true } as never
    // Claude Code's auto mode refuses this tool outright, as it does a background task's call, with no prompt to the person
    if (files.get('auto-refuse') === e.tool) return { result: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Unauthorized Access]. If you have other tasks that don't depend on this action, continue working on those.", isError: true } as never
    // What the chat had been told when a hand-back reached the engine, which hands it on at once
    if (String(e.tool) === 'SubagentHandback') (atHandback.push(appended.length), resumedAtHandback.push(resumed.length))
    // Claude Code refuses a hand-back with a plain result too, as for a second report
    if (String(e.tool) === 'SubagentHandback' && files.get('handback-not-sent')) return { result: { success: false, message: 'Nothing was sent: an earlier report of yours was already delivered.' } } as never
    // A command started detached prints its process, as `echo $!` does
    if (e.tool === 'Bash' && /\bnohup\b/.test(command) && command.includes('$!')) return { result: { stdout: '48213\n', stderr: '', interrupted: false } } as never
    // A command that writes a file of the memory folder, by a path the hook cannot read in it: `effect <name> <text>` writes it,
    // `effect <name>` takes it away, and `effect <name> hold <key>` writes it once the test lets the call end
    // Write to the person's rules and roles writes them, as the tool does
    if (e.tool === 'Write' && /\/\.claude\/codopus\/(?:rules|roles)\//.test(String((e as { file_path?: string }).file_path))) files.set(String((e as { file_path?: string }).file_path), String((e as { content?: string }).content ?? ''))
    if (e.tool === 'Bash' && command.startsWith('effect ')) {
      const [, name = '', ...text] = command.split(' ')
      if (text[0] === 'hold') await new Promise<string>(done => held.set(text[1] ?? '', done))
      if (text.length) files.set(`${MEMORY}/${name}`, text[0] === 'hold' ? text.slice(2).join(' ') : text.join(' '))
      else files.delete(`${MEMORY}/${name}`)
      return { result: { stdout: '', stderr: '', interrupted: false } } as never
    }
    // (or a real command marked to be held by a comment at its end: curl ... # hold dl)
    if (e.tool === 'Bash' && / # hold (\S+)$/.test(command)) return { result: { stdout: await new Promise<string>(done => held.set(command.match(/ # hold (\S+)$/)?.[1] ?? '', done)), stderr: '', interrupted: false } } as never
    // One sent to the background comes back at once, as the engine's does, and ends with the test
    if (e.tool === 'Bash' && (e as { run_in_background?: boolean }).run_in_background && command.startsWith('hold ')) {
      void new Promise<string>(done => held.set(command.slice(5), done))
      return { result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: `bg-${e.tool_use_id}` } } as never
    }
    if (e.tool === 'Bash' && command.startsWith('hold ')) return { result: { stdout: await new Promise<string>(done => held.set(command.slice(5), done)), stderr: '', interrupted: false } } as never
    if (e.tool === 'Bash' && command.includes('admin')) admins.push({ command, grants: [...files].filter(([path]) => path.startsWith(`${MEMORY}/admin-grants/`)).map(([, text]) => JSON.parse(text)) })
    // A tool gives what the test lays as result:<tool>:<its action>, as JSON
    const action = String((e as { action?: unknown }).action ?? '')
    if (files.has(`result:${e.tool}:${action}`)) return { result: JSON.parse(files.get(`result:${e.tool}:${action}`) ?? '{}') } as never
    // A command prints what the test lays as stdout:<the command>
    if (e.tool === 'Bash' && files.has(`stdout:${command}`)) return { result: { stdout: files.get(`stdout:${command}`), stderr: '', interrupted: false } } as never
    // (a stop the test holds, `stop <task>`, as Claude Code's own stop of a task with helpers and commands takes seconds under load)
    if (e.tool === 'TaskStop') await options.slow?.(`stop ${String((e as { task_id?: string }).task_id)}`)
    if (e.tool === 'TaskStop') stopped.push(String((e as { task_id?: string }).task_id))
    if (e.tool === 'SendMessage') sent.push(String((e as { message?: string }).message))
    // A command that prints the key, as one could print it by mistake
    if (e.tool === 'Bash' && String((e as { command?: string }).command).includes('echo $API_KEY')) return { result: { stdout: `token is ${files.get('keychain:API_KEY') ?? 'none'}`, stderr: '', interrupted: false } } as never
    // A file that holds the key, as a .env does
    if (e.tool === 'Read' && String((e as { file_path?: string }).file_path).endsWith('/.env')) return { result: { type: 'text', file: { content: `API_KEY=${files.get('keychain:API_KEY') ?? 'none'}` } } } as never
    // A workflow runs in the background: the tool answers with its run, its task and where its transcripts go
    // A command sent to the background answers at once with its task, as a real one did on 13 Nov; a watch the same
    if (e.tool === 'Bash' && (e as { run_in_background?: boolean }).run_in_background) return { result: { stdout: '', stderr: '', interrupted: false, isImage: false, noOutputExpected: false, backgroundTaskId: `bg-${e.tool_use_id}` } } as never
    // SBOS's list of names, as the test lays it
    if (e.tool === 'mcp__sbos__secrets') return { result: { content: [{ type: 'text', text: files.get('sbos:secrets') ?? '[]' }] } } as never
    if (e.tool === 'Monitor') {
      // as the engine answers: a watch not kept for good ends at its time limit, at most 30 minutes
      const w = e as { timeout_ms?: number; persistent?: boolean | string }
      const forGood = w.persistent === undefined || w.persistent === true || w.persistent === 'true'
      return { result: { taskId: `mon-${e.tool_use_id}`, timeoutMs: forGood ? 0 : Math.min(w.timeout_ms ?? 300_000, 1_800_000), persistent: forGood } } as never
    }
    // Anthropic's page reader refuses the page with what the test lays as webfetch-error:<url>, as it refuses one for its robots.txt
    const url = String((e as { url?: unknown }).url ?? '')
    if (e.tool === 'WebFetch' && files.has(`webfetch-error:${url}`)) return { result: files.get(`webfetch-error:${url}`), isError: true } as never
    if (e.tool === 'WebFetch' && files.has(`webfetch-result:${url}`)) return { result: JSON.parse(files.get(`webfetch-result:${url}`) ?? '{}') } as never
    if (e.tool === 'Workflow') return { result: { status: 'async_launched', taskId: 'wt1', runId: 'wf_1', taskType: 'local_workflow', workflowName: 'rounds', transcriptDir: '/t/wf_1', scriptPath: '/t/wf_1.js' } } as never
    return { result: 'ran' } as never
  })
  on('agent.spawn', (_, e) => {
    prompts.push(e.prompt)
    backgrounds.push(e.background)
    asked.push(e.model)
    types.push((e as { subagentType?: string }).subagentType)
    const resume = (e as { resume?: { agentId?: string } }).resume
    // The model an agent's own type starts it on, by its task's few words, as Explore starts on Haiku
    return { model: options.startedOn?.[e.description ?? ''] ?? options.model ?? 'm', agentId: resume?.agentId ?? `a${(spawned += 1)}` } as never
  })
  // The kinds of agent the mod registers, by name
  on('agent.register', (_, e) => (registered.push(String((e as { name?: string }).name)), (kindTools[String((e as { name?: string }).name)] = (e as { tools?: string[] }).tools ?? []), { value: undefined }) as never)
  on('agent.list', () => ({ value: Object.entries(options.agents ?? {}).map(([id, status]) => ({ id, description: 'Listed by the engine', type: options.kinds?.[id] ?? 'fork', status, ...(options.parents?.[id] ? { parentId: options.parents[id] } : {}) })) as never }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => {
    if (e.origin.kind !== 'composer') (submitted.push(e.text), submittedContext.push((e.context ?? []).join('\n')))
    return { text: e.text, context: e.context }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  // The sounds played and the notifications raised, each as "title | text"
  on('audio.play', (_, e) => {
    played.push(String((e.clip as { asset?: string }).asset))
    return { value: undefined }
  })
  // The app takes it, or, as the desktop app does today, takes none from a mod
  on('ui.notify', (_, e) => {
    if (options.app?.noSurface) return { value: { isSent: false, reason: 'no-surface' } } as never
    notified.push(`${e.title ?? ''} | ${e.text}`)
    return { value: { isSent: true, channel: 'client' } } as never
  })
  on('tool.describe', (_, e) => ({ description: e.description }))
  // The settings hooks beneath: none answers a permission request, unless a test lays one that allows
  on('classic.Notification', () => ({}) as never)
  on('classic.PostToolBatch', () => ({}) as never)
  on('classic.PermissionRequest', () => (files.has('settings:allow') ? { decision: { behavior: 'allow' } } : {}) as never)
  on('session.compact', (_, e) => {
    compacts.push(e.instructions)
    return { messages: e.messages }
  })

  return { hear, windowsRuns, files, completed, pressRuns, titles, compacts, opened, tabs, viewed, stopped, killed, closed, logged, sent, appended, submitted, submittedContext, resumed, atHandback, resumedAtHandback, mcps, clock, copied, stepped, played, notified, osa, own, shown, dropped, terminals, sshed, events, held, keep, settle, keychain, admins, boarded, wake, gitRan, backgrounds, agentModels, asked, types, registered, kindTools }
}

// A world whose commands a test answers first: `first` gives a command's answer, or nothing to leave it to the world
type RunAnswer = { value: { exitCode: number; stdout: string; stderr: string; isStdoutTruncated: boolean; isStderrTruncated: boolean } }
const ran = (stdout = '', exitCode = 0, stderr = ''): RunAnswer => ({ value: { exitCode, stdout, stderr, isStdoutTruncated: false, isStderrTruncated: false } })
const runsFirst = (on: On, first: (argv: readonly string[]) => RunAnswer | undefined) =>
  new Proxy(on, {
    apply: (to, self, args: unknown[]) => {
      const [name, handle] = args as [string, (c: unknown, e: { argv: readonly string[] }) => unknown]
      if (name !== 'process.run') return Reflect.apply(to as never, self, args)
      return Reflect.apply(to as never, self, [name, (c: unknown, e: { argv: readonly string[] }) => first(e.argv) ?? handle(c, e)])
    },
  }) as On

// A seal as the test world makes it: 64 hex digits from the key and the message, the same for the same two
const fakeSeal = (key: string, message: string) =>
  Array.from({ length: 8 }, (_, n) => [...`${n}${key}\n${message}`].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261 + n).toString(16).padStart(8, '0')).join('')
// A box's value as the test world seals it to a runner's key: hex of the key's start and the value, long as a real one, never the
// value itself as typed
const boxSealed = (key: string, value: string) => `${[...`${key.slice(0, 12)}|${value}`].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')}`.padEnd(344, 'A')
// The public half of a runner's key, as bin/admin puts it in a request
const BOX_PUBLIC = `MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA${'x'.repeat(300)}IDAQAB`
// One of the person's settings or texts as Config writes it: the file, and what Codopus knows it holds, so no check puts it back
const ownSet = (files: Map<string, string>, name: string, text: string) => {
  const kept = (() => {
    try {
      return (JSON.parse(files.get(`${MEMORY}/admin-known.json`) ?? '{}') as { files?: Record<string, string | null> }).files ?? {}
    } catch {
      return {}
    }
  })()
  const known = { ...kept, [name]: text }
  if (!files.has('keychain:known')) files.set('keychain:known', 'key-known')
  const count = (() => {
    try {
      return Number((JSON.parse(files.get(`${MEMORY}/admin-known.json`) ?? '{}') as { count?: number }).count ?? 0) + 1
    } catch {
      return 1
    }
  })()
  files.set(`${MEMORY}/admin-known.json`, JSON.stringify({ files: known, count, seal: fakeSeal(files.get('keychain:known') ?? '', `known\n${count}\n${JSON.stringify(known)}`) }))
  files.set(`${MEMORY}/${name}`, text)
}
// A button of the open card by its key less the count of presses the card adds to it, where it adds one
const keyed = async (pane: { findAll: (q: { type: string }) => Promise<readonly { key: string | undefined; props: Record<string, unknown> }[]> }, base: string) =>
  (await pane.findAll({ type: 'Button' })).find(one => new RegExp(`^${base}(?:-\\d+)?$`).test(one.key ?? ''))
const pressed = async (pane: { press: (q: { key: string }) => Promise<unknown> } & Parameters<typeof keyed>[0], base: string) => pane.press({ key: (await keyed(pane, base))?.key ?? base })
// How many tasks are under Done, as its heading says (`Done 2`, `Done 0` when none): read under its tab, the only place Done is
// drawn, then All picked again, where the cards up are
const DONE_HEAD = /^Done [\d,]+$/
const doneCount = async (pane: Awaited<ReturnType<Parameters<TestBody>[0]['ui']['mount']>>) => {
  await pressed(pane, 'tasks-finished')
  const head = await until(async () => pane.find({ type: 'Text', text: DONE_HEAD }))
  await pressed(pane, 'tasks-all')
  await until(async () => ((await pane.find({ type: 'Text', text: DONE_HEAD })) ? undefined : true))
  return head ? Number(String(head.text).replace(/\D/g, '')) : NaN
}
const spawn = { subagentType: 'general-purpose', fork: false, background: true, description: 'Fix the nose' } as const
// The memory folder on the Windows PC of world(on, { windows: true })
const WINDOWS_MEMORY = 'C:/Users/sam/.claude/codopus'
// A Windows PC's own programs, as a test gives them, for world(windowsPC(on, answer).on, { windows: true }). Each command the mod
// runs by itself there, not in Git's bash (PowerShell, tasklist, taskkill, netstat), is kept in `runs` with the environment it was
// handed, and answers what `answer` gives (its output; undefined for the world's own answer). In Git's bash ps, lsof and pgrep see
// no Windows program and say nothing, and a shell's $PPID is 1, as MSYS gives a process Windows started
type WindowsRun = { argv: string[]; env: Record<string, string>; cwd: string }
const windowsPC = (on: On, answer: (run: WindowsRun) => string | undefined = () => undefined) => {
  const runs: WindowsRun[] = []
  const said = (stdout: string, exitCode = 0) => ({ value: { exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
  const wrapped = new Proxy(on, {
    apply: (to, self, args: unknown[]) => {
      const [name, handle] = args as [string, (c: unknown, e: { argv: readonly string[]; init?: { env?: Record<string, string>; cwd?: string } }) => unknown]
      if (name !== 'process.run' || typeof handle !== 'function') return Reflect.apply(to as never, self, args)
      const run = (c: unknown, e: { argv: readonly string[]; init?: { env?: Record<string, string>; cwd?: string } }) => {
        const argv = [...e.argv]
        const inBash = argv[0] === GIT_BASH && argv[1] === '-c' && argv[2] === 'exec "$0" "$@"'
        const tool = String(inBash ? argv[3] : argv[0])
        if (inBash && /^(?:ps|lsof|pgrep|pkill)$/.test(tool)) return said('', 1)
        if (inBash && tool === '/bin/sh' && argv[5] === 'echo $PPID') return said('1\n')
        if (!inBash) {
          const one = { argv, env: { ...(e.init?.env ?? {}) }, cwd: e.init?.cwd ?? '' }
          runs.push(one)
          const out = answer(one)
          if (out !== undefined) return said(out)
        }
        return handle(c, e)
      }
      return Reflect.apply(to as never, self, [name, run])
    },
  }) as On
  return { on: wrapped, runs }
}
// What the panel shows after work that is not awaited, such as a look at the servers. It waits by the wall clock, up to 40 seconds
// (inside a test's minute), not by a count of tries: on a loaded machine or GitHub's slower runner a
// count of tries ran out before the work did
declare const Date: { now: () => number; UTC: (year: number, month: number, day?: number, hours?: number) => number }
const until = async <T,>(look: () => Promise<T | undefined>) => {
  for (const end = Date.now() + 40_000; ; ) {
    const got = await look()
    if (got) return got
    if (Date.now() > end) return undefined
    await new Promise<void>(resolve => setTimeout(() => resolve(), 5))
  }
}
// Config's More opened, where it is closed
const moreShown = async (pane: Parameters<typeof pressed>[0]) => {
  if (await keyed(pane, 'config-more-show')) await pressed(pane, 'config-more-show')
  return until(async () => ((await keyed(pane, 'config-more-hide')) ? true : undefined))
}

// ---- Set-ups more than one area uses ----

const steps = async ($: Parameters<TestBody>[0], index: number, model: string, agentId?: string) => {
  const chunks: { kind: string; name?: string; text?: string }[] = []
  for await (const c of $.turn.step({ turnId: 't', index, model, messageCount: 2, ...(agentId ? { agentId } : {}) })) chunks.push(c as never)
  return chunks
}

const ADMIN = '/plug/codopus/bin/admin'
const GRANTS = `${MEMORY}/admin-grants/`
const ALLOWED = `${MEMORY}/admin-allowed.json`
// A piece of work under way in a chat of Sam's, and the panel
const gated = async ($: Parameters<TestBody>[0], on: On, config: Record<string, unknown> = {}, options: Parameters<typeof world>[1] = {}) => {
  const w = world(on, options)
  w.files.set(`${MEMORY}/config.json`, JSON.stringify({ name: 'Sam', ...config }))
  await $.session.start(start)
  await $.prompt.submit({ text: 'fix the hosts file', wait: false, origin: composer })
  // (a plan's task, whose release waits for the press, as every task's does)
  await $.agent.spawn({ ...spawn, description: 'Fix the hosts file', prompt: 'fix the hosts file\nPlan to-do: hosts/1' } as never)
  const list = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  const bash = (id: string, command: string, agentId = 'a1', more: Record<string, unknown> = {}) => $.tool.call({ tool: 'Bash', tool_use_id: id, command, agentId, ...more } as never)
  const labels = async () => (await list.findAll({ type: 'Button' })).map(one => String(one.props.label ?? ''))
  // The call is held once its buttons are on the card
  const held = async (id: string) => until(async () => keyed(list, `gate-${id}-0-deny`))
  const grants = () => [...w.files.keys()].filter(path => path.startsWith(GRANTS))
  // A press on a card's gate, and the second after which the held call reads it
  const press = async (key: string) => (await pressed(list, key), w.wake())
  return { ...w, holding: w.held, list, bash, labels, held, grants, press }
}

// A prompt's Yes or No, by the start of its key: the prompt's id and the count of presses follow
const button = async (pane: { findAll: (q: { type: string }) => Promise<readonly { key: string | undefined; props: Record<string, unknown> }[]> }, start: string) =>
  (await pane.findAll({ type: 'Button' })).find(one => String(one.key ?? '').startsWith(start))

const NOW = 1_700_000_000_000
// This chat's own work as its file shares it with the other chats
const read$todos = async (files: Map<string, string>) => (JSON.parse(files.get(`${MEMORY}/live/engine-id.json`) ?? '{}').cards?.find((one: { id: string }) => one.id === 'a1') ?? {}) as { ask?: { text: string } }
// Another chat's file as that chat writes it: one piece of work that asks for a go-ahead, and one that runs
const otherChat = (at: number, chat = 'chat-b', title = 'Billing page') =>
  JSON.stringify({
    chat,
    title,
    folder: '/repo/billing',
    host: '',
    at,
    cards: [
      { id: 'b1', parentId: '', isFork: false, tokens: 0, model: 'claude-opus-5-5', title: 'Send the invoices', words: 'send them', items: [{ text: 'Draft the mail', state: 'done' }], entries: [{ at, kind: 'note', text: 'I drafted the mail.' }], answer: '', ask: { text: 'May I send 12 invoices?', choices: ['Send', 'Not now'], from: 'b1', at }, startedAt: at - 60_000, endedAt: 0, status: 'working' },
      { id: 'b2', parentId: '', isFork: false, tokens: 0, title: 'Check the totals', words: 'check', items: [], entries: [{ at, kind: 'note', text: 'Adding up March.' }], answer: '', startedAt: at - 30_000, endedAt: 0, status: 'working' },
    ],
  })
// A drawing past what the app draws (2000 parts, 32 deep, 262144 characters) is thrown away whole by the app, with no word to the
// mod, and the tab says "Nothing to show yet" for good (19 Nov: Details of a task with 22 helpers and 206 ended commands). The
// app's own check, as it runs before it draws a tab
const appDraws = (tree: unknown) => {
  let parts = 0
  let deepest = 0
  const plain = (n: unknown): unknown => {
    if (n === null || n === undefined || typeof n === 'boolean') return null
    if (typeof n === 'string' || typeof n === 'number') return String(n)
    if (Array.isArray(n)) return n.map(plain).filter(one => one !== null)
    const el = n as { type?: string; key?: string; props?: Record<string, unknown>; children?: unknown[] }
    const props: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(el.props ?? {})) if (typeof v !== 'function' && k !== 'children' && v !== undefined) props[k] = v
    return { type: el.type, props: { ...props, key: el.key }, children: (el.children ?? []).map(plain).filter(one => one !== null) }
  }
  const walk = (n: unknown, depth: number) => {
    if (typeof n === 'string') return void (parts += 1)
    const el = n as { children?: unknown[] }
    parts += 1
    deepest = Math.max(deepest, depth + 1)
    for (const child of el.children ?? []) walk(child, depth + 1)
  }
  const sent = plain(tree)
  walk(sent, 0)
  return { parts, deepest, chars: JSON.stringify(sent).length, isDrawn: parts <= 2000 && deepest <= 32 && JSON.stringify(sent).length <= 262_144 }
}
// The desktop draws each moving picture (an Svg with isInteractive) in a frame of its own, and when a pane is drawn again keeps a
// frame it drew before, its animation going on, only as its engine surface matches them (Uc, in the app's own code): in the new
// drawing's order, each takes the first frame of the drawing before, at or after the last one taken, that is the same picture with
// the same words and size, whose elements from the pane's top down are as many and of the same kinds, and none of them taken for
// another place. Any other is made anew and its animation starts again (27 Nov: rings that turned a little and jumped back). Each
// moving picture of the new drawing, by its words, and whether the app keeps it
const appKeeps = (before: unknown, after: unknown) => {
  type El = { type?: string; props?: Record<string, unknown>; children?: unknown[] }
  const TAGS: Record<string, string> = { Box: 'div', Text: 'span', div: 'div', span: 'span', b: 'b' }
  type Frame = { path: object[]; tags: string[]; leaf: string; alt: string; isMoving: boolean }
  const framesOf = (root: unknown) => {
    const out: Frame[] = []
    const walk = (n: unknown, path: object[], tags: string[]): void => {
      if (!n || typeof n !== 'object') return
      if (Array.isArray(n)) return n.forEach(one => walk(one, path, tags))
      const el = n as El
      const p = el.props ?? {}
      if (el.type === 'Svg') {
        if (p.isInteractive) out.push({ path: [...path, el], tags: [...tags, 'iframe'], leaf: JSON.stringify([p.source, p.alt, p.width, p.height]), alt: String(p.alt), isMoving: String(p.source).includes('<animate') })
        return
      }
      // A part that is no element of the app's own puts its children in its parent's place
      const tag = el.type ? TAGS[el.type] : undefined
      for (const child of el.children ?? []) tag ? walk(child, [...path, el], [...tags, tag]) : walk(child, path, tags)
    }
    walk(root, [], [])
    return out
  }
  const old = framesOf(before)
  const map = new Map<object, object>()
  const used = new Set<object>()
  let from = 0
  return framesOf(after).flatMap(f => {
    const i = old.findIndex((o, n) => n >= from && o.path.length === f.path.length && o.leaf === f.leaf && f.path.every((el, k) => (map.has(el) ? map.get(el) === o.path[k] : !used.has(o.path[k]!) && o.tags[k] === f.tags[k])))
    if (i !== -1) ((from = i + 1), f.path.forEach((el, k) => (map.set(el, old[i]!.path[k]!), used.add(old[i]!.path[k]!))))
    return f.isMoving ? [{ alt: f.alt, isKept: i !== -1 }] : []
  })
}

// A task's own screen (bin/screen): its card's line and View screen, a question's View screen, and its end with its task

test("a task serving a screen of its own says so on its card with View screen, which opens the person's window onto it; a question asked with `screen` has View screen too, which opens that window with their hands on it, and without a screen the task is told to start one; and a screen left serving is stopped once its task is delivered", async ($, on) => {
  const ran: string[] = []
  // (the first wait for their hand back ends as the runner's does when they close their window instead: exit 6)
  let waits = 0
  // (and one is held until the test lets it go, `letGo`, while `isHeld`)
  let isHeld = false
  let letGo = () => undefined as unknown
  // (a picture its screen takes is a file where it said)
  let shoot = (_path: string) => undefined as unknown
  const { appended, files } = world(on, { slow: what => (/bin\/screen /.test(what) ? (ran.push(what.replace(/^run \S*bin\/screen /, '')), / shot \S+\.png/.test(what) && shoot(/ shot (\S+\.png)/.exec(what)?.[1] ?? ''), / wait$/.test(what) ? (++waits === 1 ? 6 : isHeld ? new Promise<void>(go => void (letGo = go)) : undefined) : undefined) : undefined) })
  shoot = path => files.set(path, 'png')
  await $.session.start(start)
  await $.agent.spawn({ ...spawn, prompt: 'Fix the nose in /repo' } as never)
  const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  const views = async () => (await pane.findAll({ type: 'Button' })).filter(one => one.props.label === 'View screen')
  // Computer use works the person's own desktop: a task is refused it, whichever of its tools, and sent to its own screen
  for (const tool of ['mcp__computer-use__left_click', 'mcp__computer-use__app_click', 'mcp__computer-use__screenshot']) {
    const r = (await $.tool.call({ tool, tool_use_id: `cu-${tool}`, agentId: 'a1', coordinate: [10, 10] } as never)) as { deny?: string }
    expect(`${tool}: ${r.deny}`).toMatch(/^\S+: Not run: computer use works on .+ own desktop, .*bin\/screen NAME app 'APP'.* `menu`/)
  }
  // Work in a page of the app's browser pane is turned back once, to the task's own screen, whatever its instructions say of the
  // pane (10 Dec, a friend's Mac: "Draw me a dinosaur in Paint in the browser" was painted there, far worse, as the chat's
  // instructions named the pane); asked again, for a person who asked for the pane itself, it runs
  const inPane = { tool: 'mcp__Claude_Browser__computer', agentId: 'a1', action: 'left_click_drag', start_coordinate: [10, 10], coordinate: [40, 40] }
  expect(((await $.tool.call({ ...inPane, tool_use_id: 'bp1' } as never)) as { deny?: string }).deny).toMatch(/^Not run: work in a page .*not in the app's browser pane, whatever your instructions .*bin\/screen NAME start`.*bin\/screen NAME browser URL`/)
  expect(((await $.tool.call({ ...inPane, tool_use_id: 'bp2' } as never)) as { deny?: string }).deny ?? '').not.toContain('browser pane')
  // A go-ahead that ends with its question is shown at once
  for (const [id, text, details] of [['w4', 'Buy the smallest pack on iproyal.com for about $7?', ''], ['w5', 'Turn on Bank transfers for Clipify Labs in Stripe?', 'https://dashboard.stripe.com/settings/payment_methods']]) {
    expect(String((await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: id, agentId: 'a1', text, details, choices: ['Go ahead'] } as never)).result)).not.toContain('Not shown')
    await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: `${id}-clear`, agentId: 'a1', text: '' } as never)
  }
  // A question that sends the person to a website to do even one step there alone is turned back, with how to do it on its own
  // screen, whatever rules the task started with (7 Dec: "Switch on Bank transfers ... open the link, find Bank transfers, press
  // Turn on" got past a check that wanted two kinds of step). With no screen running, asked again as it is, it is shown, as a task
  // whose screen will not start still needs it
  const stripe = { tool: 'mcp__codopus__ask', agentId: 'a1', text: 'Switch on Bank transfers for Clipify Labs in Stripe: open the link, find Bank transfers, press Turn on.', details: 'Link: https://dashboard.stripe.com/acct_1/settings/payment_methods' }
  const away = String((await $.tool.call({ ...stripe, tool_use_id: 'w1' } as never)).result)
  expect(away).toMatch(/^Not shown: this question sends the person to a website to do its steps there alone\. Do them yourself on a screen of your own: `\S*bin\/screen NAME start`/)
  expect(away).toContain('A service the person names, such as Stripe, is opened there and set up by you')
  expect(away).toContain('bin/secret KEY --keep`')
  expect(await pane.find({ type: 'Text', text: /Switch on Bank transfers/ })).toBeUndefined()
  expect(String((await $.tool.call({ ...stripe, tool_use_id: 'w2' } as never)).result)).not.toContain('Not shown')
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'w3', agentId: 'a1', text: '' } as never)
  // With no screen of its own, its card has no line and no button, and a question about one is told why it has none
  const early = await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k1', agentId: 'a1', text: 'Sign in to Google on my screen.', choices: ['I signed in'], screen: true } as never)
  expect(early.result).toContain('`screen` was left out: you have no screen of your own running')
  expect(await views()).toEqual([])
  // A task's command or tool that would type, press or bring an app in front on the person's own desktop is refused, with where its
  // own screen does it (8 Dec: its keystroke went into the person's chat box); the chat's own thread is not held to it
  const typed = `B=/mods/codopus/bin/screen; S=make-a-song; osascript -e 'tell application id "com.apple.logic10" to activate'; $B $S click 560 260; osascript -e 'tell application "System Events" to tell process "Logic Pro" to keystroke "86 1 1 1"'`
  expect(((await $.tool.call({ tool: 'Bash', tool_use_id: 'h1', agentId: 'a1', command: typed } as never)) as { deny?: string }).deny).toMatch(/^Not run: .*own desktop.*bin\/screen NAME app 'APP'/)
  expect(((await $.tool.call({ tool: 'mcp__claude-in-chrome__computer', tool_use_id: 'h2', agentId: 'a1', action: 'screenshot' } as never)) as { deny?: string }).deny).toMatch(/^Not run: Claude in Chrome works/)
  expect(((await $.tool.call({ tool: 'Bash', tool_use_id: 'h3', command: typed } as never)) as { deny?: string }).deny ?? '').not.toContain('own desktop')
  // Serving one: the card says so, and View screen opens the window, to watch; started with its folder in a shell variable too
  // (10 Dec: `B=…/bin; $B/screen NAME start` showed as a server, and its Touch ID question was told it had no screen)
  await $.tool.call({ tool: 'Bash', tool_use_id: 's1', agentId: 'a1', command: "B='/mods/codopus/bin'; $B/screen fix-the-nose start --size 1280x800", description: 'Serve its own screen', run_in_background: true } as never)
  expect((await until(async () => pane.find({ type: 'Text', text: 'In use now' })))?.text).toBe('In use now')
  // With its screen running, a question that sends the person to a website, a key's `from` too, is turned back every time, naming
  // that screen
  const proxy = { tool: 'mcp__codopus__ask', agentId: 'a1', text: 'Paste the proxy line for the download service.', key: 'YT_PROXY_URL', from: 'Go to https://dashboard.iproyal.com, sign up, buy the smallest residential pack and copy the proxy line.' }
  for (const id of ['w6', 'w7']) expect(String((await $.tool.call({ ...proxy, tool_use_id: id } as never)).result)).toMatch(/^Not shown: .*on your own screen, which is running: `\S*bin\/screen fix-the-nose browser URL`/)
  await pressed(pane, 'screen-view-a1')
  expect(await until(async () => ran.find(one => one.includes(' view ')))).toBe('fix-the-nose view --title Fix the nose')
  // A question about its screen that hands the person steps the task does there itself is turned back, once for each kind: a
  // list of presses around the one thing that is theirs (7 Dec, the person: "I literally told it to do a specific set of things,
  // and it's telling me to do those things"), and a step that names nothing only they can give
  const listed = { tool: 'mcp__codopus__ask', agentId: 'a1', screen: true, text: "Do every step on Stripe's page yourself before Hand back.", details: '- Pay without Link, Full name: Clipify Labs.\n- Search Slash, pick Slash, sign in to Slash.\n- Save, then press Hand back.' }
  const back = String((await $.tool.call({ ...listed, tool_use_id: 'h1' } as never)).result)
  expect(back).toMatch(/^Not shown: this question hands the person a list of steps on your screen.*Your `click X Y` there is a real mouse's press/)
  expect(String((await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'h2', agentId: 'a1', screen: true, text: "Pick Slash in Stripe's bank list on my screen." } as never)).result)).toMatch(/^Not shown: this question asks the person for a step on your screen that is not theirs alone/)
  expect(await pane.find({ type: 'Text', text: /Pay without Link|Pick Slash/ })).toBeUndefined()
  // Asked again with its screen there: the question has View screen and no buttons of its own (7 Dec: "instead of asking me, "Am
  // I signed in?", it should show the "View Screen" button"), and a press opens the window with the person's hands on it
  const asked = await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k2', agentId: 'a1', text: 'Sign in to Google on my screen.', choices: ['I signed in'], screen: true } as never)
  expect(asked.result).toContain('It has a View screen button and no others')
  expect(asked.result).toContain('Its buttons were left out')
  expect(asked.result).toContain('fix-the-nose back`')
  // and it comes with a picture of that screen as it stands now, taken as it asks, shown with it (8 Dec, the person: "it would be
  // useful also to receive a screenshot of the thing that it's trying to do")
  expect(ran.find(one => one.startsWith('fix-the-nose shot '))).toMatch(/^fix-the-nose shot \S*\/questions\/screen-a1-\d+\.png$/)
  expect(await until(async () => (await pane.findAll({ type: 'Button' })).find(one => /^⤢ .*screen-a1-\d+\.png/.test(String(one.props.label ?? ''))))).toBeDefined()
  const onAsk = await until(async () => (await views()).find(one => !/^screen-view-a1-/.test(one.key ?? '')))
  expect((await pane.findAll({ type: 'Button' })).some(one => one.props.label === 'I signed in')).toBe(false)
  await pane.press({ key: onAsk?.key ?? 'no View screen on the question' })
  expect(await until(async () => ran.find(one => one.includes('--control')))).toBe('fix-the-nose view --control --title Sign in to Google on my screen.')
  // Their window closed without Hand back is no answer (8 Dec, the person: "when I closed it, it assumed that I'm giving the
  // control back to it ... Until it got what it needed, I still didn't give it back"): the question stays with View screen and
  // says so, and the task is told to look and to carry on only if the step is done
  expect(await until(async () => ran.find(one => one.endsWith(' wait')))).toBe('fix-the-nose wait')
  expect(await until(async () => appended.find(line => line.startsWith('a1: ') && line.includes('closed their window onto your screen without pressing Hand back')))).toMatch(/your question stays open on your card.*`\S*bin\/screen fix-the-nose look`.*If it is not, leave the page as it is and end your step/)
  expect(await until(async () => pane.find({ type: 'Text', text: 'You closed the screen without Hand back, so this is still open. View screen opens it again.' }))).toBeDefined()
  expect(appended.some(line => line.includes('pressed "Hand back"'))).toBe(false)
  const again = await until(async () => (await views()).find(one => !/^screen-view-a1-/.test(one.key ?? '')))
  await pane.press({ key: again?.key ?? 'no View screen on the question left open' })
  // Handing the screen back is the answer: the task hears it at once, and the question goes
  expect(await until(async () => (ran.filter(one => one.endsWith(' wait')).length === 2 ? true : undefined))).toBe(true)
  expect(await until(async () => appended.find(line => line.startsWith('a1: ') && line.includes('pressed "Hand back"')))).toContain('in answer to your question: Sign in to Google on my screen.')
  expect(await until(async () => ((await views()).some(one => !/^screen-view-a1-/.test(one.key ?? ''))) ? undefined : true)).toBe(true)
  // A fingerprint needs no press first: the window opens with their hands on it as the question comes (8 Dec, the person: "if a
  // fingerprint is needed the screen should just go on top of the window immediately instead of waiting for me to click"), asked
  // with `screen` or not, and it says where the prompt is and what takes it (10 Dec: "I don't see the sensor here")
  const opened = () => ran.filter(one => one.includes('--control')).length
  const had = opened()
  isHeld = true
  expect(String((await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k3', agentId: 'a1', text: 'Touch the sensor on my screen: Touch ID for the passkey.' } as never)).result)).toContain('opened in front of')
  expect(await until(async () => (opened() === had + 1 ? true : undefined))).toBe(true)
  expect(await until(async () => pane.find({ type: 'Text', text: "The Touch ID prompt is in the window that opens. Put your finger on your Mac's Touch ID sensor, then press Hand back." }))).toBeDefined()
  expect(await until(async () => (ran.filter(one => one.endsWith(' wait')).length === 3 ? true : undefined))).toBe(true)
  letGo()
  expect(await until(async () => appended.find(line => line.startsWith('a1: ') && line.includes('Touch ID for the passkey')))).toContain('pressed "Hand back"')
  // Delivered with the screen still serving: it is stopped, once
  expect(ran.filter(one => one.endsWith(' stop'))).toEqual([])
  await $.tool.call({ tool: 'SubagentHandback', tool_use_id: 'h1', agentId: 'a1', message: 'Fixed the nose.' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer', agentId: 'a1' } as never)
  expect(await until(async () => ran.find(one => one.endsWith(' stop')))).toBe('fix-the-nose stop')
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't2', reason: 'answer' } as never)
  expect(ran.filter(one => one.endsWith(' stop'))).toEqual(['fix-the-nose stop'])
})

test("a press on a screen's name opens the person's window onto it and a second press closes it, and it opens again once the window is closed by any means; each screen's own name keeps its own state", async ($, on) => {
  const ran: string[] = []
  const open: Record<string, () => void> = {}
  const { appended, clock } = world(on, {
    slow: what => {
      const m = /^run \S*bin\/screen (\S+) (\S+)/.exec(what)
      if (!m?.[1]) return undefined
      const who = m[1]
      ran.push(`${who} ${m[2]}`)
      // (`closing` is held until the window is closed: by `hide`, or by the test as the person's own close button)
      if (m[2] === 'closing') return new Promise<void>(go => void (open[who] = go))
      if (m[2] === 'hide') open[who]?.()
      // (the ear's screen is still starting at the first press on its View screen: the runner says it is not there, exit 4)
      if (m[2] === 'view' && who === 'fix-the-ear' && ran.filter(one => one === 'fix-the-ear view').length === 1) return 4
      return undefined
    },
  })
  void appended
  await $.session.start(start)
  await $.agent.spawn({ ...spawn, prompt: 'Fix the nose in /repo' } as never)
  await $.agent.spawn({ ...spawn, agentId: 'a2', prompt: 'Fix the ear in /repo' } as never)
  const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  for (const [id, name] of [['a1', 'fix-the-nose'], ['a2', 'fix-the-ear']]) await $.tool.call({ tool: 'Bash', tool_use_id: `s-${id}`, agentId: id, command: `'/mods/codopus/bin/screen' ${name} start`, description: 'Serve its own screen', run_in_background: true } as never)
  const label = async (id: string) => (await until(async () => (await pane.findAll({ type: 'Button' })).find(one => new RegExp(`^screen-view-${id}-`).test(one.key ?? ''))))?.props.label
  // (its row's name is what opens it: 10 Dec, the person: "I should just be able to click on its own screen and see the screen")
  expect(await label('a1')).toBe('Its own screen')
  expect(await label('a2')).toBe('Its own screen')
  const runs = (what: string) => ran.filter(one => one === what).length
  await pressed(pane, 'screen-view-a1')
  expect(await until(async () => (runs('fix-the-nose closing') === 1 ? true : undefined))).toBe(true)
  // A second press on it closes the window, and the next opens it again
  await pressed(pane, 'screen-view-a1')
  expect(await until(async () => ran.find(one => one === 'fix-the-nose hide'))).toBe('fix-the-nose hide')
  expect(runs('fix-the-ear hide') + runs('fix-the-ear view')).toBe(0)
  await clock.advance(600)
  // A window closed by the person's own close button, with the other screen's still open
  await pressed(pane, 'screen-view-a1')
  expect(await until(async () => (runs('fix-the-nose view') === 2 ? true : undefined))).toBe(true)
  await pressed(pane, 'screen-view-a2')
  expect(await until(async () => (await clock.advance(600), runs('fix-the-nose closing') === 2 && runs('fix-the-ear closing') === 1 ? true : undefined))).toBe(true)
  // (a press as the screen was still starting opened the window once it was there, with no second press: 10 Dec, the person:
  // "when I'm clicking "View Screen," it's not doing anything")
  expect(runs('fix-the-ear view')).toBe(2)
  open['fix-the-ear']?.()
  // (closed by any means: the next press on its name opens it again, and the other's still closes its own)
  await pressed(pane, 'screen-view-a2')
  expect(await until(async () => (runs('fix-the-ear view') === 3 ? true : undefined))).toBe(true)
  expect(runs('fix-the-ear hide')).toBe(0)
  // Each task's screen is its own (10 Dec: "make sure that the screens are individual to the agent"): a task's command on the
  // screen another task serves is turned back, naming whose it is; on its own it runs
  const denied = async (agentId: string, name: string) => ((await $.tool.call({ tool: 'Bash', tool_use_id: `x-${agentId}-${name}`, agentId, command: `/mods/codopus/bin/screen ${name} click e12`, description: 'Press Continue' } as never)) as { deny?: string }).deny ?? ''
  expect(await denied('a2', 'fix-the-nose')).toMatch(/^Not run: `fix-the-nose` is the screen of the task "Fix the nose".*each task's screen is its own/)
  expect(await denied('a2', 'fix-the-ear')).toBe('')
  expect(await denied('a1', 'fix-the-nose')).toBe('')
  // A screen a helper of a task serves is a row under that helper in its task's tree, with View screen, which opens it (10 Dec, a
  // friend's Mac: a helper started the screen to paint a dinosaur, and its task's card had none, so they never saw it; then: "agents
  // and subagents can be having screens, and it should just be displaying them"), and it is no other task's
  await $.agent.spawn({ ...spawn, agentId: 'a3', description: 'Draw a dinosaur', prompt: 'Draw a dinosaur in Paint in the browser' } as never)
  await $.tool.call({ tool: 'Agent', tool_use_id: 'kid', agentId: 'a3', prompt: 'paint it', description: 'Paint the dinosaur' } as never)
  await $.agent.spawn({ ...spawn, agentId: 'a4', description: 'Paint the dinosaur', prompt: 'paint it', tool_use_id: 'kid' } as never)
  await $.tool.call({ tool: 'Bash', tool_use_id: 's-a4', agentId: 'a4', command: "'/mods/codopus/bin/screen' paint-the-dinosaur start", description: 'Serve its own screen', run_in_background: true } as never)
  expect(await label('a4')).toBe('Its own screen')
  expect((await pane.findAll({ type: 'Button' })).some(one => /^screen-view-a3-/.test(one.key ?? ''))).toBe(false)
  await pressed(pane, 'screen-view-a4')
  expect(await until(async () => ran.find(one => one === 'paint-the-dinosaur view'))).toBe('paint-the-dinosaur view')
  expect(await denied('a2', 'paint-the-dinosaur')).toMatch(/^Not run: `paint-the-dinosaur` is the screen of the task "Paint the dinosaur"/)
  // Stop on a screen's row ends that screen alone, and the task that served it is told the person stopped it; there is no stop for
  // every screen at once (10 Dec: "I would remove the button to stop all screens ... just have control screen by screen")
  expect((await pane.findAll({ type: 'Button' })).some(one => one.props.label === 'Stop all screens')).toBe(false)
  await pressed(pane, 'screen-stop-a2')
  expect(await until(async () => ran.find(one => one === 'fix-the-ear stop'))).toBe('fix-the-ear stop')
  expect(await until(async () => appended.find(line => line.startsWith('a2: ') && line.includes('stopped your own screen from the panel')))).toContain('Do not start it again')
  expect(await until(async () => ((await pane.findAll({ type: 'Button' })).some(one => /^screen-view-a2-/.test(one.key ?? '')) ? undefined : true))).toBe(true)
  expect(await label('a1')).toBe('Its own screen')
  expect(ran.filter(one => / stop$/.test(one))).toEqual(['fix-the-ear stop'])
  // (the person closes the windows still open, so what the mod does as each closes runs within this test, not after its end)
  for (const go of Object.values(open)) go()
  await clock.advance(600)
  await pane.unmount()
})

test("a task's own screen is a row of its own in its tree for as long as it runs, never a server, with View screen and Stop, saying In use now only while the task works there, and named Its own screen, never hidden", SLOW, async ($, on) => {
  // (8 Dec, the person: "sometimes it's using the screen, but it's doing nothing on that screen, so I'm confused"; 9 Dec: "If it's
  // using the screen, I should be able to click View Screen", "there should be a button for me to be able to see it if I want to",
  // and of a row that read "Server · Start a separate hidden screen for Codopus": "Can we not have such a concept as a hidden screen?")
  let now = 1_700_000_000_000
  let said = 'Its own screen is ready, 1280 x 800: View screen on its card shows it\n'
  const { clock } = world(on, { jobs: { output: () => said, wroteAt: () => now - 2_000 } })
  const advance = async (ms: number) => ((now += ms), await clock.advance(ms))
  await $.session.start(start)
  await $.agent.spawn({ ...spawn, prompt: 'Fix the nose in /repo' } as never)
  await $.tool.call({ tool: 'Bash', tool_use_id: 's1', agentId: 'a1', command: "'/mods/codopus/bin/screen' fix-the-nose start", description: 'Start a separate hidden screen for Codopus', run_in_background: true } as never)
  const shows = async (isUsed: boolean) =>
    until(async () => {
      await advance(20_000)
      const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
      const line = Boolean(await pane.find({ type: 'Text', text: isUsed ? 'In use now' : 'Not in use now' }))
      const other = Boolean(await pane.find({ type: 'Text', text: isUsed ? 'Not in use now' : 'In use now' }))
      const buttons = (await pane.findAll({ type: 'Button' })).map(one => String(one.props.label))
      const view = buttons.includes('Its own screen')
      // (its command's row is the screen's own, under its own name, with its Stop, and is no server)
      const row = buttons.includes('Its own screen') && buttons.includes('Stop') && !buttons.some(one => /^Server/.test(one)) && !(await pane.find({ type: 'Text', text: /^Serving/ }))
      const hidden = Boolean(await pane.find({ type: 'Text', text: /hidden/i })) || buttons.some(one => /hidden/i.test(one))
      await pane.unmount()
      return row && line && !other && view && !hidden ? true : undefined
    })
  // A screen that waits for one of the Mac's few places says so and has no View screen, which would open nothing (10 Dec:
  // "when I'm clicking "View Screen," it's not doing anything"); once it is ready the button is there
  const ready = said
  said = "Waiting for a screen: 3 task screens are open, the most this Mac takes at once. This one opens as soon as another task's closes\n"
  expect(
    await until(async () => {
      await advance(20_000)
      const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
      const line = Boolean(await pane.find({ type: 'Text', text: 'Waiting for a free screen' }))
      const buttons = (await pane.findAll({ type: 'Button' })).map(one => String(one.props.label))
      await pane.unmount()
      return line && !buttons.includes('Its own screen') && buttons.includes('Stop') ? true : undefined
    }),
  ).toBe(true)
  said += ready
  expect(await shows(false)).toBe(true)
  for (const [line, want] of [['Went to a page in its browser', true], ['Nothing is using the screen', false], ['The task is at work on the screen', true], ["Its browser rests while nothing uses the screen: View screen or the task's next step brings it back", false], ['Clicked Save in Google Chrome', true], ["Closed its browser, unused for 10 minutes with nothing on it changing: it opens again with its pages at the task's next step", false]] as const) {
    said += `${line}\n`
    expect(`${line}: ${await shows(want)}`).toBe(`${line}: true`)
  }
})

test('a question that asks the person for a value the task can get itself, a key\'s box too, is turned back once with where to get it: the 8 Dec box that asked them to paste FaceIQ\'s Slash account number from app.slash.com; what is theirs alone is shown at once', async ($, on) => {
  // (the tests' other questions are a line each: here they are checked as a task's are)
  const { files, settle } = world(on, { env: { CODOPUS_ASKS: '' } })
  await $.session.start(start)
  await $.agent.spawn({ ...spawn, description: 'Connect Slash', prompt: 'Connect the Slash account to FaceIQ on Clipify' } as never)
  const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  await $.tool.call({ tool: 'Bash', tool_use_id: 's1', agentId: 'a1', command: "'/mods/codopus/bin/screen' connect-slash start", description: 'Serve its own screen', run_in_background: true } as never)
  // (its screen is a row of its own under it, named Its own screen, since 10 Dec)
  expect(await until(async () => ((await pane.findAll({ type: 'Button' })).some(one => one.props.label === 'Its own screen') || undefined))).toBe(true)
  const ask = async (id: string, more: Record<string, unknown>) => String((await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: id, agentId: 'a1', ...more } as never)).result)
  const ABOUT = "Slash's API gave me the account (Business Platinum, routing 121145307, account ending 5694), but it only shows the last four digits. Stripe's manual form needs the whole number. It goes straight into the keychain."
  const slash = { text: "Paste FaceIQ's Slash account number (the account ending 5694) so I can type it into Stripe's manual bank form.", details: ABOUT, key: 'SLASH_ACCOUNT_NUMBER', from: 'https://app.slash.com: open the Business Platinum account (ending 5694), then Account details, and copy the account number.' }
  const back = await ask('k1', slash)
  expect(back).toMatch(/^Not shown: this question asks the person for a value you can get yourself, and what you can get or do yourself you never ask for\. It is on https:\/\/app\.slash\.com: open that page on your own screen, which is running \(`\S*bin\/screen connect-slash browser URL`\)/)
  expect(back).toContain("bin/secret KEY --keep`")
  expect(await pane.find({ type: 'Text', text: /Slash account number/ })).toBeUndefined()
  // Asked again, having looked, it reaches the person; so does each that is theirs alone, at once, and a plain question for a value
  // is turned back once too
  expect(await ask('k2', slash)).toContain('Shown on your card as the box for SLASH_ACCOUNT_NUMBER')
  for (const [id, more] of [['p1', { text: 'Paste your Slash password.', details: ABOUT, key: 'SLASH_PASSWORD', from: 'Your password manager, or your memory.' }], ['p2', { text: 'Send me the code Slash just texted to your phone.', details: ABOUT }], ['p3', { text: 'Move creators to the new payout account from 1 January?', details: ABOUT }]] as const) expect(await ask(id, more)).not.toContain('Not shown')
  expect(await ask('v1', { text: "What's the Stripe account id for Clipify Labs?", details: ABOUT })).toMatch(/^Not shown: this question asks the person for a value you can get yourself.*Look for it: on a site the person is signed in to, read on your own screen/)
  expect(await ask('v2', { text: "What's the Stripe account id for Clipify Labs?", details: ABOUT })).not.toContain('Not shown')
  // A question that hands the person steps in an app or a terminal, or a command to run, is the task's to do on its own screen
  // (10 Dec: a task asked the person to start Codex and Claude in Terminal, then to type /mcp, turn on computer-use and type go
  // there): turned back once for each question and each command, and asked again as it was, having tried, it is shown; a step
  // that is theirs alone, and a choice of theirs, is shown at once
  const car = { text: 'In the Claude window in Terminal, can you type /mcp, turn on computer-use, then type "go" so it makes the car?', choices: ['Claude is making the car'], details: 'Claude on its own stopped straight away: its computer use is off until you switch it on, and only you can do that in its own window.\n\nIn the Terminal window where Claude said it had no computer-use tools:\n- type /mcp and press Enter\n- pick computer-use (it shows as disabled) and choose Enable\n- press Escape to close the list, type go and press Enter\n\nIf the Mac asks to let Terminal record the screen, allow it.\n\n- Claude is making the car: I time it from its log and put its car beside the other two.' }
  const own = await ask('t1', car)
  expect(own).toMatch(/^Not shown: this question hands the person steps in an app or a terminal, and you do every step there yourself, on your own screen, which is running \(`\S*bin\/screen connect-slash app Terminal FOLDER`, your own folder/)
  expect(own).toContain('A command Claude Code stopped is never typed there instead')
  expect(await pane.find({ type: 'Text', text: /type \/mcp/ })).toBeUndefined()
  expect(await ask('t2', car)).not.toContain('Not shown')
  const codex = { text: 'Can you start Codex on the car in Terminal?', command: 'codex "$(cat prompt.txt)"', cwd: '/tmp/car', choices: ['Codex has started'], details: `${ABOUT}\n\n- Codex has started: I follow its log until it saves the car, then put its car beside the other two with the times.` }
  expect(await ask('t3', codex)).toMatch(/^Not shown: the person never runs a command for you\. Run it yourself: in your own shell, or, where it needs a window of its own, typed into Terminal on your own screen, which is running/)
  expect(await ask('t4', { ...codex, command: 'claude "$(cat prompt.txt)"' })).toMatch(/^Not shown: the person never runs a command for you/)
  expect(await ask('t5', codex)).not.toContain('Not shown')
  for (const [id, text] of [['t6', "Can you press Allow on the Mac's prompt that lets Terminal record the screen?"], ['t7', 'Which of the two cars goes on the page, the one from Codex or the one from the task screen?']] as const) expect(await ask(id, { text, details: ABOUT })).not.toContain('Not shown')
  // What the person's details already hold is never asked for: a detail a form asks for and an account's sign-in are turned back
  // with what is recorded, the password by the name it is saved under and how to type it unread; once each, so what is left
  // (a code from their phone) and a question that was for something else still reach them
  files.set(`${MEMORY}/details.json`, JSON.stringify({ details: [{ label: 'Company name', value: 'Acme Films Ltd' }, { label: 'Email', value: 'sam@example.com' }], accounts: [{ site: 'stripe.com', user: 'sam@example.com', password: 'STRIPE_PASSWORD', for: 'payments' }, { site: 'slash.com', user: 'sam@example.com' }], keys: {}, chrome: [{ site: 'github.com', user: 'sam-hub' }] }))
  const held = await ask('d1', { text: "What's your company name for Stripe's onboarding form?", details: ABOUT })
  expect(held).toMatch(/^Not shown: the person's details already hold this\.\n- Company name: Acme Films Ltd\nFill it in yourself/)
  expect(held).toMatch(/`\S*bin\/details` prints all that is recorded/)
  expect(held).not.toContain('sam@example.com')
  expect(await ask('d2', { text: "What's your company name for Stripe's onboarding form?", details: ABOUT })).not.toContain('Not shown')
  expect(await ask('d3', { text: 'Which email is the Slash account under?', details: ABOUT })).toMatch(/\n- slash\.com: signs in as sam@example\.com\n- Email: sam@example\.com\nFill it in yourself/)
  const hands = await ask('d4', { text: 'Sign in to Slash and to Stripe on my screen.', screen: true })
  expect(hands).toMatch(/^Not shown[^\n]*\n- stripe\.com \(payments\): signs in as sam@example\.com; its password is saved as STRIPE_PASSWORD[^\n]*`\S*bin\/screen NAME type --key STRIPE_PASSWORD` and never read\nFill it in yourself/)
  // what is left is a sign-in a password does, which is asked with its boxes above the chat, never as a step on the task's screen
  expect(await ask('d5', { text: 'Sign in to Slash and to Stripe on my screen.', screen: true })).toMatch(/^Not shown: a sign-in is asked for with `login`, never as a step on your screen/)
  // every time and in any words, the 8 Dec question that got through by naming Hand back too: no password is typed on a screen
  for (const [id, text] of [['d8', 'Sign in to Slash and to Stripe on my screen.'], ['d9', "Sign in to Slash on my screen, then Hand back. I'll send the $10 to Clipify myself."], ['d10', 'Please log in to Slash on my screen and hand back, then I pay.']] as const) expect(await ask(id, { text, screen: true })).toMatch(/^Not shown: a sign-in is asked for with `login`, never as a step on your screen, however it is worded/)
  // (what no box can give is still asked for there)
  expect(await ask('d11', { text: "Solve the captcha on Slash's sign-in page on my screen.", screen: true })).not.toContain('a sign-in is asked for with `login`')
  // A sign-in their Chrome has saved is not asked for either: the task's browser fills it in. Asked again, as when the site
  // refused it, it gets its boxes, with the name Chrome has it under filled in
  expect(await ask('c1', { text: 'Sign in to GitHub?', details: ABOUT, login: 'github.com' })).toMatch(/^Not shown: the person is not asked to type a sign-in their Chrome has saved\. github\.com signs in as sam-hub with the password the person's Chrome has saved, which the browser on your own screen has too.*take Chrome's suggestion \(`key down`, `key enter`\).*then press the page's own button/)
  expect(await ask('c2', { text: 'Sign in to GitHub?', details: ABOUT, login: 'github.com' })).toMatch(/^Shown above the chat and on your card as boxes for github\.com: Email \(filled in: sam-hub\), Password/)
  // and in any words: one that names a password, a link and the signing in still gets its boxes, never the advice to ask for a
  // key or to do a website's steps alone (8 Dec: every way of asking for the Slash sign-in was turned back, and none was shown)
  expect(await ask('c3', { text: 'Your Chrome has no Example password saved, so Example is signed out in my browser. Give me the Example sign-in once.', details: `${ABOUT} Its page is https://app.example.com/login, where I sign in and then open the settings.`, login: 'example.com' })).toMatch(/^Shown above the chat and on your card as boxes for example\.com: Email/)
  // (nor is a fingerprint for a password the Mac fills in a key to paste)
  expect((await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'c4', agentId: 'a1', text: 'Touch ID: put your fingerprint so the Mac fills in the Example password on my screen.', details: ABOUT, screen: true } as never)).deny).toBeUndefined()
  // a question that only names what is recorded asks for none of it
  for (const [id, text] of [['d6', 'Send the email about the new payouts to every creator on 1 January?'], ['d7', 'Email Stripe support about the company name on the invoices?']] as const) expect(await ask(id, { text, details: ABOUT })).not.toContain('Not shown')
  // A question for their hands on the screen waits until the screen stands where they are needed, read from the page there (8 Dec:
  // a task asked them to top up fal.ai from fal's sign-in page, as it "did not know which sign-in method" the account used, and
  // later signed in itself with Continue with Google): every time while it is a sign-in page, with each way to sign in it has;
  // while it is not the page the question names; and while a payment's card field is not there, naming the press that is left
  const page = (url: string, more: Record<string, unknown> = {}) => files.set('screen:page', JSON.stringify({ url, title: '', heading: '', password: false, user: false, code: false, typing: false, pay: false, names: [], ...more }))
  const fal = { text: 'Top up the fal.ai balance (about 25 dollars) on the page I opened, so the 1 cent painting model works again', details: 'fal.ai answers "User is locked. Reason: Exhausted balance. Top up your balance at fal.ai/dashboard/billing." Sign in the way you normally do, add credit, then press Hand back.', screen: true }
  page('https://fal.ai/login?returnTo=%2Fdashboard%2Fusage-billing%2Fbilling', { title: 'Login to fal', heading: 'Welcome to fal', names: ['Docs', 'Continue with GitHub', 'Continue with Google', 'Continue with Microsoft', 'Use SSO'] })
  for (const id of ['f1', 'f2']) {
    const signIn = await ask(id, fal)
    expect(signIn).toMatch(/^Not shown: your screen is on a sign-in page \(https:\/\/fal\.ai\/login, "Login to fal"\).*the exact page and field where their hands are needed\. Sign in to fal\.ai yourself first/)
    expect(signIn).toContain('- Their Chrome has no password saved for fal.ai.\n- The page offers "Continue with GitHub", "Continue with Google", "Continue with Microsoft": press them yourself')
    expect(signIn).toMatch(/`\S*bin\/screen connect-slash accounts`.*\n- The Mac's own Passwords.*\nOnce in, record how.*`\S*bin\/details account fal\.ai --user EMAIL --signin HOW`/)
  }
  expect(await pane.find({ type: 'Text', text: /Top up the fal\.ai balance/ })).toBeUndefined()
  page('https://accounts.google.com/v3/signin/accountchooser?client_id=1', { title: 'Sign in – Google accounts', heading: 'Choose an account', names: ['fal.ai'] })
  expect(await ask('f3', fal)).toMatch(/^Not shown: your screen is on a sign-in page \(https:\/\/accounts\.google\.com\/v3\/signin\/accountchooser,.*Sign in to fal\.ai yourself first/)
  page('https://github.com/settings/profile', { title: 'Your profile', names: ['Save'] })
  expect(await ask('f4', fal)).toMatch(/^Not shown: your screen shows https:\/\/github\.com\/settings\/profile, "Your profile", not fal\.ai\/dashboard\/billing, the page your question is about\. Open it there yourself/)
  page('https://fal.ai/dashboard/usage-billing/billing', { title: 'Billing | fal', names: ['Credits', 'Billing', 'Add credits'] })
  expect(await ask('f5', fal)).toMatch(/^Not shown: your screen is on https:\/\/fal\.ai\/dashboard\/usage-billing\/billing, "Billing \| fal", which shows no card or payment field.*The page's own "Add credits" opens it: press it yourself/)
  page('https://fal.ai/dashboard/usage-billing/credits#buy-credits', { title: 'Billing | fal', names: ['Add credits', 'Quick buy $25.00 credits'] })
  expect(await ask('f6', fal)).toMatch(/^Not shown: .*where the last press looks to be "Quick buy \$25\.00 credits"\. Check the amount, then make that press yourself: Codopus asks the person on a confirmation card/)
  // nor is that press handed to them as a command to run (9 Dec: its Run it and It is bought bought nothing)
  // and a press that sends is the task's to make, never their hands' (9 Dec: "Press Send message on my screen", View screen alone)
  page('https://support.stripe.com/contact/email', { title: 'Stripe: Help & Support', names: ['Search for', 'Send message'] })
  expect(await ask('f6c', { text: 'Press Send message on my screen to send the Global Payouts request to Stripe support', details: fal.details, screen: true })).toMatch(/^Not shown: your question asks the person to press "Send message" on your screen \(https:\/\/support\.stripe\.com\/contact\/email, "Stripe: Help & Support"\)\. Make that press yourself/)
  page('https://fal.ai/dashboard/usage-billing/credits#buy-credits', { title: 'Billing | fal', names: ['Add credits', 'Quick buy $25.00 credits'] })
  expect(await ask('f6b', { text: 'Run this once more: the buy press did not land.', details: fal.details, command: "/plug/codopus/bin/screen connect-slash click 'button Quick buy $25.00 credits'" })).toMatch(/^Not shown: a press on your own screen is yours to make/)
  // (what only their hands give passes on a sign-in page; a card's field on the page, or the typing cursor in theirs, passes)
  page('https://fal.ai/login', { title: 'Login to fal', password: true })
  expect(await ask('f7', { text: 'Touch ID: put your fingerprint so the Mac fills in the fal.ai password on my screen.', screen: true })).not.toContain('Not shown')
  page('https://fal.ai/dashboard/usage-billing/billing', { title: 'Billing | fal', pay: true, names: ['Add credits', 'Save card'] })
  expect(await ask('f8', fal)).not.toContain('Not shown')
  files.delete('screen:page')
  await pane.unmount()
  await settle()
})

test("a note that says an app shows on my own screen while no window of it shows there is turned back, saying where its window is; one that is true, or says it is under way, is noted (9 Dec: a card said the song was open in Logic Pro on its own screen, while View screen showed an empty desktop)", async ($, on) => {
  const { files, settle } = world(on)
  await $.session.start(start)
  await $.agent.spawn({ ...spawn, description: 'Make a song', prompt: 'Make a song in Logic Pro' } as never)
  const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  await $.tool.call({ tool: 'Bash', tool_use_id: 's1', agentId: 'a1', command: "'/mods/codopus/bin/screen' make-a-song start", description: 'Serve its own screen', run_in_background: true } as never)
  // (its screen is a row of its own under it, named Its own screen, since 10 Dec)
  expect(await until(async () => ((await pane.findAll({ type: 'Button' })).some(one => one.props.label === 'Its own screen') || undefined))).toBe(true)
  const note = async (id: string, text: string) => String((await $.tool.call({ tool: 'mcp__codopus__note', tool_use_id: id, agentId: 'a1', text } as never)).result)
  files.set('screen:windows', JSON.stringify({ ok: true, apps: [{ app: 'Logic Pro', shows: false }], away: [{ app: 'Logic Pro', name: 'Untitled - Tracks' }], here: [] }))
  const said = 'The song is open in Logic Pro on my own screen; checking its tracks before saving.'
  expect(await note('n1', said)).toMatch(/^Not noted: your screen shows no window of Logic Pro now, and .+ sees that from View screen\. Logic Pro's window "Untitled - Tracks" is elsewhere, and the screen brings it there as soon as the app answers\. Note only what shows there: `\S*bin\/screen make-a-song windows` says what does\.$/)
  expect(await pane.find({ type: 'Text', text: /The song is open in Logic Pro/ })).toBeUndefined()
  expect(await note('n2', 'Bringing the song in Logic Pro onto my own screen.')).toBe('Noted.')
  files.set('screen:windows', JSON.stringify({ ok: true, apps: [{ app: 'Logic Pro', shows: true }], away: [], here: [{ app: 'Logic Pro', name: 'Untitled - Tracks' }] }))
  expect(await note('n3', said)).toBe('Noted.')
  await until(async () => pane.find({ type: 'Text', text: /The song is open in Logic Pro/ }))
  files.delete('screen:windows')
  await pane.unmount()
  await settle()
})

test("details a task does not type are a form above the chat: asked with `form`, its boxes stand under the form's name, each typed value goes into the store apart from the keys a command may use, Codopus fills each into its field on the task's screen and the task is told only which are filled; asked again, what is saved needs no typing; and a question that hands the typing to the person on the task's screen is turned back (10 Dec: a task kept asking the person to type a routing and an account number into Stripe on View screen)", async ($, on) => {
  const sets: string[][] = []
  const { files, appended, logged, clock } = world(runsFirst(on, argv => {
    if (!/\/bin\/screen$/.test(String(argv[0])) || argv[2] !== 'set') return undefined
    sets.push(argv.slice(1))
    const isGone = argv[3] === 'e43' && sets.length < 3
    return ran('', isGone ? 1 : 0, isGone ? 'screen: no part e43 is on the screen' : '')
  }), { env: { CODOPUS_ASKS: '' } })
  await $.session.start(start)
  await $.agent.spawn({ ...spawn, description: 'Connect the bank', prompt: 'Connect the Clipify bank account to Stripe' } as never)
  const list = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  const bar = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  await $.tool.call({ tool: 'Bash', tool_use_id: 's1', agentId: 'a1', command: "'/mods/codopus/bin/screen' connect-bank start", description: 'Serve its own screen', run_in_background: true } as never)
  // (its screen is a row of its own under it, named Its own screen, since 10 Dec)
  expect(await until(async () => ((await list.findAll({ type: 'Button' })).some(one => one.props.label === 'Its own screen') || undefined))).toBe(true)
  const ask = async (id: string, more: Record<string, unknown>) => String((await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: id, agentId: 'a1', ...more } as never)).result)
  const texts = async (site: typeof list) => (await site.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  const ABOUT = 'Stripe asks for the routing number and the account number of the new bank account.'
  // Their typing is never asked for on the task's screen
  expect(await ask('h1', { text: 'Type the routing number and the account number into the form on my screen, then Hand back', details: ABOUT, screen: true })).toMatch(/^Not shown: details the person types are never typed on your screen\. Ask again with `form`/)
  expect(await ask('h0', { text: 'Fill it in?', details: ABOUT, form: 'Clipify Labs bank account', fields: ['Routing number', 'Account number'], into: ['e41'] })).toMatch(/^Not shown: `form` says in a few plain words what the details are/)
  // Asked: the form is above the chat at once, under its own name, a box for each field
  const form = { text: 'Fill in the Clipify Labs bank account on Stripe?', details: ABOUT, form: 'Clipify Labs bank account', fields: ['Routing number', 'Account number'], into: ['e41', 'e43'] }
  expect(await ask('f1', form)).toMatch(/^Shown above the chat and on your card as a form for Clipify Labs bank account: Routing number, Account number\. It is typed there by the person, never on your screen\. Codopus saves each detail in the keychain, where you never read it, fills it straight into its field on your screen/)
  expect(await until(async () => list.find({ type: 'Text', text: 'Fill in the Clipify Labs bank account on Stripe?' }))).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'Form' })).toBeDefined()
  const boxesNow = async () => {
    const got = await bar.findAll({ type: 'Input' } as never)
    return got.length === 2 ? got : undefined
  }
  const inputs = await until(boxesNow)
  for (const line of ['↳ Clipify Labs bank account for “Connect the bank”', 'Routing number', 'Account number']) expect(await texts(bar)).toContain(line)
  expect((await bar.findAll({ type: 'Button' })).map(one => String(one.props.label))).toContain('Fill it in')
  await bar.input({ key: inputs?.[0]?.key ?? '', text: '121145307' })
  expect(await until(async () => bar.find({ type: 'Text', text: 'Account number is still needed.' }))).toBeDefined()
  expect(sets).toEqual([])
  await bar.input({ key: (await until(boxesNow))?.[1]?.key ?? '', text: '000123456789' })
  // Saved apart from the keys commands use, and filled by Codopus into the fields the task named; one it could not fill is the
  // task's to fill, unread
  const ROUTING = 'FORM_CLIPIFY_LABS_BANK_ACCOUNT_ROUTING_NUMBER'
  const ACCOUNT = 'FORM_CLIPIFY_LABS_BANK_ACCOUNT_ACCOUNT_NUMBER'
  expect(await until(async () => files.get(`keyring:claudopus-form/${ACCOUNT}`))).toBe('000123456789')
  expect([files.get(`keyring:claudopus-form/${ROUTING}`), [...files.keys()].filter(one => one.startsWith('keyring:claudopus-secret/'))]).toEqual(['121145307', []])
  const told = await until(async () => appended.find(line => line.startsWith('a1: ') && line.includes('typed Clipify Labs bank account in its form above the chat')))
  expect(sets).toEqual([['connect-bank', 'set', 'e41', '--key', ROUTING], ['connect-bank', 'set', 'e43', '--key', ACCOUNT]])
  expect(told).toMatch(/each detail is saved in the keychain, where you never read it\. Codopus filled into the page on your screen: Routing number into e41\. Not filled in yet \(Account number: no part e43 is on the screen\): fill these yourself, unread, Account number with `\S*bin\/screen connect-bank set PART --key FORM_CLIPIFY_LABS_BANK_ACCOUNT_ACCOUNT_NUMBER`/)
  expect((await until(async () => list.find({ type: 'Text', text: '✓ You filled in Clipify Labs bank account' })))?.props.dimColor).toBe(true)
  expect(await bar.findAll({ type: 'Input' } as never)).toEqual([])
  for (const value of ['121145307', '000123456789']) expect([...logged, ...appended, ...(await texts(list)), ...(await texts(bar))].some(line => line.includes(value))).toBe(false)
  // Asked again (the site refused one): each box says it is saved, and Fill it in with nothing typed fills what is saved
  await clock.advance(60_000)
  expect(await ask('f2', form)).toMatch(/^Shown above the chat and on your card as a form for Clipify Labs bank account: Routing number \(saved already\), Account number \(saved already\)\./)
  expect(await until(async () => ((await texts(bar)).includes('Routing number · saved, or type another') ? true : undefined))).toBe(true)
  await bar.press({ key: String((await bar.findAll({ type: 'Button' })).find(one => one.props.label === 'Fill it in')?.key) })
  expect(await until(async () => (sets.length === 4 ? true : undefined))).toBe(true)
  expect(await until(async () => appended.filter(line => line.startsWith('a1: ') && line.includes('Codopus filled into the page on your screen: Routing number into e41, Account number into e43.')).length || undefined)).toBe(1)
  expect(files.get(`keyring:claudopus-form/${ROUTING}`)).toBe('121145307')
  await until(async () => ((await bar.findAll({ type: 'Input' } as never)).length === 0 ? true : undefined))
  await clock.advance(1000)
  await bar.unmount()
  await list.unmount()
})
