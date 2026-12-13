// Made by src/codopus/build.mjs from the parts in src/codopus/tests: change them there and build again, never this file. Its tests run in 2 pieces, tabs.test.tsx and tabs.<n>.test.tsx, with the engine's plugin test.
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
const PIECE_OF: { readonly [name: string]: number } = {"Stats draws whatever the history: the timeline of 240 pieces of work at once, each busy a minute in ten, in one drawing the app takes, and the rest of the tab as ever":0,"the Leaderboard tab shows the board and is where you join with a username nobody has; nothing is sent before, then your sums go every few minutes, public or private, until you leave":1,"Stats keeps what it summed in files the engine reads whole, however much a chat did, and opened again adds nothing up twice: a transcript is summed again only once it changes":1,"the list too big for the app at a wide pane is drawn with less in it, every card still there, and the log says by how much":1,"on a Windows PC Stats reads the chat's records with the jq winget installed, its program given in a file":1,"a Details tab too big for the app is drawn with less in it, its ended commands folded; one too big even so says so, with the way back":0,"the Progress tab opens from its button beside Results: one month's chart under the north star whose rows are the areas, a square for each result, an earlier month a press away, an area opened with its timeline and no next steps, and nothing says anything waits":1,"a chat that moved to a newer version than the one whose changes were seen says so in one quiet note in the header, with What's new, until closed":0,"a first install starts the record of changes seen at its own version, and shows no update screen":1,"a tab left open as the mod loads, after an update or a reload, is drawn again if the app does not ask for it, and the log names the chat":0,"a tab opened but not asked for its drawing is drawn again within seconds, and one asked for costs nothing more":1,"a tab opened from the panel comes forward with no tab closed, where the app shows the tab asked for":0,"About opens the changelog in a tab of its own, every version newest first, the one this chat runs marked":1,"About says what Codopus is, its version and the app's, and links the site, the code and its licence":0,"another Mac or Claude account links to a name already on the board with a code made there, and from then on sends its own work, which the board adds to that row; it leaves the stats and timeline settings to the account that joined, and Off unlinks only it":1,"Feedback opens its own tab: what you type goes with Gather evidence to a task that reads the memory folder, shown working, whose report waits there word for word, taken out of as anonymized; Submit sends exactly that with the setup, and Don't gather evidence sends your words alone":0,"Plans stand in the panel's own list under Planned, each with how far it has got; a plan and each task of it open in a tab of their own, every task of it has Start, a task goes from Planned through its card's stages to Done once the person marks it done, and no press puts a message in the chat":1,"Stats opens from the switch at the top of Progress, beside its own page and the leaderboard, and adds up this chat's work from its records: tokens, work, time saved, cost":0,"the bar keeps its buttons whole on a row of their own under the header, wrapping in a narrow pane":1,"the Codopus tab stays first whichever tabs are opened, closed and opened again after it":0,"the header names the version this chat loaded beside Codopus, and a newer one the Mac has installed, on the same line":1,"the leaderboard is sent the work in the records where Claude Code keeps them, CLAUDE_CONFIG_DIR when it is set, since the memory folder was made, and a chat whose records were not found is looked for again a day later":0}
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

// The Progress tab's Stats and leaderboard, About, and the bar of buttons

// On Windows jq is no part of Git for Windows: the one winget puts in the profile is found, and given its program in a file, which
// Windows' own quoting of a long argument full of quotes would not bring to jq.exe whole; the chat's records are in its project
// folder as Claude Code names it there
test('on a Windows PC Stats reads the chat\'s records with the jq winget installed, its program given in a file', async ($, on) => {
  const { files, windowsRuns } = world(on, { windows: true, env: { LOCALAPPDATA: 'C:\\Users\\sam\\AppData\\Local' } })
  const now = 1_700_000_000_000
  const chat = 'C:/Users/sam/.claude/projects/C--Users-sam-repo'
  files.set('jq:missing', '')
  files.set(`${chat}/engine-id.jsonl`, '{}')
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [[now - 1_800_000, now]], u: [], d: [], turns: [[now - 1_800_000, now - 1_780_000]] }))
  await $.session.start({ ...start, cwd: 'C:\\Users\\sam\\repo' })
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(pane, 'progress-open')
  const stats = await $.ui.mount({ ...LIST, requestId: 'progress', props: { ...LIST.props, title: 'Progress', bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(stats, 'progress-shows-Stats')
  const JQ = 'C:/Users/sam/AppData/Local/Microsoft/WinGet/Links/jq.exe'
  const PROGRAM = 'C:/Users/sam/.claude/codopus/stats/sum.jq'
  const run = await until(async () => windowsRuns.find(argv => argv[0] === JQ && argv.at(-1) === `${chat}/engine-id.jsonl`))
  expect(run?.slice(-3)).toEqual(['-f', PROGRAM, `${chat}/engine-id.jsonl`])
  expect(files.get(PROGRAM)).toContain('def ms:')
  await stats.unmount()
  await pane.unmount()
})

test('Stats opens from the switch at the top of Progress, beside its own page and the leaderboard, and adds up this chat\'s work from its records: tokens, work, time saved, cost', async ($, on) => {
  const { files, opened, tabs, held: holding } = world(on)
  const M = 60_000
  const now = 1_700_000_000_000
  const chat = `${HOME}/.claude/projects/-repo`
  const subs = `${chat}/engine-id/subagents`
  files.set(`${chat}/engine-id.jsonl`, '{}')
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [[now - 30 * M, now]], u: [], d: [], turns: [[now - 30 * M, now - 30 * M + 20_000]] }))
  // Two pieces of work that ran side by side for ten minutes
  for (const [id, from, to, output] of [['w1', now - 30 * M, now - 10 * M, 1_000_000], ['w2', now - 20 * M, now - 10 * M, 500_000]] as const) {
    files.set(`${subs}/agent-${id}.jsonl`, '{}')
    files.set(`${subs}/agent-${id}.meta.json`, JSON.stringify({ description: `Work ${id}`, spawnDepth: 1, finished: true }))
    files.set(`${subs}/agent-${id}.jsonl.sum`, JSON.stringify({ s: [[from, to]], u: [[`m-${id}`, 'claude-opus-5-5', from + M, 0, 0, 0, 0, 0, 0, output]], d: [[from + M, 'Do it', 'done', '']] }))
  }
  // and a helper the first started, at work beside both of them and on past them
  files.set(`${subs}/agent-h1.jsonl`, '{}')
  files.set(`${subs}/agent-h1.meta.json`, JSON.stringify({ description: 'Read the files', spawnDepth: 2, parentAgentId: 'w1', finished: true }))
  files.set(`${subs}/agent-h1.jsonl.sum`, JSON.stringify({ s: [[now - 15 * M, now - 5 * M]], u: [], d: [] }))
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  // Progress alone in the panel's header holds all three: no button of Stats' or the leaderboard's own
  expect((await pane.findAll({ type: 'Button' })).filter(one => /^(stats|board)-open/.test(String(one.key)))).toEqual([])
  await pressed(pane, 'progress-open')
  expect(opened).toContain('progress')
  expect(tabs).toContain('progress: Progress')
  const stats = await $.ui.mount({ ...LIST, requestId: 'progress', props: { ...LIST.props, title: 'Progress', bodyColumns: 80 }, surface: 'desktop' } as never)
  expect((await keyed(stats, 'progress-shows-Leaderboard'))?.props.label).toBe('Leaderboard')
  await pressed(stats, 'progress-shows-Stats')
  expect(await until(async () => stats.find({ type: 'Text', text: /^Stats$/ }))).toBeDefined()
  // At the top, what is counted: this chat, today, each chosen one filled and bold
  expect((await stats.find({ type: 'Text', text: /^This chat$/ }))?.props.bold).toBe(true)
  expect((await stats.find({ type: 'Text', text: 'Today' }))?.props.bold).toBe(true)
  expect((await keyed(stats, 'scope-All chats'))?.props.label).toBe('All chats')
  // Once read: 1.5M output tokens on Opus 5.5 at $20 a million, two pieces finished, two to-dos, 40 minutes of work (the tasks' 30
  // and the helper's 10 beside them) in 25
  expect(await until(async () => stats.find({ type: 'Text', text: 'Saved by running at once' }))).toBeDefined()
  expect(await stats.find({ type: 'Text', text: 'Opus 5.5' })).toBeDefined()
  expect(await stats.find({ type: 'Text', text: '1.5M' })).toBeDefined()
  expect(await stats.find({ type: 'Text', text: '$30.00' })).toBeDefined()
  const value = async (name: string) => {
    const rows = (await stats.findAll({ type: 'Text' })).map(one => one.text)
    return rows[rows.indexOf(name) + 1]
  }
  // The headline: time saved, cost, work done
  expect(await value('15m')).toBe('time saved')
  expect(await value('Tasks done')).toBe('2')
  expect(await value('To-dos done')).toBe('2')
  expect(await value('Time of work')).toBe('40m')
  expect(await value('Time on the clock')).toBe('25m')
  expect(await value('Saved by running at once')).toBe('15m')
  // 40 minutes of work in 25 of real time: 1.6 hours of work for each hour, and the tokens by kind, each a share of all
  expect(await value('Efficiency')).toBe('1.60×')
  // The tasks and the helper each counted as itself: three at work at once, on one timeline with no strip under it
  expect(await stats.find({ type: 'Text', text: 'Up to 3 at work at once' })).toBeDefined()
  expect((await stats.findAll({ type: 'Svg' })).map(one => String(one.props.alt)).filter(alt => /timeline|at once/.test(alt))).toEqual(['3 tasks and helpers on a timeline'])
  const helpers = ['Helpers that worked', 'Time of tasks, on their own', 'Time of helpers']
  expect(await Promise.all(helpers.map(value))).toEqual(['1', '30m', '10m'])
  // The model that used the most tokens
  expect(await value('Favourite model')).toBe('Opus 5.5')
  expect(await value('Cache reads')).toBe('0% · 0')
  expect(await value('Written by the models')).toBe('100% · 1.5M')
  expect(await value('$30.00')).toBe('API cost')
  // Four ranges to count over, today chosen
  expect((await keyed(stats, 'range-7 days'))?.props.label).toBe('7 days')
  expect((await keyed(stats, 'range-30 days'))?.props.label).toBe('30 days')
  // From the person's message to the chat's last response or tool result before the next message: 20 seconds here
  expect(await value('Chat time per message, on average')).toBe('20s')
  expect(await stats.find({ type: 'Text', text: /^A message’s time runs from when the chat takes it to the chat’s last step/ })).toBeDefined()
  // The sums are kept, so the transcripts are read again only when they change
  expect(JSON.parse(files.get(`${MEMORY}/stats/chats/engine-id.json`) ?? '{}').head.folder).toBe(chat)
  // Months kept before they held each helper's time are made again from what is kept, once, with no transcript summed again
  const all = JSON.parse(files.get(`${MEMORY}/stats/all.json`) ?? '{}') as { mv?: number; months: Record<string, { part: Record<string, unknown> }> }
  delete all.mv
  // (as such a month added up: each task's time with its helpers' as one, so 35 minutes, two at once at most)
  for (const one of Object.values(all.months)) (['ownMs', 'kidMs', 'kids'].forEach(name => delete one.part[name]), Object.assign(one.part, { added: 35 * M, most: 2 }))
  files.set(`${MEMORY}/stats/all.json`, JSON.stringify(all))
  for (const [path, text] of [...files].filter(([path]) => path.startsWith(`${MEMORY}/stats/months/`))) files.set(path, text.replace(/,"hm":\[[^\]]*\]/g, '').replace(/,"o":\[[\d,]*\],"h":\[[\d,[\]]*\]\]/g, '').replace(/,"h":\[[\d,[\]]*\]\]/g, ''))
  expect([...files].filter(([path]) => path.startsWith(`${MEMORY}/stats/months/`)).some(([, text]) => text.includes('"h"'))).toBe(false)
  files.set('hold:jq', '')
  await pressed(stats, 'scope-All chats')
  expect(await until(async () => ((await value('Time of work')) === '40m' ? true : undefined))).toBe(true)
  expect(await stats.find({ type: 'Text', text: 'Up to 3 at work at once' })).toBeDefined()
  expect(JSON.parse(files.get(`${MEMORY}/stats/all.json`) ?? '{}').mv).toBe(2)
  expect([...holding.keys()].filter(id => id.startsWith('jq:'))).toEqual([])
})

test('Stats keeps what it summed in files the engine reads whole, however much a chat did, and opened again adds nothing up twice: a transcript is summed again only once it changes', async ($, on) => {
  const { files, clock, held: holding } = world(on)
  const M = 60_000
  const now = 1_700_000_000_000
  const chat = `${HOME}/.claude/projects/-repo`
  const subs = `${chat}/engine-id/subagents`
  files.set(`${chat}/engine-id.jsonl`, '{}')
  // 40 tasks of 1,800 responses each: over 4 MB of sums, more than the engine reads or writes as one file (on 0.2.264 a chat that
  // passed it was never kept again, and every opening summed its 600 transcripts from scratch, for half a minute)
  const sumOf = (i: number, more = 0) => JSON.stringify({ s: [[now - 30 * M, now - 10 * M]], u: Array.from({ length: 1800 + more }, (_, k) => [`m-${i}-${k}`, 'claude-opus-5-5', now - 30 * M + k * 500, 0, 0, 0, 0, 0, 0, 100]), d: [] })
  for (let i = 0; i < 40; i++) {
    files.set(`${subs}/agent-w${i}.jsonl`, '{}')
    files.set(`${subs}/agent-w${i}.meta.json`, JSON.stringify({ description: `Work ${i}`, spawnDepth: 1, finished: true }))
    files.set(`${subs}/agent-w${i}.jsonl.sum`, sumOf(i))
  }
  expect([...files].filter(([path]) => path.endsWith('.sum')).reduce((sum, [, text]) => sum + text.length, 0)).toBeGreaterThan(4_194_304)
  // What an older Codopus summed of one of them is carried over, not summed again: its sums count as that file holds them, here
  // twice the tokens the transcript would give if it were read
  const older = JSON.stringify({ v: 5, folder: chat, files: { [`${subs}/agent-w0.jsonl`]: { size: 1, mtime: 0, sum: JSON.parse(sumOf(0).replaceAll(',100]', ',200]')) as unknown } } })
  files.set(`${MEMORY}/stats/engine-id.json`, older)
  files.set(`mtime:${MEMORY}/stats/engine-id.json`, String(now))
  await $.session.start(start)
  const stats = await $.ui.mount({ ...LIST, requestId: 'progress', props: { ...LIST.props, title: 'Progress', bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(stats, 'progress-shows-Stats')
  const value = async (name: string) => {
    const rows = (await stats.findAll({ type: 'Text' })).map(one => one.text)
    return rows[rows.indexOf(name) + 1]
  }
  await pressed(stats, 'scope-All chats')
  expect(await until(async () => ((await value('Tasks done')) === '40' ? true : undefined))).toBe(true)
  expect(await value('Written by the models')).toBe('100% · 7.4M')
  // A chat still on that older Codopus goes on using its own file, which is left as it was
  expect(files.get(`${MEMORY}/stats/engine-id.json`)).toBe(older)
  // Kept in several files, each far under the limit; the day's responses in more than one
  const kept = () => [...files].filter(([path]) => path.startsWith(`${MEMORY}/stats/`) && path.endsWith('.json') && path !== `${MEMORY}/stats/engine-id.json`)
  expect(kept().length).toBeGreaterThan(4)
  expect(kept().filter(([, text]) => text.length > 2_000_000)).toEqual([])
  expect(kept().filter(([path]) => /\/stats\/days\/\d+\.1\.json$/.test(path)).length).toBe(1)
  // Minutes later the records are looked at again: nothing changed, so no transcript is summed (a sum asked for now would be held)
  files.set('hold:jq', '')
  const looked = () => Number(JSON.parse(files.get(`${MEMORY}/stats/all.json`) ?? '{}').at)
  const first = looked()
  await clock.advance(2 * M)
  await stats.press({ key: (await until(async () => (await stats.findAll({ type: 'Button' })).find(one => one.props.label === '7 days')))?.key ?? '' })
  expect(await until(async () => (looked() > first ? true : undefined))).toBe(true)
  expect([...holding.keys()].filter(id => id.startsWith('jq:'))).toEqual([])
  expect(await value('Tasks done')).toBe('40')
  // One transcript grew: it alone is summed again, and the figures follow
  files.set(`${subs}/agent-w7.jsonl.sum`, sumOf(7, 1800))
  files.set(`mtime:${subs}/agent-w7.jsonl`, '9')
  const second = looked()
  await clock.advance(2 * M)
  await stats.press({ key: (await until(async () => (await stats.findAll({ type: 'Button' })).find(one => one.props.label === '30 days')))?.key ?? '' })
  expect(await until(async () => (holding.has(`jq:${subs}/agent-w7.jsonl`) ? true : undefined))).toBe(true)
  expect([...holding.keys()].filter(id => id.startsWith('jq:'))).toEqual([`jq:${subs}/agent-w7.jsonl`])
  files.delete('hold:jq')
  holding.get(`jq:${subs}/agent-w7.jsonl`)?.('')
  expect(await until(async () => (looked() > second ? true : undefined))).toBe(true)
  expect(await until(async () => ((await value('Written by the models')) === '100% · 7.4M' ? undefined : value('Written by the models')))).toBe('100% · 7.6M')
  // Days after the last chat on the older Codopus wrote its file, it is cleared away
  files.set(`mtime:${MEMORY}/stats/engine-id.json`, String(now - 4 * 1440 * M))
  await clock.advance(2 * M)
  await pressed(stats, 'scope-This chat')
  expect(await until(async () => (files.has(`${MEMORY}/stats/engine-id.json`) ? undefined : true))).toBe(true)
})

// The progress folder of a made-up shop: a north star, two goals, three areas (one under no goal, each with steps once kept), and one area's entries: a task at
// work, a result set aside with its reason, a milestone with its picture, and two tasks of a day
const progressFiles = (files: Map<string, string>) => {
  const P = `${MEMORY}/progress`
  files.set(`${P}/picture.json`, JSON.stringify({ star: { text: 'A shop that sells seeds to every garden', said: '2023-11-01' }, goals: [{ id: 'g-grow', name: 'More gardens', words: '', said: '' }, { id: 'g-calm', name: 'A calm company', words: '', said: '' }], updated: '' }))
  const next = (id: string, text: string, state: string) => ({ id, text, state, at: '' })
  files.set(`${P}/areas.json`, JSON.stringify({ areas: [
    { id: 'seed-shop', name: 'Seed shop', goal: 'g-grow', aim: 'Seeds bought in two taps.', next: [next('n1', 'Card form works on phones', 'open'), next('n2', 'Saved addresses show first', 'done'), next('n3', 'Seeds by post abroad', 'aside')], updated: '' },
    { id: 'books', name: 'Bookkeeping', goal: 'g-calm', aim: 'The books close each month.', next: [next('n4', 'Monthly report sent by itself', 'open')], updated: '' },
    { id: 'cafe', name: 'Cafe menu', goal: '', aim: '', next: [], updated: '' },
  ] }))
  const entry = (task: string, title: string, at: string, kind: string, more: Record<string, unknown> = {}) => ({ task, title, at, kind, outcome: '', report: '', pictures: [], live: '', reason: '', ...more })
  files.set(`${P}/areas/seed-shop.json`, JSON.stringify({ entries: [
    entry('a1', 'Seed photos on every page', '2023-11-14T20:00:00Z', 'task'),
    entry('t2', 'Seed scanner tried in the shed', '2023-11-13T12:00:00Z', 'aside', { report: 'r-scan', reason: 'Good data, but not now.' }),
    entry('t3', 'Checkout in two taps', '2023-11-12T12:00:00Z', 'milestone', { report: 'r-pay', pictures: [`${MEMORY}/reports/r-pay/checkout.png`], live: 'https://example.com/shop', outcome: 'Most buyers pay in under a minute' }),
    entry('t4', 'Read the old orders', '2023-11-12T10:00:00Z', 'task'),
    entry('t5', 'Plan the seed pages', '2023-11-12T09:00:00Z', 'task'),
  ] }))
  files.set(`${P}/areas/books.json`, JSON.stringify({ entries: [entry('t6', 'October books closed', '2023-11-02T12:00:00Z', 'milestone')] }))
  files.set(`${P}/areas/cafe.json`, JSON.stringify({ entries: [entry('t7', 'Menu printed', '2023-10-20T12:00:00Z', 'task')] }))
  for (const [id, title, picture] of [['r-pay', 'Checkout in two taps', 'checkout.png'], ['r-scan', 'Seed scanner tried', '']]) {
    files.set(`${MEMORY}/reports/${id}/meta.json`, JSON.stringify({ id, title, subject: 'Shop', at: 1_699_000_000_000, chat: 'c', chatId: 'c', folder: '/repo', gist: 'Done.', files: picture ? [picture] : [], agent: '' }))
    files.set(`${MEMORY}/reports/${id}/report.md`, 'Done.\n')
    // with the result's small copy, and the smaller one a row shows
    if (picture) for (const path of [picture, `thumbs/${picture}.jpg`, `thumbs/${picture}.small.jpg`]) files.set(`${MEMORY}/reports/${id}/${path}`, 'jpg')
  }
}

test('the Progress tab opens from its button beside Results: one month\'s chart under the north star whose rows are the areas, a square for each result, an earlier month a press away, an area opened with its timeline and no next steps, and nothing says anything waits', async ($, on) => {
  const sips = (argv: string[]) => (argv.join(' ').startsWith('sips -g') ? 'pixelWidth: 480\npixelHeight: 300' : '')
  const bytes = (path: string) => (path.includes('/thumbs/') ? 'B'.repeat(path.endsWith('.small.jpg') ? 4_000 : 30_000) : undefined)
  // Each month's north star from all that month's work, by the month it is asked for
  const complete = (e: { system?: string; prompt: string }) => (e.system?.includes('north star for one month') ? JSON.stringify({ text: e.prompt.includes('The month: October 2023') ? 'A menu people come back for' : 'Seeds in every garden', own: false }) : undefined)
  const { files, opened, tabs, submitted, clock, completed } = world(on, { sips, bytes, complete })
  progressFiles(files)
  // Past results still being sorted: 10 read in, 4 left in the queue
  files.set(`${MEMORY}/progress/backfilled`, '2023-11-14T10:00:00Z\n10\n')
  for (const n of [1, 2, 3, 4]) files.set(`${MEMORY}/progress/queue/00169999999000${n}-x.json`, JSON.stringify({ kind: 'result', at: 0, chat: '', task: '', report: `r${n}`, title: '', topic: '', files: [], text: 'Old work.', isBackfill: true }))
  // A kept result that was never counted, as its task had reported before: read in again once, only to be counted
  files.set(`${MEMORY}/reports/r-more/meta.json`, JSON.stringify({ id: 'r-more', title: 'Checkout tried on phones', subject: 'Shop', at: 1_699_000_100_000, chat: 'c', chatId: 'c', folder: '/repo', gist: 'Done.', files: [], agent: 't3' }))
  files.set(`${MEMORY}/reports/r-more/report.md`, 'Done.\n')
  await $.session.start(start)
  await $.agent.spawn({ ...spawn, description: 'Seed photos on every page', prompt: 'Put seed photos on every page.' } as never)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  expect((await keyed(pane, 'progress-open'))?.props.label).toBe('Progress')
  await pressed(pane, 'progress-open')
  expect(opened).toContain('progress')
  expect(tabs).toContain('progress: Progress')
  const tab = await $.ui.mount({ ...LIST, requestId: 'progress', props: { ...LIST.props, title: 'Progress', bodyColumns: 104 }, surface: 'desktop' } as never)
  const texts = async () => (await tab.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  // The chart is the areas themselves: the north star on top, then a row for each area worked on this month with its results, the
  // one at work in purple, each opened by the press beside it; the menu, last touched in October, is not among them
  // (this month's north star the one kept until its own is picked, with nothing said of whose it is)
  const head = async () => (await tab.findAll({ type: 'Svg' })).find(one => String(one.props.alt).includes('Results a day in'))
  expect(String((await until(head))?.props.alt)).toContain('Seed shop: 5 results in November 2023, working now.')
  expect(String((await head())?.props.alt)).toMatch(/^“A shop that sells seeds to every garden” Results a day in November 2023/)
  const strips = async () => (await tab.findAll({ type: 'Svg' })).map(one => String(one.props.source)).join('\n')
  expect((await strips()).length).toBeLessThanOrEqual(131_072)
  expect(await strips()).toMatch(/fill="#8A63F0" font-weight="600">Seed shop</)
  expect(await strips()).toContain('>Bookkeeping</text>')
  expect(await strips()).not.toContain('>Cafe menu</text>')
  for (const id of ['seed-shop', 'books']) expect(await keyed(tab, `progress-area-${id}`)).toBeDefined()
  // Under it a box for every area, opened by a press on its name: under its goal, with its newest result and picture, the area at
  // work saying so, and those under no goal folded; nothing of what is next
  for (const text of ['More gardens', 'A calm company', 'No goal', '1 area', 'Working', 'Seed photos on every page', 'October books closed']) expect(await texts()).toContain(text)
  for (const id of ['seed-shop', 'books']) expect(await keyed(tab, `progress-boxname-${id}`)).toBeDefined()
  expect(await keyed(tab, 'progress-boxname-cafe')).toBeUndefined()
  expect(await until(async () => ((await tab.findAll({ type: 'Svg' })).some(one => one.props.alt === 'Seed shop' && String(one.props.source).includes('base64,BBBB')) ? true : undefined))).toBe(true)
  expect(JSON.stringify(await tab.drawn())).not.toMatch(/\bnext\b/i)
  // Seven more areas worked on this month: the chart keeps its first seven, and the rest are Other
  const P = `${MEMORY}/progress`
  const extra = [1, 2, 3, 4, 5, 6, 7].map(n => ({ id: `x${n}`, name: `Extra ${n}`, goal: '', aim: '', next: [], updated: '' }))
  files.set(`${P}/areas.json`, JSON.stringify({ areas: [...JSON.parse(files.get(`${P}/areas.json`) ?? '{}').areas, ...extra] }))
  for (const one of extra) files.set(`${P}/areas/${one.id}.json`, JSON.stringify({ entries: [{ task: `t-${one.id}`, title: `Did ${one.name}`, at: '2023-11-10T12:00:00Z', kind: 'task', outcome: '', report: '', pictures: [], live: '', reason: '' }] }))
  // An earlier month is a press away, with its own areas: only the menu was worked on in October; and this month a press back
  expect(await texts()).toContain('November 2023')
  await pressed(tab, 'progress-month-earlier')
  expect(await until(async () => ((await texts()).includes('October 2023') ? true : undefined))).toBe(true)
  // (with no north star, as none was picked for it yet)
  expect(String((await head())?.props.alt)).toMatch(/^Results a day in October 2023/)
  expect(await strips()).toContain('>Cafe menu</text>')
  expect(await strips()).not.toContain('>Seed shop</text>')
  expect(await keyed(tab, 'progress-area-cafe')).toBeDefined()
  // and its own boxes: the menu with its result of that month, and no goal's name
  for (const text of ['Menu printed']) expect(await texts()).toContain(text)
  expect(await keyed(tab, 'progress-boxname-cafe')).toBeDefined()
  for (const text of ['More gardens', 'Seed photos on every page']) expect(await texts()).not.toContain(text)
  await pressed(tab, 'progress-month-later')
  expect(await until(async () => ((await texts()).includes('November 2023') ? true : undefined))).toBe(true)
  // Other names the two areas past the first seven, and only a press on it gives them their rows
  for (const text of ['Other', 'Extra 6, Extra 7', '2 areas', '8 areas']) expect(await texts()).toContain(text)
  expect(await strips()).toContain('>Extra 5</text>')
  expect(await strips()).not.toContain('>Extra 6</text>')
  await pressed(tab, 'progress-other-shut')
  expect(await until(async () => ((await strips()).includes('>Extra 7</text>') ? true : undefined))).toBe(true)
  expect(await keyed(tab, 'progress-area-x7')).toBeDefined()
  await pressed(tab, 'progress-other-open')
  expect(await until(async () => ((await strips()).includes('>Extra 7</text>') ? undefined : true))).toBe(true)
  // The areas under no goal get their boxes by a press on No goal
  expect(await texts()).not.toContain('Did Extra 7')
  await pressed(tab, 'progress-nogoal-shut')
  expect(await until(async () => ((await texts()).includes('Did Extra 7') ? true : undefined))).toBe(true)
  expect(await keyed(tab, 'progress-boxname-x7')).toBeDefined()
  // Above the chart, how far the sorting has got: the 4 past results left, the one to count again and the start of the task above
  expect(await texts()).toContain('Sorting your past results into areas: 5 of 10 done. This page fills in as it goes.')
  // Once the sorting starts, the result never counted is queued to be, once, and those with an entry are left alone
  await clock.advance(5_000)
  expect(await until(async () => files.get(`${MEMORY}/progress/recounted`))).toMatch(/\n1\n$/)
  const recount = [...files].filter(([path, text]) => path.startsWith(`${MEMORY}/progress/queue/`) && text.includes('"isEntryOnly":true')).map(([, text]) => JSON.parse(text).report)
  expect(recount).toEqual(['r-more'])
  // and each month's north star is picked, from all of that month's work and that month's alone, once: this month's on top,
  // with whose it is, and every month's under North stars, a press on one showing that month with its own
  const starHead = async (text: string) => (await tab.findAll({ type: 'Svg' })).find(one => String(one.props.alt).startsWith(text))
  expect(await until(async () => starHead('“Seeds in every garden” November’s north star, picked from your work'))).toBeDefined()
  const picks = completed.filter(e => e.system?.includes('north star for one month')).map(e => e.prompt)
  expect(picks.map(prompt => /The month: (\w+ \d+)/.exec(prompt)?.[1])).toEqual(['October 2023', 'November 2023'])
  for (const text of ['- Seed shop (Seeds bought in two taps.): 5 · Seed photos on every page; Seed scanner tried in the shed; Checkout in two taps', '- Bookkeeping (The books close each month.): 1 · October books closed', '- Shop: 3 · ', "The month before's north star (the same words only where this month's work was mostly for the same): A menu people come back for"]) expect(picks[1]).toContain(text)
  expect(picks[0]).toContain('- Cafe menu: 1 · Menu printed')
  expect(picks[0]).not.toContain('Seed shop')
  for (const text of ['North stars', 'November 2023', 'October 2023', 'Seeds in every garden', 'A menu people come back for']) expect(await texts()).toContain(text)
  await pressed(tab, 'progress-star-2023-10')
  expect(await until(async () => starHead('“A menu people come back for” October’s north star, picked from your work'))).toBeDefined()
  await pressed(tab, 'progress-month-later')
  expect(await until(async () => starHead('“Seeds in every garden”'))).toBeDefined()
  expect(JSON.parse(files.get(`${P}/picture.json`) ?? '{}').star.text).toBe('Seeds in every garden')
  // Nothing on the page says it waits on the person
  const said = async () => JSON.stringify(await tab.drawn())
  expect(await said()).not.toMatch(/wait/i)
  expect((await said()).length).toBeLessThan(230_000)
  // An area opened: its aim, what was done in numbers, and its timeline with the task at work, what was set aside and why, and the milestone
  await pressed(tab, 'progress-area-seed-shop')
  expect(await until(async () => ((await texts()).includes('Seeds bought in two taps.') ? true : undefined))).toBe(true)
  for (const text of ['3 done', '1 aside', 'Done', 'set aside', 'Good data, but not now.', 'Checkout in two taps', 'live', 'Most buyers pay in under a minute']) expect(await texts()).toContain(text)
  expect((await tab.findAll({ type: 'Svg' })).some(one => one.props.alt === 'Checkout in two taps' && String(one.props.source).includes('base64,BBBB'))).toBe(true)
  // The two other tasks of that day are folded, and open
  expect(await texts()).not.toContain('Read the old orders')
  await tab.press({ key: String((await tab.findAll({ type: 'Button' })).find(one => /^progress-day-.*-shut-\d+$/.test(one.key ?? ''))?.key) })
  expect(await until(async () => ((await texts()).includes('Read the old orders') ? true : undefined))).toBe(true)
  // Nothing of what is next: no step, ticked, open or set aside
  for (const text of ['Next', 'Card form works on phones', 'Saved addresses show first', 'Seeds by post abroad']) expect(await texts()).not.toContain(text)
  expect((await tab.findAll({ type: 'Button' })).some(one => /next/i.test(String(one.props.label ?? '')))).toBe(false)
  // Pick up again starts a task naming what was set aside and its result, with nothing said in the chat
  await tab.press({ key: String((await tab.findAll({ type: 'Button' })).find(one => one.props.label === 'Pick up again')?.key) })
  expect(await until(async () => prompts.find(text => text.includes('set aside earlier: Seed scanner tried in the shed.') && text.includes('/reports/r-scan/report.md')))).toBeDefined()
  expect(submitted.filter(text => text.includes('Seed scanner'))).toEqual([])
  // Back to every area
  await pressed(tab, 'progress-back')
  expect(await until(async () => ((await texts()).includes('November 2023') ? true : undefined))).toBe(true)
})

test('the leaderboard is sent the work in the records where Claude Code keeps them, CLAUDE_CONFIG_DIR when it is set, since the memory folder was made, and a chat whose records were not found is looked for again a day later', async ($, on) => {
  const { files, boarded, clock } = world(on, { env: { CLAUDE_CONFIG_DIR: `${HOME}/.claude-3` } })
  const M = 60_000
  const now = 1_700_000_000_000
  const sum = (output: number) => JSON.stringify({ s: [[now - 30 * M, now]], u: [[`m${output}`, 'claude-opus-5-5', now - M, 0, 0, 0, 0, 0, 0, output]], d: [] })
  // This chat's records, and another chat's in another project, and nothing in ~/.claude: until 0.2.281 only ~/.claude was read, so
  // a Mac like this counted nothing and its row on the board stayed at 0
  const at = (project: string, id: string, output: number) => (files.set(`${HOME}/.claude-3/projects/${project}/${id}.jsonl`, '{}'), files.set(`${HOME}/.claude-3/projects/${project}/${id}.jsonl.sum`, sum(output)))
  at('-repo', 'engine-id', 100)
  at('-elsewhere', 'other-chat', 200)
  for (const id of ['other-chat', 'late-chat']) files.set(`${MEMORY}/finished/${id}.json`, '[]')
  // The install date a load wrote as it could read neither it nor the memory folder (4 Dec 2026): later than the folder's birth, so
  // the board dropped all the work before it. The folder's birth wins, and is written back
  files.set(`${MEMORY}/installed.json`, JSON.stringify({ at: now }))
  files.set(`born:${MEMORY}`, `${(now - 60 * M) / 1000}\n`)
  files.set(`${MEMORY}/leaderboard.json`, JSON.stringify({ name: 'valchy', token: 'secret-1', isPublic: true, sentAt: 0 }))
  files.set('board:lb_send', '"ok"\n200')
  await $.session.start(start)
  const tokens = () => boarded.filter(one => one.fn === 'lb_send').map(one => (one.body.p_stats as Record<string, { tokens?: number }>).all?.tokens).filter(n => n !== undefined)
  await clock.advance(4 * M)
  expect(await until(async () => tokens().at(-1))).toBe(300)
  expect(JSON.parse(files.get(`${MEMORY}/installed.json`) ?? '{}')).toEqual({ at: now - 60 * M })
  // A chat whose records were nowhere when it was looked for comes to count once they are there, with no Stats tab open: a look the
  // leaderboard makes every few minutes looks for them again once the last was a day ago
  at('-elsewhere', 'late-chat', 400)
  const late = `${MEMORY}/stats/chats/late-chat.json`
  const kept = JSON.parse(files.get(late) ?? '{}') as { head: { folder: string; sought?: number } }
  expect(kept.head).toMatchObject({ folder: '', sought: expect.any(Number) })
  await clock.advance(4 * M)
  expect(tokens().at(-1)).toBe(300)
  files.set(late, JSON.stringify({ ...kept, head: { ...kept.head, sought: now - 1441 * M } }))
  await clock.advance(4 * M)
  expect(await until(async () => (tokens().at(-1) === 700 ? true : undefined))).toBe(true)
})

test('the Leaderboard tab shows the board and is where you join with a username nobody has; nothing is sent before, then your sums go every few minutes, public or private, until you leave', async ($, on) => {
  const { files, boarded, clock, shown, opened, tabs, held: holding } = world(on)
  const M = 60_000
  const now = 1_700_000_000_000
  const chat = `${HOME}/.claude/projects/-repo`
  files.set(`${chat}/engine-id.jsonl`, '{}')
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [[now - 30 * M, now]], u: [['m1', 'claude-opus-5-5', now - M, 0, 0, 10, 20, 0, 70, 100], ['m0', 'claude-opus-5-5', now - 3 * 60 * M, 0, 0, 1, 1, 1, 1, 1]], d: [] }))
  // Codopus was installed an hour ago: the response before it never counts
  files.set(`${MEMORY}/installed.json`, JSON.stringify({ at: now - 60 * M }))
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  // The board's top 10, read as Leaderboard is chosen in Progress; nobody's own row is sent to read it
  files.set('board:lb_board', `${JSON.stringify([{ rank: 1, name: 'mira_k', is_public: true, total: 2, model: 'claude-opus-5-5', f: { work: 2 * 1440 * M + 3 * 60 * M, clock: 30 * 60 * M } }, { rank: 2, name: 'octavia', is_public: false, total: 2, model: '', f: { work: 45 * M, clock: 30 * M } }])}\n200`)
  await pressed(pane, 'progress-open')
  expect(opened).toContain('progress')
  expect(tabs).toContain('progress: Progress')
  const stats = await $.ui.mount({ ...LIST, requestId: 'progress', props: { ...LIST.props, title: 'Progress', bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(stats, 'progress-shows-Leaderboard')
  const said = (text: RegExp) => until(async () => stats.find({ type: 'Text', text }))
  const field = async () => (await stats.findAll({ type: 'Input' }))[0]?.key ?? ''
  // A table with headings: time of work in days, hours and minutes, efficiency and favourite model, each a column of its own, the
  // first place in gold; a public name opens their page on codopus.ai
  for (const text of ['Time of work', 'Efficiency', 'Model', '2d 3h 00m', '1.70×', 'Opus 5.5', '45m', '1.50×']) expect(await said(new RegExp(`^${text.replace('.', '\\.')}$`))).toBeDefined()
  expect((await said(/^1$/))?.props.color).toBe('#E3B341')
  expect(await said(/^2 people on the board$/)).toBeDefined()
  await pressed(stats, 'board-person-mira_k')
  expect(await until(async () => shown.find(one => one.includes('https://codopus.ai/leaderboard/mira_k')))).toBeDefined()
  await pressed(stats, 'board-site')
  expect(await until(async () => shown.find(one => one.includes('https://codopus.ai/leaderboard')))).toBeDefined()
  // Before joining: what is shown, what is never sent, how often, what public adds and what Leave does, each on a line of its own
  for (const text of [/^Your username, time of work/, /^Chat titles, your words/, /^As you join, then every 3 minutes/, /^Your stats and your timeline stay private/, /^Off deletes your username and stats/]) expect(await said(text)).toBeDefined()
  // Minutes pass with the tab open: the board is read again, and nothing of yours is sent
  await clock.advance(10 * M)
  expect(boarded.filter(one => one.fn !== 'lb_board')).toEqual([])
  // A username with a space is refused here, before anything is sent
  await stats.input({ key: await field(), text: 'my name' })
  expect(await said(/^A username is 3 to 20 letters/)).toBeDefined()
  expect(boarded.filter(one => one.fn !== 'lb_board')).toEqual([])
  // Join answers at once, however long every chat's records take to read (half a minute after a reload, on 0.2.261 a Join that showed
  // nothing at all for that long): what it is doing shows as it is pressed, and someone has the name already
  files.set('hold:jq', '')
  files.set('hold:lb_join', '')
  files.set('board:lb_join', '{"code":"23505","message":"taken"}\n409')
  await stats.input({ key: await field(), text: 'dima' })
  expect(await said(/^Joining as dima…$/)).toBeDefined()
  files.delete('hold:lb_join')
  await until(async () => holding.has('lb_join'))
  holding.get('lb_join')?.('')
  expect(await said(/^Someone already has the username dima/)).toBeDefined()
  const joins = boarded.filter(one => one.fn === 'lb_join')
  expect(joins.length).toBe(1)
  // With it go only the sums kept so far, if any: never a timeline
  expect(Object.keys(joins[0]?.body.p_stats as object).filter(key => !['today', 'd7', 'd30', 'all'].includes(key))).toEqual([])
  // Joined: the secret is kept in the memory folder, then the figures follow
  files.set('board:lb_join', '"secret-1"\n200')
  files.set('board:lb_send', '"ok"\n200')
  await stats.input({ key: await field(), text: 'dima' })
  expect(await said(/^✓ You joined as dima/)).toBeDefined()
  expect(JSON.parse(files.get(`${MEMORY}/leaderboard.json`) ?? '{}')).toMatchObject({ name: 'dima', token: 'secret-1', isPublic: false })
  files.delete('hold:jq')
  for (const [id, go] of [...holding]) if (id.startsWith('jq:')) (holding.delete(id), go(''))
  // Only sums go, for each range: never a title, a path or anyone's words
  const sends = () => boarded.filter(one => one.fn === 'lb_send')
  const first = await until(async () => sends().find(one => one.body.p_token === 'secret-1'))
  const sent = first?.body.p_stats as Record<string, Record<string, unknown>>
  expect(Object.keys(sent)).toEqual(['today', 'd7', 'd30', 'all'])
  expect([sent.all?.tokens, sent.all?.read, sent.all?.write, sent.all?.input]).toEqual([200, 70, 20, 10])
  expect(JSON.stringify(sent)).not.toContain('repo')
  // Your part of the tab is titled with your username, and says where you stand in the range chosen
  expect(await said(/^Not in the top 10 for this range$/)).toBeDefined()
  // The first time everything goes, as nothing of this Mac's is on the board; what the board then holds is kept beside the secret,
  // with the mark it was sent under
  expect([first?.body.p_was, first?.body.p_public, typeof first?.body.p_now]).toEqual([null, false, 'string'])
  const mark = () => JSON.parse(files.get(`${MEMORY}/leaderboard-sent.json`) ?? '{}') as { rev?: string; stats?: Record<string, unknown> }
  expect(await until(async () => (mark().rev === first?.body.p_now ? true : undefined))).toBe(true)
  // Every few minutes after, the records are looked at again; nothing changed, so nothing is sent
  const sentAt = () => Number(JSON.parse(files.get(`${MEMORY}/leaderboard.json`) ?? '{}').sentAt)
  const joinedAt = sentAt()
  await clock.advance(4 * M)
  expect(await until(async () => (sentAt() > joinedAt ? true : undefined))).toBe(true)
  // A response more: the figures that changed go, on top of what the board holds, and nothing else
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [[now - 30 * M, now]], u: [['m1', 'claude-opus-5-5', now - M, 0, 0, 10, 20, 0, 70, 100], ['m0', 'claude-opus-5-5', now - 3 * 60 * M, 0, 0, 1, 1, 1, 1, 1], ['m2', 'claude-opus-5-5', now, 0, 0, 0, 0, 0, 0, 100]], d: [] }))
  files.set(`mtime:${chat}/engine-id.jsonl`, '5')
  await clock.advance(4 * M)
  const second = await until(async () => sends().find(one => one.body.p_was === first?.body.p_now))
  expect(sends().length).toBe(2)
  expect((second?.body.p_stats as typeof sent).all?.tokens).toBe(300)
  expect(second?.body).toMatchObject({ p_token: 'secret-1', p_public: false, p_timeline: false })
  expect(await until(async () => (mark().rev === second?.body.p_now ? true : undefined))).toBe(true)
  // The board holds something else (an older Codopus on another Mac sent since): it says so, and everything goes again
  files.set('board:lb_send', '"full"\n200')
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [[now - 30 * M, now]], u: [['m1', 'claude-opus-5-5', now - M, 0, 0, 10, 20, 0, 70, 100], ['m2', 'claude-opus-5-5', now, 0, 0, 0, 0, 0, 0, 100], ['m3', 'claude-opus-5-5', now, 0, 0, 0, 0, 0, 0, 50]], d: [] }))
  files.set(`mtime:${chat}/engine-id.jsonl`, '6')
  await clock.advance(4 * M)
  const again = await until(async () => (sends().length >= 4 ? sends().slice(2, 4) : undefined))
  expect(again?.map(one => one.body.p_was)).toEqual([second?.body.p_now, null])
  expect(Object.keys(again?.[1]?.body.p_stats as object)).toEqual(['today', 'd7', 'd30', 'all'])
  expect((again?.[1]?.body.p_stats as typeof sent).all?.tokens).toBe(350)
  files.set('board:lb_send', '"ok"\n200')
  // Stats public: the timeline stays private, and isn't sent
  await pressed(stats, 'board-stats-switch-Public')
  expect(await said(/^✓ Your stats are public/)).toBeDefined()
  expect(JSON.parse(files.get(`${MEMORY}/leaderboard.json`) ?? '{}')).toMatchObject({ isPublic: true, isTimelinePublic: false })
  expect(sends().at(-1)?.body).toMatchObject({ p_public: true, p_timeline: false, p_was: second?.body.p_now })
  expect(Object.keys(sends().at(-1)?.body.p_stats as object)).toEqual(['today', 'd7', 'd30', 'all'])
  expect(await said(/and a breakdown by model$/)).toBeDefined()
  // The timeline, with no task names, goes only once it is switched to public, on a switch of its own
  await pressed(stats, 'board-timeline-switch-Public')
  expect(await said(/^✓ Your timeline is public/)).toBeDefined()
  // The figures are as the board holds them, so only the timeline goes
  const last = sends().at(-1)
  expect(last?.body).toMatchObject({ p_public: true, p_timeline: true })
  expect(Object.keys(last?.body.p_stats as object)).toEqual(['timeline'])
  expect(await said(/and a timeline with no task names$/)).toBeDefined()
  // While the Codopus app sends the same name, with its own chats added, it alone sends; once it stops, this sends again
  const appAt = sentAt()
  files.set(`${MEMORY}/leaderboard-app.json`, JSON.stringify({ name: 'dima', token: 'secret-1', sentAt: appAt }))
  await clock.advance(8 * M)
  expect(sentAt()).toBe(appAt)
  await clock.advance(12 * M)
  expect(await until(async () => (sentAt() > appAt ? true : undefined))).toBe(true)
  // Off takes you off the board at once
  files.set('board:lb_leave', 'true\n200')
  await pressed(stats, 'board-on-switch-Off')
  expect(await said(/^✓ You left the leaderboard/)).toBeDefined()
  expect(boarded.filter(one => one.fn === 'lb_leave')).toEqual([{ fn: 'lb_leave', body: { p_token: 'secret-1' } }])
  expect(files.get(`${MEMORY}/leaderboard-sent.json`)).toBe('{}')
  const pushes = sends().length
  await clock.advance(10 * M)
  expect(sends().length).toBe(pushes)
})

test('another Mac or Claude account links to a name already on the board with a code made there, and from then on sends its own work, which the board adds to that row; it leaves the stats and timeline settings to the account that joined, and Off unlinks only it', async ($, on) => {
  const { files, boarded, clock } = world(on)
  const M = 60_000
  const now = 1_700_000_000_000
  const chat = `${HOME}/.claude/projects/-repo`
  files.set(`${chat}/engine-id.jsonl`, '{}')
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [[now - 30 * M, now]], u: [['m1', 'claude-opus-5-5', now - M, 0, 0, 10, 20, 0, 70, 100]], d: [] }))
  files.set(`${MEMORY}/installed.json`, JSON.stringify({ at: now - 60 * M }))
  files.set('board:lb_board', '[]\n200')
  await $.session.start(start)
  const stats = await $.ui.mount({ ...LIST, requestId: 'progress', props: { ...LIST.props, title: 'Progress', bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(stats, 'progress-shows-Leaderboard')
  const said = (text: RegExp) => until(async () => stats.find({ type: 'Text', text }))
  const linkField = async () => (await until(async () => (await stats.findAll({ type: 'Input' })).find(one => String(one.key).startsWith('board-link'))))?.key ?? ''
  const sends = () => boarded.filter(one => one.fn === 'lb_send')
  // Beside Join, a box for a code made on the account already on the board; anything but 8 letters and digits is refused here
  expect(await said(/^Your other Macs or Claude accounts add to the same row/)).toBeDefined()
  await stats.input({ key: await linkField(), text: 'dima' })
  expect(await said(/^A code is 8 letters and digits/)).toBeDefined()
  expect(boarded.filter(one => one.fn !== 'lb_board')).toEqual([])
  // A code the board doesn't know, or one used already or too old
  files.set('board:lb_link', 'null\n200')
  await stats.input({ key: await linkField(), text: 'abcd-efgh' })
  expect(await said(/^That code is wrong, used already or more than 30 minutes old/)).toBeDefined()
  // Linked: the name and its own secret are kept; the person's stats are public and their timeline private, so none is sent
  files.set('board:lb_link', `${JSON.stringify({ name: 'dima', token: 'secret-2', is_public: true, timeline_public: false })}\n200`)
  files.set('board:lb_send', '"ok private"\n200')
  await stats.input({ key: await linkField(), text: 'WXYZ-2345' })
  expect(await said(/^✓ This account is linked to dima/)).toBeDefined()
  const link = boarded.filter(one => one.fn === 'lb_link').at(-1)
  expect(link?.body.p_code).toBe('WXYZ-2345')
  expect(Object.keys(link?.body.p_stats as object).filter(key => !['today', 'd7', 'd30', 'all'].includes(key))).toEqual([])
  expect(JSON.parse(files.get(`${MEMORY}/leaderboard.json`) ?? '{}')).toMatchObject({ name: 'dima', token: 'secret-2', isLinked: true, isPublic: true, isTimelinePublic: false })
  const first = await until(async () => sends().find(one => one.body.p_token === 'secret-2'))
  expect(first?.body).toMatchObject({ p_was: null, p_timeline: false })
  expect((first?.body.p_stats as Record<string, { tokens?: number }>).all?.tokens).toBe(200)
  // Whether the stats and the timeline are public is not this account's to switch
  expect(await said(/^Linked to this name$/)).toBeDefined()
  expect(await said(/^This account’s work is added to dima’s other accounts/)).toBeDefined()
  expect((await stats.findAll({ type: 'Button' })).filter(one => /^board-(stats|timeline)-switch/.test(String(one.key)))).toEqual([])
  // The person makes their timeline public on the account that joined: the board answers this one's next send with ok, and
  // the send after carries its timeline
  files.set('board:lb_send', '"ok"\n200')
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [[now - 30 * M, now]], u: [['m1', 'claude-opus-5-5', now - M, 0, 0, 10, 20, 0, 70, 100], ['m2', 'claude-opus-5-5', now, 0, 0, 0, 0, 0, 0, 100]], d: [] }))
  files.set(`mtime:${chat}/engine-id.jsonl`, '5')
  await clock.advance(4 * M)
  expect(await until(async () => (JSON.parse(files.get(`${MEMORY}/leaderboard.json`) ?? '{}').isTimelinePublic === true ? true : undefined))).toBe(true)
  await clock.advance(4 * M)
  expect(await until(async () => sends().find(one => one.body.p_timeline === true && 'timeline' in (one.body.p_stats as object)))).toBeDefined()
  // This account, too, makes a code that links yet another, shown with a Copy until it is 30 minutes old
  files.set('board:lb_link_code', '"QRST-6789"\n200')
  await pressed(stats, 'board-code')
  expect(await said(/enter QRST-6789 under Link to your name/)).toBeDefined()
  expect(boarded.filter(one => one.fn === 'lb_link_code')).toEqual([{ fn: 'lb_link_code', body: { p_token: 'secret-2' } }])
  const copy = async () => (await stats.findAll({ type: 'Button' })).find(one => String(one.key).startsWith('board-copy'))
  expect((await until(copy))?.props.label).toBe('⧉ QRST-6789')
  await clock.advance(31 * M)
  expect(await until(async () => ((await copy()) ? undefined : true))).toBe(true)
  // Off unlinks only this account
  files.set('board:lb_leave', 'true\n200')
  await pressed(stats, 'board-on-switch-Off')
  expect(await said(/^✓ This account is no longer linked to dima/)).toBeDefined()
  expect(files.get(`${MEMORY}/leaderboard.json`)).toBe('{}')
})

test('Stats draws whatever the history: the timeline of 240 pieces of work at once, each busy a minute in ten, in one drawing the app takes, and the rest of the tab as ever', async ($, on) => {
  const { files } = world(on)
  const M = 60_000
  const t0 = 1_700_000_000_000 - 1000 * M
  const chat = `${HOME}/.claude/projects/-repo`
  const subs = `${chat}/engine-id/subagents`
  files.set(`${chat}/engine-id.jsonl`, '{}')
  files.set(`${chat}/engine-id.jsonl.sum`, JSON.stringify({ s: [], u: [], d: [] }))
  // 24,000 bars: on 0.2.139 a drawing of eleven million characters, which the app refuses with the whole tab
  const spans = Array.from({ length: 100 }, (_, k) => [t0 + k * 10 * M, t0 + k * 10 * M + M])
  for (let i = 0; i < 240; i++) {
    files.set(`${subs}/agent-w${i}.jsonl`, '{}')
    files.set(`${subs}/agent-w${i}.meta.json`, JSON.stringify({ description: `Work ${i}`, spawnDepth: 1, finished: true }))
    files.set(`${subs}/agent-w${i}.jsonl.sum`, JSON.stringify({ s: spans, u: [[`m-${i}`, 'claude-opus-5-5', t0 + M, 0, 0, 0, 0, 0, 0, 1000]], d: [] }))
  }
  await $.session.start(start)
  const stats = await $.ui.mount({ ...LIST, requestId: 'progress', props: { ...LIST.props, title: 'Progress', bodyColumns: 60 }, surface: 'desktop' } as never)
  await pressed(stats, 'progress-shows-Stats')
  const allTime = await until(async () => (await stats.findAll({ type: 'Button' })).find(one => one.props.label === 'All time'))
  await stats.press({ key: allTime?.key ?? '' })
  // The timeline is drawn, its bars on a coarser grid, in one drawing the app takes
  const timeline = await until(async () => (await stats.findAll({ type: 'Svg' })).find(one => String(one.props.alt) === '240 tasks and helpers on a timeline'))
  expect(String(timeline?.props.source)).toContain('#8A63F0')
  expect((await stats.findAll({ type: 'Svg' })).filter(one => String(one.props.source).length > 131_072)).toEqual([])
  // The rest of the tab is drawn as ever
  expect(await stats.find({ type: 'Text', text: 'Saved by running at once' })).toBeDefined()
  expect(await stats.find({ type: 'Text', text: '240k' })).toBeDefined()
})

test('the bar keeps its buttons whole on a row of their own under the header, wrapping in a narrow pane', async ($, on) => {
  world(on)
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 30 }, surface: 'desktop' } as never)
  const row = (await pane.findAll({ type: 'Box' })).find(one => one.key === 'head-buttons')
  expect(row?.props.flexWrap).toBe('wrap')
  // Wrapped rows are as far apart as the buttons beside each other, so they never touch
  expect(row?.props.columnGap).toBe(1)
  expect(row?.props.rowGap).toBe(1)
  // A terminal's gap would be a whole blank line between the rows, so it has none
  const term = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 30 }, surface: 'terminal' } as never)
  expect((await term.findAll({ type: 'Box' })).find(one => one.key === 'head-buttons')?.props.rowGap).toBe(0)
  expect((await pane.findAll({ type: 'Button' })).map(b => b.props.label)).toEqual(['Progress', 'Config', 'About', 'Found a bug?', 'All', 'Planned', 'Waiting', 'Delivered', 'Working', 'Done', '🔍', '★'])
  // (a terminal has no box to type a search in, so no search icon; Done, empty, still says so under its own tab)
  expect((await term.findAll({ type: 'Button' })).map(b => b.props.label).slice(-2)).toEqual(['Done', '★'])
  await pressed(pane, 'tasks-finished')
  expect([await until(async () => pane.find({ type: 'Text', text: 'Done 0' })), await pane.find({ type: 'Text', text: 'No task has finished yet.' })].map(Boolean)).toEqual([true, true])
  await pressed(pane, 'tasks-all')
  // The chat's size is no longer squeezed beside the buttons
  expect(await pane.find({ type: 'Text', text: /^This chat /})).toBeDefined()
})

test('the header names the version this chat loaded beside Codopus, and a newer one the Mac has installed, on the same line', async ($, on) => {
  const { files } = world(on)
  await $.session.start(start)
  const version = async (pane: { findAll: (q: { type: string }) => Promise<readonly { key: string | undefined; text?: string; props: Record<string, unknown> }[]> }) =>
    (await pane.findAll({ type: 'Text' })).find(one => /^v\d/.test(one.text ?? ''))
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 60 }, surface: 'desktop' } as never)
  const name = (await pane.findAll({ type: 'Box' })).find(one => one.key === 'head-name')
  expect(name?.props.flexDirection).toBe('row')
  const shown = await version(pane)
  expect(shown?.text).toBe('v0.1.0')
  expect(shown?.props.dimColor).toBe(true)
  // The header keeps its three lines: the name, what runs, this chat's size
  expect(await pane.find({ type: 'Text', text: /^This chat /})).toBeDefined()
  // The installed version is Claude Code's own record, not the last look's: a copy run from a folder of its code has none, so a
  // newer version in update.json names nothing (an installed copy's is read from installed_plugins.json, tested in update.test)
  await pane.unmount()
  files.set(`${MEMORY}/update.json`, JSON.stringify({ at: 1, version: '0.1.1', result: 'updated' }))
  const later = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 60 }, surface: 'desktop' } as never)
  expect((await version(later))?.text).toBe('v0.1.0')
  await later.unmount()
  // In a narrow pane the name stays whole; only the version shortens
  const narrow = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 24 }, surface: 'desktop' } as never)
  const whole = (await narrow.findAll({ type: 'Box' })).find(one => one.key === 'head-name')
  expect(whole?.props.minWidth).toBe(0)
  expect(await narrow.find({ type: 'Text', text: 'Codopus' })).toBeDefined()
  await narrow.unmount()
  files.set(`${MEMORY}/update.json`, JSON.stringify({ at: 2, version: '0.1.0', result: 'none' }))
  const same = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 60 }, surface: 'desktop' } as never)
  expect((await version(same))?.text).toBe('v0.1.0')
})

test('About says what Codopus is, its version and the app\'s, and links the site, the code and its licence', async ($, on) => {
  const { files, tabs } = world(on)
  await $.session.start(start)
  const list = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(list, 'about-open')
  expect(await until(async () => tabs.find(tab => tab === 'about: About'))).toBe('about: About')
  // A press that reached its button is one line in the log, naming the button, so landed presses can be counted against dropped ones
  expect(await until(async () => (files.get(`${MEMORY}/log.md`) ?? '').match(/press landed: about-open-\d+ in codopus \(desktop\)/)?.[0])).toBeDefined()
  const about = await $.ui.mount({ ...LIST, requestId: 'about', props: { ...LIST.props, title: 'About', bodyColumns: 60 }, surface: 'desktop' } as never)
  expect(await about.find({ type: 'Text', text: 'Version 0.1.0 · Claude Code 2.1.321' })).toBeDefined()
  expect(await about.find({ type: 'Text', text: 'What it does' })).toBeDefined()
  // The principles are not shown there
  expect(await about.find({ type: 'Text', text: 'My words are the spec.' })).toBeUndefined()
  const links = (await about.findAll({ type: 'Link' })).map(one => one.props.href)
  expect(links).toEqual(['https://codopus.ai', 'https://github.com/dimka3553/codopus', 'https://github.com/dimka3553/codopus/blob/main/LICENSE'])
  expect(await about.find({ type: 'Text', text: /a star on GitHub/ })).toBeDefined()
})

// ---- The changelog and the update screen ----

const CHANGELOG = [
  '# Changelog',
  '',
  '## 0.1.0 · 13 November 2026',
  '- The panel shows what changed.',
  '- A second change.',
  '',
  '## 0.0.9 · 12 November 2026',
  '- Pictures open large.',
  '',
  '## 0.0.8 · 11 November 2026',
  '- An old change.',
  '',
].join('\n')

test('About opens the changelog in a tab of its own, every version newest first, the one this chat runs marked', async ($, on) => {
  const { tabs } = world(on, { changelog: CHANGELOG })
  await $.session.start(start)
  const about = await $.ui.mount({ ...LIST, requestId: 'about', props: { ...LIST.props, title: 'About', bodyColumns: 60 }, surface: 'desktop' } as never)
  expect((await keyed(about, 'about-changelog'))?.props.label).toBe('Changelog')
  await pressed(about, 'about-changelog')
  expect(await until(async () => tabs.find(tab => tab === 'changelog: Changelog'))).toBe('changelog: Changelog')
  const log = await $.ui.mount({ ...LIST, requestId: 'changelog', props: { ...LIST.props, title: 'Changelog', bodyColumns: 60 }, surface: 'desktop' } as never)
  const texts = (await log.findAll({ type: 'Text' })).map(one => one.text)
  expect(texts.filter(one => /^v0\./.test(one))).toEqual(['v0.1.0', 'v0.0.9', 'v0.0.8'])
  expect(texts).toContain('13 November 2026 · this chat runs it')
  expect(texts).toContain('Pictures open large.')
})

test('a chat that moved to a newer version than the one whose changes were seen says so in one quiet note in the header, with What\'s new, until closed', async ($, on) => {
  const { files } = world(on, { changelog: CHANGELOG })
  files.set(`${MEMORY}/seen.json`, JSON.stringify({ version: '0.0.8' }))
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 60 }, surface: 'desktop' } as never)
  expect(await until(async () => pane.find({ type: 'Text', text: 'Updated to Codopus v0.1.0' }))).toBeDefined()
  expect(await pane.find({ type: 'Text', text: '· from v0.0.8, 2 versions' })).toBeDefined()
  // The panel stays whole beneath it: its header buttons are there
  expect((await pane.findAll({ type: 'Button' })).map(b => b.props.label)).toContain('Progress')
  await pressed(pane, 'update-close')
  expect(JSON.parse(files.get(`${MEMORY}/seen.json`) ?? '{}').version).toBe('0.1.0')
  expect(await until(async () => ((await pane.find({ type: 'Text', text: 'Updated to Codopus v0.1.0' })) ? undefined : true))).toBe(true)
  // A load of the same version again shows nothing
  await pane.unmount()
  await $.session.start(start)
  const again = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 60 }, surface: 'desktop' } as never)
  expect(await until(async () => (await again.findAll({ type: 'Button' })).find(b => b.props.label === 'Progress'))).toBeDefined()
  expect(await again.find({ type: 'Text', text: 'Updated to Codopus v0.1.0' })).toBeUndefined()
})

test('a first install starts the record of changes seen at its own version, and shows no update screen', async ($, on) => {
  const { files } = world(on, { changelog: CHANGELOG })
  await $.session.start(start)
  expect(JSON.parse(files.get(`${MEMORY}/seen.json`) ?? '{}').version).toBe('0.1.0')
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 60 }, surface: 'desktop' } as never)
  expect(await until(async () => (await pane.findAll({ type: 'Button' })).find(b => b.props.label === 'Progress'))).toBeDefined()
  expect(await pane.find({ type: 'Text', text: 'Updated to Codopus v0.1.0' })).toBeUndefined()
})


// "Nothing to show yet": the app asks a tab for its drawing as it shows it, and asks again only when told something changed; one
// empty answer (the chat out of reach that moment) left Stats, About or a result empty for good, as none of them reads anything that
// changes. A tab open and never asked for since is drawn again until it is
test('a tab opened but not asked for its drawing is drawn again within seconds, and one asked for costs nothing more', async ($, on) => {
  const live = [{ id: 'codopus', isShown: true, isPlaced: true }]
  const { clock } = world(on, { live, raises: true })
  let redraws = 0
  on('ui.invalidate', () => ((redraws += 1), { value: undefined }) as never)
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(pane, 'about-open')
  await clock.advance(500)
  const before = redraws
  // The app's ask for About never came: two seconds on, the mod draws again, and asks the app to
  await clock.advance(2_000)
  expect(redraws).toBeGreaterThan(before)
  // Opened again and asked for at once: no redraw of its own follows
  await pressed(pane, 'about-open')
  await clock.advance(100)
  await $.ui.mount({ ...LIST, requestId: 'about', props: { ...LIST.props, title: 'About', bodyColumns: 80 }, surface: 'desktop' } as never)
  await clock.advance(500)
  const asked = redraws
  await clock.advance(20_000)
  expect(redraws).toBe(asked)
})

test('a tab left open as the mod loads, after an update or a reload, is drawn again if the app does not ask for it, and the log names the chat', async ($, on) => {
  const live = [{ id: 'codopus', isShown: false, isPlaced: false }, { id: 'progress', isShown: false, isPlaced: false }]
  const { clock, files } = world(on, { live })
  let redraws = 0
  on('ui.invalidate', () => ((redraws += 1), { value: undefined }) as never)
  await $.session.start(start)
  await clock.advance(500)
  const before = redraws
  await clock.advance(2_000)
  expect(redraws).toBeGreaterThan(before)
  // Four times at most, while nothing asks for it: a tab behind the others is never asked for
  await clock.advance(60_000)
  expect(redraws - before).toBeLessThanOrEqual(4)
  // The app asks only the chat it shows: the line names this one, so a chat in sight left unasked can be told from those out of sight
  expect(await until(async () => (files.get(`${MEMORY}/log.md`) ?? '').match(/tab [^\n]* not asked for in 40s after this code loaded in chat engine-id: drawn again/)?.[0])).toBeDefined()
})

test("a Details tab too big for the app is drawn with less in it, its ended commands folded; one too big even so says so, with the way back", async ($, on) => {
  const { files, clock, opened } = world(on)
  await $.session.start(start)
  const runs = (owner: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `${owner}-r${i}`, what: `Check fix ${i} of ${owner}`, cmd: 'npm test', at: NOW - 600_000 + i, endedAt: NOW - 500_000 + i, how: i % 5 ? 'finished' : 'failed', kind: 'script', named: { why: 'Disk is full, so the build could not write its files' } }))
  const card = (items: { text: string; state: string }[]) => ({ id: 'b1', parentId: '', isFork: false, tokens: 0, model: 'claude-opus-5-5', title: 'Fix the security findings one by one', words: 'fix them', items, entries: [{ at: NOW, kind: 'note', text: 'Fixing S12.' }], answer: '', startedAt: NOW - 3_600_000, endedAt: 0, status: 'working', endedRuns: runs('b1', 20) })
  const helpers = Array.from({ length: 30 }, (_, n) => ({ id: `h${n}`, parentId: 'b1', isFork: false, tokens: 0, title: `Build fix S${n}`, words: '', items: [], entries: [], answer: 'Done.', startedAt: NOW - 3_000_000 + n, endedAt: NOW - 1_000_000, status: 'done', endedRuns: runs(`h${n}`, 9) }))
  const share = (items: { text: string; state: string }[]) => async () => files.set(`${MEMORY}/live/chat-b.json`, JSON.stringify({ chat: 'chat-b', title: 'Security fixes', folder: '/repo/codopus', host: '', at: NOW + 10_000, cards: [card(items)], helpers }))
  const line = (one: object) => JSON.stringify(one)
  files.set(
    `${HOME}/.claude/projects/-repo-codopus/chat-b/subagents/agent-b1.jsonl`,
    [
      line({ type: 'user', message: { role: 'user', content: 'fix them' } }),
      ...Array.from({ length: 200 }, (_, n) => [
        line({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: `Fix S${n} is merged and its checks pass.` }, { type: 'tool_use', id: `tu${n}`, name: 'Bash', input: { command: 'npm test', description: `Test fix S${n}` } }] } }),
        line({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: `tu${n}`, content: 'ok' }] } }),
      ]).flat(),
    ].join('\n'),
  )
  await share([{ text: 'Fix S12', state: 'doing' }])()
  await clock.advance(5000)
  const list = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  const id = (await until(async () => (await list.findAll({ type: 'Button' })).find(b => (b.key ?? '').startsWith('open-r-'))?.key))?.replace(/^open-/, '').replace(/-\d+$/, '') ?? ''
  const tab = await $.ui.mount({ ...LIST, requestId: `work-${id}`, props: { ...LIST.props, bodyColumns: 74 }, surface: 'desktop' } as never)
  const labels = async () => [...(await tab.findAll({ type: 'Text' })).map(t => t.text ?? ''), ...(await tab.findAll({ type: 'Button' })).map(b => String(b.props.label))]
  // Drawn whole, it is far past the app's limits: drawn with less in it, its title, helpers, commands and conversation all there
  expect(await until(async () => ((await labels()).some(text => /^Fix S199 is merged/.test(text)) || (await tab.findAll({ type: 'Markdown' })).some(m => /^Fix S199 is merged/.test(String(m.props.text))) ? true : undefined))).toBe(true)
  const size = appDraws(await tab.drawn())
  expect(size).toMatchObject({ isDrawn: true })
  const shown = await labels()
  expect(shown).toContain('Fix the security findings one by one')
  expect(shown).toContain('Helpers and commands')
  expect(shown).toContain('Conversation')
  // Each group of ended commands is one row that opens on a press
  expect(shown.filter(text => /^\d+ commands ended.* · show$/.test(text)).length).toBe(31)
  const endedRows = async () => (await tab.findAll({ type: 'Button' })).filter(b => (b.key ?? '').startsWith('ended-open-')).length
  expect(await endedRows()).toBe(0)
  await tab.press({ key: (await tab.findAll({ type: 'Button' })).find(b => /^open-ended-group-.*h3-\d+$/.test(b.key ?? ''))?.key ?? 'ended-group-h3' })
  expect(await until(async () => ((await endedRows()) === 9 ? true : undefined))).toBe(true)
  expect(appDraws(await tab.drawn()).isDrawn).toBe(true)
  expect(await until(async () => (files.get(`${MEMORY}/log.md`) ?? '').match(/tab work-[^\n]* drawn with less in it/)?.[0])).toBeDefined()
  // Too big even with the least in it: never a drawing the app throws away, but what happened in plain words and the way back
  // (its to-dos are one row until pressed, so it is their list, opened, that is past what the app draws)
  await pressed(tab, 'todos-0')
  await share(Array.from({ length: 2500 }, (_, n) => ({ text: `Check finding ${n}`, state: 'open' })))()
  await clock.advance(6000)
  expect(await until(async () => (await tab.find({ type: 'Text', text: "Codopus couldn't show this tab" })) ?? undefined)).toBeDefined()
  // (the log says by how much, each count beside its limit, and how wide the pane was)
  expect(await until(async () => (files.get(`${MEMORY}/log.md`) ?? '').match(/tab work-\S+ not given: its drawing is past what the app draws \(\d+ of 1800 parts, \d+ of 230000 characters, \d+ of 30 deep, 74 columns wide\)/)?.[0])).toBeDefined()
  expect(appDraws(await tab.drawn()).isDrawn).toBe(true)
  // (and Refresh, which puts the panel back as it first opens)
  expect((await keyed(tab, 'too-big-refresh'))?.props.label).toBe('Refresh')
  const before = opened.length
  await pressed(tab, 'too-big-back')
  expect(await until(async () => (opened.slice(before).includes(LIST.requestId) ? true : undefined))).toBe(true)
  await tab.unmount()
  await list.unmount()
})

// Pressing in the panel closes and opens it again to let go of the keys, which puts it last: it ended on the right of Stats
test('the Codopus tab stays first whichever tabs are opened, closed and opened again after it', async ($, on) => {
  const live = [{ id: 'codopus', isShown: true, isPlaced: true, isFocused: true }]
  const { clock } = world(on, { live })
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  const order = async () => live.map(one => one.id)
  await pressed(pane, 'progress-open')
  await clock.advance(500)
  expect((await order())[0]).toBe('codopus')
  await pressed(pane, 'about-open')
  await clock.advance(500)
  expect(await order()).toEqual(['codopus', 'progress', 'about'])
  // Closed, and the panel pressed in again, whichever way round
  live.splice(0, live.length, ...live.filter(one => one.id !== 'progress'))
  live[0]!.isFocused = true
  await pressed(pane, 'progress-open')
  await clock.advance(500)
  expect((await order())[0]).toBe('codopus')
  expect(await order()).toContain('progress')
})

// Every press on a chat closed and opened each open tab again: the row of tabs jumped and the page blinked (11 Dec)
test('a tab opened from the panel comes forward with no tab closed, where the app shows the tab asked for', async ($, on) => {
  const live = [{ id: 'codopus', isShown: true, isPlaced: true, isFocused: true }]
  const { clock, closed } = world(on, { live, raises: true })
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  for (const key of ['progress-open', 'about-open', 'progress-open']) {
    // Each press is made in the panel, which then holds the keyboard
    for (const one of live) one.isFocused = one.id === 'codopus'
    await pressed(pane, key)
    await clock.advance(500)
  }
  expect(closed.filter(id => live.some(one => one.id === id))).toEqual([])
  expect(live.map(one => one.id)).toEqual(['codopus', 'progress', 'about'])
  expect(live.find(one => one.isShown)?.id).toBe('progress')
  await pane.unmount()
})

// The list near the app's limit: a pane as wide as the window put a few thousand more characters into the same cards, and the whole
// list said only that it couldn't show this tab, then came back once narrowed (21-22 Nov, a chat with 10 open cards and 24 helpers).
// Here 10 tasks, each with a question, 2 commands and 2 helpers with one each: beside the chat about 224,000 characters as the panel
// counts them, as wide as the window about 234,000, past its 230,000 (22 Nov)
test('the list too big for the app at a wide pane is drawn with less in it, every card still there, and the log says by how much', async ($, on) => {
  const agents: Record<string, string> = {}
  const kinds: Record<string, string> = {}
  const parents: Record<string, string> = {}
  const { clock, files } = world(on, { agents, kinds, parents, jobs: { output: () => 'Rendering frame 12 of 400 for the long video of the head turning slowly from the left side\n', wroteAt: () => NOW } })
  await $.session.start(start)
  const more = (n: number) => 'and checks each measured point against the scan again '.repeat(n)
  const said = (what: string, n: number) => `${what} ${n}: ${'I am comparing every measurement of the nose with the scan, writing down where each one differs, and fixing them one by one before the next check runs. '.repeat(6)}`
  const titles: string[] = []
  let id = 0
  let use = 0
  for (let t = 1; t <= 10; t += 1) {
    const me = `a${(id += 1)}`
    kinds[me] = 'general-purpose'
    titles.push(`Task number ${t} with a fairly long title that says what it does in plain words ${more(25)}`.trim())
    await $.prompt.submit({ text: `job ${t}`, wait: false, origin: composer })
    await $.agent.spawn({ ...spawn, description: titles[t - 1], prompt: `job ${t}` } as never)
    const call = (agentId: string, tool: string, input: Record<string, unknown>) => $.tool.call({ tool, tool_use_id: `u${(use += 1)}`, agentId, ...input } as never)
    for (let i = 0; i < 8; i += 1) await call(me, 'mcp__codopus__todo', { item: `Step ${i} of task ${t}, which does one part of the whole job carefully`, state: i < 3 ? 'done' : i === 3 ? 'doing' : 'open' })
    await call(me, 'mcp__codopus__note', { text: said('Note', t) })
    for (let c = 0; c < 2; c += 1) await call(me, 'Bash', { command: `python3 render.py --part ${c}`, description: `Render part ${c} of the long video for task ${t} with every frame at full size, then compare each frame with the one before it and write down which ones changed ${more(5)}`, run_in_background: true })
    for (let h = 0; h < 2; h += 1) {
      const kid = `a${(id += 1)}`
      kinds[kid] = 'general-purpose'
      parents[kid] = me
      await $.agent.spawn({ subagentType: 'general-purpose', background: true, description: `Helper ${h} of task ${t} that measures a part of the head carefully, writes every number down and compares each one with the scan from last week ${more(5)}`, prompt: 'go', parentAgentId: me } as never)
      await call(kid, 'mcp__codopus__note', { text: said('Helper note', h) })
      await call(kid, 'Bash', { command: 'python3 measure.py', description: `Measure part ${h} of the head for task ${t} at full detail, every point of it, against the scan from last week and the one before ${more(5)}`, run_in_background: true })
    }
    await call(me, 'mcp__codopus__ask', { text: `${said('Question', t)} May I go on?`, details: more(30).slice(0, 1450), choices: ['Go on', 'Stop here'] })
    await clock.advance(100)
  }
  await clock.advance(30_000)
  const shown = async (columns: number) => {
    const list = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: columns }, surface: 'desktop' } as never)
    const titled = async () => (await list.findAll({ type: 'Text' })).filter(one => titles.includes(String(one.text))).length
    await until(async () => ((await titled()) === 10 || (await list.find({ type: 'Text', text: "Codopus couldn't show this tab" })) ? true : undefined))
    const seen = { titles: await titled(), isTooBig: Boolean(await list.find({ type: 'Text', text: "Codopus couldn't show this tab" })), isDrawn: appDraws(await list.drawn()).isDrawn }
    await list.unmount()
    return seen
  }
  // As wide as the window and beside the chat: every card, within what the app draws, never the line that it couldn't
  // (the wide pane first, as this list needs less in it beside the chat too, and the log says only when that changes)
  expect(await shown(300)).toEqual({ titles: 10, isTooBig: false, isDrawn: true })
  expect(await shown(79)).toEqual({ titles: 10, isTooBig: false, isDrawn: true })
  // The log says how much less, and how big it was whole beside each limit, and how wide the pane was
  expect((files.get(`${MEMORY}/log.md`) ?? '').match(/tab codopus drawn with less in it \(\d of 3\) to fit what the app draws \(whole: \d+ of 1800 parts, \d+ of 230000 characters, \d+ of 30 deep, 300 columns wide\)/)?.[0]).toBeDefined()
})

test("Plans stand in the panel's own list under Planned, each with how far it has got; a plan and each task of it open in a tab of their own, every task of it has Start, a task goes from Planned through its card's stages to Done once the person marks it done, and no press puts a message in the chat", async ($, on) => {
  const { files, opened, submitted, clock } = world(on)
  const plan = { id: 'shop', title: 'Seed shop', about: `Seeds sold to every garden.\n\n${'First the checkout, then the bank. '.repeat(50).trim()}`, folder: '/repo', doc: '/repo/plan.md', phases: [{ name: 'Phase 1', about: 'People can pay.' }], items: [{ id: '1', text: 'Fit the checkout so that cards, receipts and refunds all work from the first day the shop opens', group: 'Phase 1', detail: 'Cards, receipts and refunds.', sections: ['4'] }, { id: '2', text: 'Open the bank account', group: 'Only you', you: true }] }
  files.set(`${MEMORY}/plans/shop.json`, JSON.stringify(plan))
  files.set('/repo/plan.md', '# Seed shop\n## 4. Checkout\nStripe takes the cards.\n## 5. Bank\nLater.')
  // Each phase is drawn once, in the order the plan names them, however its to-dos lie in the file (5 Dec: to-dos of Phase 1 added
  // at the end drew Phase 1 a second time, under Phase 3); one put off says Later, comes after the rest, and has no Start phase
  files.set(`${MEMORY}/plans/farm.json`, JSON.stringify({ id: 'farm', title: 'Farm', phases: [{ name: 'Sell', later: true }, { name: 'Sow' }, { name: 'Only you' }], items: [{ id: '1', text: 'Dig the beds', group: 'Sow' }, { id: '2', text: 'Open a stall', group: 'Sell' }, { id: '3', text: 'Build a till', group: 'Sell' }, { id: 'o1', text: 'Buy seeds', group: 'Only you', you: true }, { id: '4', text: 'Plant the seeds', group: 'Sow' }] }))
  const markdown = async (from = tab) => (await from.findAll({ type: 'Markdown' } as never)).map(one => String(one.props.text))
  const kept = (id = 'shop') => JSON.parse(files.get(`${MEMORY}/plans/${id}.json`) ?? '{}') as { title?: string; items: { id: string; text: string; task?: string; state?: string; done?: boolean; result?: string }[] }
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  // (no button in the header and no tab of their own: the plans are in the list under Planned, and nothing of them under All)
  expect(await keyed(pane, 'plans-open')).toBeUndefined()
  expect((await keyed(pane, 'tasks-planned'))?.props.label).toBe('Planned 2')
  expect(await keyed(pane, 'plan-row-shop')).toBeUndefined()
  await pressed(pane, 'tasks-planned')
  // (no title over the plans: the filter says what they are)
  expect(await pane.find({ type: 'Text', text: /^Plans/ })).toBeUndefined()
  expect(await until(async () => pane.find({ type: 'Text', text: '0 of 2 tasks done' }))).toBeDefined()
  // A plan opens by its name in a tab of its own, named after it, as a task's card does; the list stays where it was
  await pressed(pane, 'plan-row-shop')
  expect(await until(async () => (opened.includes('plan-shop') ? true : undefined))).toBe(true)
  const tab = await $.ui.mount({ ...LIST, requestId: 'plan-shop', props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  const shows = (text: string | RegExp) => until(async () => tab.find({ type: 'Text', text }))
  expect(await shows('People can pay.')).toBeDefined()
  expect(await keyed(pane, 'plan-row-shop')).toBeDefined()
  expect(await keyed(tab, 'plan-back')).toBeUndefined()
  // (each phase says what it achieves and how much of it is done)
  for (const text of ['Seed shop', 'Phase 1', 'People can pay.', '0 of 1', 'Only you']) expect(await shows(text)).toBeDefined()
  // A to-do's words are what opens it: a press on any of its lines, each a button as wide as the pane allows, whole together
  const lines = (await tab.findAll({ type: 'Button' })).filter(one => /^plan-todo-1-l\d+-/.test(one.key ?? '')).map(one => String(one.props.label))
  expect(lines.length).toBeGreaterThan(1)
  expect(lines.join(' ')).toBe('Fit the checkout so that cards, receipts and refunds all work from the first day the shop opens')
  expect(lines.every(line => line.length <= 44)).toBe(true)
  // The plan says its whole idea above its to-dos; a to-do opens in full, with the part of the plan's document it rests on, and the
  // whole document is a press away
  expect(await markdown()).toEqual(['Seeds sold to every garden.'])
  await pressed(tab, 'plan-about')
  expect(await until(async () => ((await markdown())[0]?.endsWith('then the bank.') ? true : undefined))).toBe(true)
  // (a task of the plan opens in a tab of its own too, with a question about it a press away)
  await pressed(tab, 'plan-todo-1-l1')
  expect(await until(async () => (opened.includes('plan-shop__1') ? true : undefined))).toBe(true)
  const one = await $.ui.mount({ ...LIST, requestId: 'plan-shop__1', props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  expect(await until(async () => one.find({ type: 'Text', text: '4. Checkout' }))).toBeDefined()
  expect(await markdown(one)).toEqual(['Cards, receipts and refunds.', 'Stripe takes the cards.'])
  expect((await keyed(one, 'plan-ask-1'))?.props.label).toBe('Ask about this task')
  await pressed(tab, 'plan-read')
  expect(await until(async () => ((await markdown())[0]?.includes('## 5. Bank') ? true : undefined))).toBe(true)
  await pressed(tab, 'plan-back')
  await until(async () => ((await markdown())[0]?.startsWith('Seeds sold to every garden.') ? true : undefined))
  // (no task is left for the person: one an older plan's file marks as theirs has Start too, and a task does it)
  expect(await keyed(tab, 'plan-start-2')).toBeDefined()
  expect(await tab.find({ type: 'Text', text: 'For you' })).toBeUndefined()
  await pressed(tab, 'plan-start-1')
  // Start begins the task itself, with the line the plan follows it by and nothing said in the chat, even where the app starts none
  // for the panel, as in this test world: the panel then says so for a moment, and Start stands again
  const asked = await until(async () => prompts.find(text => text.includes('this is your job: Fit the checkout so that cards')))
  expect(asked).toContain('Plan to-do: shop/1')
  expect(await until(async () => pane.find({ type: 'Text', text: /^“Fit the checkout so that cards.*” didn't start\. Press it again\.$/ }))).toBeDefined()
  expect(await until(async () => (kept().items.find(one => one.id === '1' && !('asked' in one)) ? keyed(tab, 'plan-start-1') : undefined))).toBeDefined()
  // (its task is the second this world numbers: the panel's own start, which the world answers nothing, was the first)
  await $.agent.spawn({ ...spawn, description: 'Fit the checkout', prompt: `Fit the checkout in /repo.\nPlan to-do: shop/1` } as never)
  expect(await until(async () => kept().items.find(one => one.task === 'a2'))).toMatchObject({ state: 'working' })
  // Among the cards the task stands under its plan's name and bar, which a plan with nothing up has not; the name opens the plan
  await pressed(pane, 'tasks-all')
  expect(await until(() => keyed(pane, 'plan-go-shop'))).toBeDefined()
  expect((await pane.findAll({ type: 'Box' })).filter(one => /^(plan-head-shop|todo-a2)$/.test(one.key ?? '')).map(one => one.key)).toEqual(['plan-head-shop', 'todo-a2'])
  opened.length = 0
  await pressed(pane, 'plan-go-shop')
  expect(await until(async () => (opened.includes('plan-shop') ? true : undefined))).toBe(true)
  await $.tool.call({ tool: 'SubagentHandback', tool_use_id: 'h1', agentId: 'a2', message: 'Fitted: the checkout takes cards and the receipt is sent.' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer', agentId: 'a2' } as never)
  await clock.advance(21_000)
  // Delivered is not yet done: the task's line says the first line of its result, and Mark as done makes it Done
  expect(await until(async () => kept().items.find(one => one.id === '1' && one.state === 'delivered'))).toMatchObject({ done: false, result: 'Fitted: the checkout takes cards and the receipt is sent.' })
  expect(await shows('0 of 2 tasks done · 1 delivered')).toBeDefined()
  // (delivered, its card stays in its plan among the cards, under the plan's line, and does not go to the top of the panel)
  await pressed(pane, 'tasks-all')
  expect(await until(async () => ((order => (order.length === 2 ? order : undefined))((await pane.findAll({ type: 'Box' })).filter(one => /^(plan-head-shop|todo-a2)$/.test(one.key ?? '')).map(one => one.key))))).toEqual(['plan-head-shop', 'todo-a2'])
  expect((await until(() => keyed(tab, 'plan-task-1')))?.props.label).toBe('Fitted: the checkout takes cards and the receipt is sent.')
  await pressed(tab, 'plan-done-1')
  expect(await until(async () => kept().items.find(one => one.id === '1' && one.done))).toBeDefined()
  expect(await shows('1 of 2 tasks done')).toBeDefined()
  // The person ticks what they did themselves. No to-do is typed in: the plan is talked over with Claude in the box above the chat,
  // whose words start a task that changes the plan, with nothing said in the chat; the plan then says Claude is on it
  await pressed(tab, 'plan-tick-2')
  expect(await until(async () => kept().items.find(one => one.id === '2' && one.done))).toBeDefined()
  expect((await tab.findAll({ type: 'Input' })).length).toBe(0)
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  const box = async (id: string) => (await band.findAll({ type: 'Input' })).find(one => String(one.key).startsWith(`band-${id}-reply-plan-`))
  await pressed(tab, 'plan-talk')
  expect(await until(async () => band.find({ type: 'Text', text: '↳ About the plan “Seed shop”' }))).toBeDefined()
  await band.input({ key: (await until(() => box('shop')))?.key ?? '', text: 'Add refunds before the bank' })
  const talked = await until(async () => prompts.find(text => text.includes('"Add refunds before the bank"')))
  expect(talked).toContain('Plan to work on: shop')
  expect(talked).toContain(`${MEMORY}/plans/shop.json`)
  // (changed in place: a new to-do goes into its phase, never into a second phase of the same name added at the end)
  expect(talked).toContain('never into a second phase of the same name')
  await $.agent.spawn({ ...spawn, description: 'Work on the seed shop plan', prompt: `${talked}` } as never)
  expect(await until(async () => (kept() as { planner?: { state: string } }).planner)).toMatchObject({ state: 'working' })
  expect(await shows('Claude is on it · Working')).toBeDefined()
  // A question about one task, asked from its tab, names that task
  await pressed(one, 'plan-ask-1')
  expect(await until(async () => band.find({ type: 'Text', text: /^↳ About the task “Fit the checkout/ }))).toBeDefined()
  await band.input({ key: (await until(() => box('shop/1')))?.key ?? '', text: 'Which cards does it take?' })
  const about = await until(async () => prompts.find(text => text.includes('Which cards does it take?')))
  expect(about).toContain('the task 1, "Fit the checkout')
  expect(about).toContain('Plan to work on: shop')
  // A new plan the same way: said in the box, never named by hand
  await pressed(pane, 'tasks-planned')
  await pressed(pane, 'plan-new')
  expect(await until(async () => band.find({ type: 'Text', text: '↳ A new plan' }))).toBeDefined()
  await band.input({ key: (await until(() => box('plans-new')))?.key ?? '', text: 'Garden beds for spring' })
  expect(await until(async () => prompts.find(text => text.includes('wants a new plan, said in the panel: "Garden beds for spring"')))).toContain('Plan to work on: plans-new')
  expect(submitted.filter(text => /Plan to (?:do|work on):|in the panel/.test(text))).toEqual([])
  const farm = await $.ui.mount({ ...LIST, requestId: 'plan-farm', props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  const heads = async () => (await farm.findAll({ type: 'Text' })).map(one => String(one.props.children ?? one.text ?? '')).filter(text => ['Sow', 'Sell', 'Only you', 'Later'].includes(text))
  expect(await until(async () => ((found => (found.length ? found : undefined))(await heads())))).toEqual(['Sow', 'Only you', 'Sell', 'Later'])
  const keys = (await farm.findAll({ type: 'Button' })).map(one => one.key ?? '')
  expect(keys.filter(key => /^plan-todo-\d-l0-/.test(key)).map(key => key.split('-')[2])).toEqual(['1', '4', '2', '3'])
  expect(keys.filter(key => key.startsWith('plan-many-farm-')).map(key => key.split('-')[4])).toEqual(['0'])
  // A plan is marked done in one press and kept: it says so, Planned counts it no more, and it stands at the foot of the plans
  // under Done, a press on it opening it; Reopen brings it back among them (9 Dec: a finished plan could only be removed)
  expect((await keyed(tab, 'plan-finish'))?.props.label).toBe('Mark as done')
  await pressed(tab, 'plan-finish')
  expect(await until(async () => ((kept() as { done?: boolean }).done ? true : undefined))).toBe(true)
  expect(await shows('✓ Done')).toBeDefined()
  expect(await until(async () => ((b => (b?.props.label === 'Planned 1' ? b : undefined))(await keyed(pane, 'tasks-planned'))))).toBeDefined()
  expect(await until(async () => ((await pane.findAll({ type: 'Box' })).some(one => one.key === 'plans-done-shop') ? true : undefined))).toBe(true)
  opened.length = 0
  await pressed(pane, 'plan-row-shop')
  expect(await until(async () => (opened.includes('plan-shop') ? true : undefined))).toBe(true)
  expect((await until(() => keyed(tab, 'plan-finish')))?.props.label).toBe('Reopen')
  await pressed(tab, 'plan-finish')
  expect(await until(async () => ((kept() as { done?: boolean }).done === false ? true : undefined))).toBe(true)
  expect(await until(async () => ((b => (b?.props.label === 'Planned 2' ? b : undefined))(await keyed(pane, 'tasks-planned'))))).toBeDefined()
  expect(kept().items.length).toBe(2)
})

parked("Talk on a plan, a phase of it, a task of it and in the bar opens the talking window over the chat at once, about what it stood beside, with nothing said in the chat; a meeting asked for in the chat opens it too; and what is said aloud there comes into the chat as the person's own message, whose reply the voice says back", async ($, on) => {
  const { files, opened, submitted, own, hear, clock } = world(on)
  const plan = { id: 'shop', title: 'Seed shop', folder: '/repo', phases: [{ name: 'Phase 1', about: 'People can pay.' }], items: [{ id: '1', text: 'Fit the checkout', group: 'Phase 1', task: 'a9', chat: 'other', state: 'delivered' }, { id: '2', text: 'Send the receipts', group: 'Phase 1' }] }
  files.set(`${MEMORY}/plans/shop.json`, JSON.stringify(plan))
  await $.session.start(start)
  const tab = await $.ui.mount({ ...LIST, requestId: 'plan-shop', props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  await clock.advance(1000)
  // Talk stands beside Talk about this plan, beside Start phase on each phase, and in the bar above the chat with nothing at work
  expect((await until(() => keyed(tab, 'plan-meet-plan')))?.props.label).toBe('🎙 Talk')
  expect((await keyed(tab, 'plan-meet-group-0'))?.props.label).toBe('🎙 Talk')
  expect((await until(() => keyed(band, 'band-talk')))?.props.label).toBe('🎙 Talk')
  // (each window the mod opened, by its folder's name and what it was opened with)
  const windows = () => own.filter(argv => String(argv[0]).endsWith('/bin/meet') && argv[1] === 'open').map(argv => [String(argv[2]).replace(/^.*\/meetings\/\d{4}-\d\d-\d\d-/, ''), ...argv.slice(3, 4)])
  const aboutOf = (name: string) => JSON.parse([...files.entries()].find(([path]) => new RegExp(`/meetings/\\d{4}-\\d\\d-\\d\\d-${name}/about\\.json$`).test(path))?.[1] ?? '{}')
  const ended = async () => (await pressed(band, 'band-talk-end'), ['ended', await until(async () => ((await keyed(band, 'band-talk')) ? true : undefined))])
  // The press opens the window at once, about the plan, and the plan says it is talking in Talk's place; the bar, that a talk is on
  await pressed(tab, 'plan-meet-plan')
  expect(await until(async () => (windows().length === 1 ? windows() : undefined))).toEqual([['seed-shop', '--talk']])
  expect(aboutOf('seed-shop')).toEqual({ kind: 'plan', about: 'shop', title: 'Seed shop', plan: `${MEMORY}/plans/shop.json` })
  expect(await until(async () => tab.find({ type: 'Text', text: '● Talking' }))).toBeDefined()
  expect(await until(async () => band.find({ type: 'Text', text: '● Talking' }))).toBeDefined()
  // (pressed again while it is open, beside another thing, its window comes to the front and opens no second one)
  await pressed(tab, 'plan-meet-group-0')
  expect(['joined', await until(async () => (own.some(argv => argv[1] === 'join') ? true : undefined))]).toEqual(['joined', true])
  expect(windows()).toHaveLength(1)
  // What is said aloud goes into the chat as the person's message, with what the talk is about; the turn's reply goes back to the
  // voice, its gist only, under the id it was handed over with
  hear({ kind: 'question', id: 'd1', said: 'What is left on this plan?', text: 'You: What is left on this plan?' })
  // (they go into the chat from the bar's next drawing, a hook of the mod's own)
  await clock.advance(1000)
  expect(['into the chat', await until(async () => (submitted.includes('What is left on this plan?') ? true : undefined))]).toEqual(['into the chat', true])
  // (as the app gives that message to the mod's own hooks, the person's: the chat is told it was said aloud, with what the talk is
  // about, and it is kept with the person's words)
  const heard = await $.prompt.submit({ text: 'What is left on this plan?', wait: false, origin: composer } as never)
  expect(heard.context?.join('\n')).toMatch(/said this aloud, in the talking window over this chat/)
  expect(heard.context?.join('\n')).toContain('It is about the phase “Phase 1” (shop/Phase 1).')
  expect(files.get(`${MEMORY}/words/engine-id.said.md`)).toMatch(/\(said aloud in a talk\)\nWhat is left on this plan\?/)
  await $.turn.start({ text: 'What is left on this plan?', turnId: 'talk-1' })
  await $.turn.complete({ answer: 'Only **the receipts** are left; I started them.\n\n- Send the receipts\n\n/repo/plan.md', durationMs: 1, isAborted: false, turnId: 'talk-1', reason: 'answer' } as never)
  expect(await until(async () => own.find(argv => argv[1] === 'say')?.slice(3))).toEqual(['--to', 'd1', 'Only the receipts are left; I started them.'])
  // End talk ends it; the next Talk, in the bar, just starts a new one, about nothing in particular
  expect(await ended()).toEqual(['ended', true])
  await pressed(band, 'band-talk')
  expect(await until(async () => (windows().length === 2 ? windows()[1] : undefined))).toEqual(['talk', '--talk'])
  expect(await ended()).toEqual(['ended', true])
  // On a task of the plan, beside Ask about this task
  await pressed(tab, 'plan-todo-2-l0')
  expect(await until(async () => (opened.includes('plan-shop__2') ? true : undefined))).toBe(true)
  const one = await $.ui.mount({ ...LIST, requestId: 'plan-shop__2', props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  await pressed(one, 'plan-meet-todo-2')
  expect(await until(async () => (windows().length === 3 ? windows()[2] : undefined))).toEqual(['send-the-receipts', '--talk'])
  expect(aboutOf('send-the-receipts')).toMatchObject({ kind: 'todo', about: 'shop/2' })
  expect(await ended()).toEqual(['ended', true])
  // Typed in the chat, "meet about the to-do" opens it about the task whose tab was opened last, and an idea about the idea; the chat
  // is told the window is open, and nothing is submitted for it
  for (const [typed, name] of [['meet about the to-do', 'send-the-receipts'], ["Let's have a meeting about a garden shop", 'a-garden-shop']]) {
    const was = submitted.length
    const r = await $.prompt.submit({ text: typed ?? '', wait: false, origin: composer })
    expect(r.context?.join('\n')).toMatch(/Codopus opened the talking window over this chat/)
    expect(windows().at(-1)?.[0]).toMatch(new RegExp(`^${name}`))
    expect(submitted.slice(was).filter(text => !text.startsWith('From Codopus'))).toEqual([])
    expect(await ended()).toEqual(['ended', true])
  }
  // A message that only mentions a meeting opens none
  expect((await $.prompt.submit({ text: 'how did the meeting about pricing go?', wait: false, origin: composer })).context?.join('\n')).not.toMatch(/talking window/)
})

test("Feedback opens its own tab: what you type goes with Gather evidence to a task that reads the memory folder, shown working, whose report waits there word for word, taken out of as anonymized; Submit sends exactly that with the setup, and Don't gather evidence sends your words alone", async ($, on) => {
  const { files, boarded } = world(on)
  files.set(`${MEMORY}/index.md`, '# Topics\n\n- Shop | /Users/sam/acme-shop |  | done | x\n')
  await $.session.start(start)
  const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  await pressed(pane, 'feedback-open')
  const tab = await $.ui.mount({ ...LIST, requestId: 'feedback', props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  expect(await until(async () => tab.find({ type: 'Text', text: "What don't you like in Codopus?" }))).toBeDefined()
  // (nothing opens above the chat)
  expect((await band.findAll({ type: 'Input' })).length).toBe(0)
  const field = async () => (await tab.findAll({ type: 'Input' })).find(one => String(one.key).startsWith('feedback-words-'))
  await tab.input({ key: (await until(field))?.key ?? '', text: 'My acme-shop tasks stop' })
  await pressed(tab, 'feedback-gather')
  const told = await until(async () => prompts.find(text => text.includes('pressed Gather evidence')))
  const id = /Feedback to write: (fb-[a-z0-9]+)/.exec(told ?? '')?.[1] ?? ''
  expect(told).toContain('"My acme-shop tasks stop"')
  expect(told).toContain(`all in ${MEMORY}`)
  expect(await until(async () => tab.find({ type: 'Text', text: 'Gathering evidence' }))).toBeDefined()
  // The task hands its report to Codopus: nothing is sent, and the tab shows every word, with names and paths taken out
  files.set('/scratch/feedback.md', '# Stops\nIn /Users/sam/acme-shop/a.ts the acme-shop task stops.')
  const shown = (await $.tool.call({ tool: 'mcp__codopus__feedback', tool_use_id: 'f1', agentId: 'a1', id, file: '/scratch/feedback.md' } as never)) as { result?: string }
  expect(shown.result).toContain('Nothing is sent until')
  expect(boarded.filter(one => one.fn === 'feedback')).toEqual([])
  expect(await until(async () => tab.find({ type: 'Text', text: '# Stops\nIn <path> the <name> task stops.' }))).toBeDefined()
  expect(await tab.find({ type: 'Text', text: 'My <name> tasks stop' })).toBeDefined()
  files.set('board:feedback', '{"ok":true}\n200')
  await pressed(tab, `feedback-send-${id}`)
  const sent = await until(async () => boarded.find(one => one.fn === 'feedback'))
  expect(sent?.body).toMatchObject({ mode: 'anonymized', problem: 'My <name> tasks stop', report: '# Stops\nIn <path> the <name> task stops.' })
  expect(String(sent?.body.setup)).toMatch(/^Codopus .* · Claude Code .* · the Claude app$/)
  expect(await until(async () => tab.find({ type: 'Text', text: /^✓ Sent .* with evidence/ }))).toBeDefined()
  // Don't gather evidence: no task, and Submit feedback sends the words alone
  await tab.input({ key: (await until(field))?.key ?? '', text: 'Too many buttons' })
  await pressed(tab, 'feedback-plain')
  expect(await until(async () => tab.find({ type: 'Text', text: 'Ready to submit' }))).toBeDefined()
  expect(prompts.filter(text => text.includes('Too many buttons'))).toEqual([])
  const plain = await until(async () => (await tab.findAll({ type: 'Button' })).find(one => one.props.label === 'Submit feedback'))
  await tab.press({ key: plain?.key ?? '' })
  expect(await until(async () => boarded.find(one => one.fn === 'feedback' && one.body.problem === 'Too many buttons'))).toMatchObject({ body: { report: '' } })
})
