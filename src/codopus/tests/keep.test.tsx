// The chat's process: what is at work is recorded beside it, a card found at work after the process was replaced says the app
// closed while it worked, and the watcher that brings Codopus back

const LEDGER = `${MEMORY}/ledger/engine-id`
const KEEP_NOW = 1_700_000_000_000

test("every task is written to the chat's ledger as it changes, with the chat's folder and process: its title, state, to-dos, last note, worktree and branch, the instructions it was started with and its saved transcript; a delivered task stays in it until it is marked done; no keeper is started, whatever runs the chat", SLOW, async ($, on) => {
  // (a chat run from another Mac, which once started a keeper)
  const { files, clock } = world(on, { env: { CLAUDE_SSH_DAEMON_CHILD: '1' } })
  await $.session.start(start)
  await $.prompt.submit({ text: 'solve the cameras', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Solve the cameras', prompt: 'Solve the cameras with the new rig: Sam wants all 158 frames placed.' } as never)
  await $.tool.call({ tool: 'mcp__codopus__todo', tool_use_id: 'd1', agentId: 'a1', item: 'Place the frames', state: 'doing' } as never)
  await $.tool.call({ tool: 'mcp__codopus__note', tool_use_id: 'n1', agentId: 'a1', text: 'I am placing frame 40 of 158.' } as never)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'w1', agentId: 'a1', command: 'cd /work/rig && git worktree add -b cams ../rig-cams origin/main' } as never)
  type Kept = { chat?: string; folder?: string; pid?: string; tasks?: { id: string; title: string; state: string; note: string; transcript: string; card: { items: { text: string }[]; worktree?: string; branch?: string } }[] }
  const kept = () => JSON.parse(files.get(`${LEDGER}.json`) ?? '{}') as Kept
  const task = await until(async () => kept().tasks?.find(one => one.id === 'a1'))
  expect([kept().chat, kept().folder, kept().pid]).toEqual(['engine-id', '/repo', '4242'])
  expect(task).toMatchObject({ title: 'Solve the cameras', state: 'working', note: 'I am placing frame 40 of 158.', transcript: `${HOME}/.claude/projects/-repo/engine-id/subagents/agent-a1.jsonl`, card: { items: [{ text: 'Place the frames' }], worktree: '/work/rig-cams', branch: 'cams' } })
  // (the instructions as the chat wrote them, before the rules every task is given)
  expect(files.get(`${LEDGER}/a1.brief.md`)).toBe('Solve the cameras with the new rig: Sam wants all 158 frames placed.')
  // It hands in its result, its to-do ticked: delivered, and still in the ledger for the person to look at
  await $.tool.call({ tool: 'mcp__codopus__todo', tool_use_id: 'd2', agentId: 'a1', item: 'Place the frames', state: 'done' } as never)
  await $.tool.call({ tool: 'SubagentHandback', tool_use_id: 'h1', agentId: 'a1', message: 'Solved: all 158 frames placed, and the report is written with every number.\n\nReport added: https://os.example.com/reports/9' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer', agentId: 'a1' } as never)
  await clock.advance(21_000)
  expect(await until(async () => kept().tasks?.find(one => one.id === 'a1' && one.state === 'delivered'))).toBeDefined()
  // with what it made, as its Details listed it (a card names no files since 9 Dec), so a load draws them whole at once: left out,
  // each one's files came one at a time after a load as they were listed again, and the panel came together bit by bit (6 Dec)
  const list = await $.ui.mount({ ...LIST, requestId: 'work-a1', surface: 'desktop' } as never)
  const made = () => (kept().tasks?.find(one => one.id === 'a1')?.card as { made?: { made: { path: string }[] } } | undefined)?.made?.made.map(one => one.path)
  expect(await until(async () => made()?.length ? made() : undefined)).toEqual(['https://os.example.com/reports/9'])
  await list.unmount()
  expect(files.get(`${MEMORY}/log.md`) ?? '').not.toContain('keeper')
  expect([...files.keys()].filter(path => /\/keep\/engine-id\.(state|handover)$/.test(path))).toEqual([])
})

test('each chat beats for the watcher that brings Codopus back from the start of its load, naming its process, the key its copy has in the settings, the settings file and its load, and starts the watcher', async ($, on) => {
  const { files, clock } = world(on)
  // This copy is loaded from a marketplace that is a folder on this Mac, as Codopus's own checkout: its key is that marketplace's
  files.set(`${HOME}/.claude/plugins/known_marketplaces.json`, JSON.stringify({ other: { installLocation: '/elsewhere' }, mine: { installLocation: PLUGIN.replace(/\/mods\/codopus$/, '') } }))
  const beat = `${MEMORY}/keep/engine-id.beat`
  // The beat is written before the rest of the start (here, the index a first start writes): a busy Mac took over a minute to reach
  // the end of a start, and the watcher took each fresh load for one switched off and loaded it again (27 Nov)
  files.delete(`${MEMORY}/index.md`)
  await $.session.start(start)
  const order = [...files.keys()]
  expect(order.indexOf(beat)).toBeGreaterThan(-1)
  expect(order.indexOf(beat)).toBeLessThan(order.indexOf(`${MEMORY}/index.md`))
  // (the load, so the watcher tells a load that beats again after its change, never off, from one that came back)
  // (on a line of its own, so a watcher of an older version still reads the first as before)
  const [first, load, ...rest] = (files.get(beat) ?? '').split('\n')
  expect(first).toBe(`4242\tcodopus@mine\t${HOME}/.claude/settings.json`)
  expect(load).toMatch(/^\d{15}-[a-z0-9]+$/)
  expect(rest).toEqual([''])
  expect(files.get(`${MEMORY}/log.md`)).not.toContain('was not started')
  files.set(beat, 'old')
  await clock.advance(3_000)
  expect(files.get(beat)).toContain('4242')
})

test("each chat's start gives its tasks the hour's prompt cache in the person's own Claude Code settings, every other key as it was; a value of theirs, or a file that is not a plain JSON object, stays as it is", async ($, on) => {
  const { files } = world(on)
  const settings = `${HOME}/.claude/settings.json`
  const theirs = { model: 'opus', env: { SOME_SETTING: '1' }, permissions: { allow: ['Bash(ls:*)'] }, enabledPlugins: { 'codopus@codopus': true }, statusLine: { text: 'café' } }
  files.set(settings, JSON.stringify(theirs))
  await $.session.start(start)
  expect(files.get(settings)).toBe(`${JSON.stringify({ ...theirs, subagentPromptCacheTtl: '1h' }, null, 2)}\n`)
  // (5 minutes chosen by the person, a file cut off half way, a number JavaScript would change, and a list)
  for (const text of [JSON.stringify({ ...theirs, subagentPromptCacheTtl: '5m' }), '{ "model": "opus", ', '{ "id": 12345678901234567 }', '[]']) {
    files.set(settings, text)
    await $.session.start(start)
    expect(files.get(settings)).toBe(text)
  }
  // A Mac with no settings file yet has one with only this
  files.delete(settings)
  await $.session.start(start)
  expect(JSON.parse(files.get(settings) ?? '{}')).toEqual({ subagentPromptCacheTtl: '1h' })
})

test("after the chat's process was replaced, as when the app quits or drops the chat, every task comes back from the ledger: one that was at work, or stopped by no one as the process ended, is Interrupted, never done, its edge orange even while it acted on a reply, and goes on by itself in its own run from the end of the chat's next turn, unless it went on so less than half an hour before, when it waits for Carry on; one that only waited on its question still waits, its buttons on it, and its answer goes to that same task; delivered and stopped by the person stay so; what Claude Code runs again stays at work; the chat is told nothing, and a reload in the same process cuts nothing; one that takes a step, however it was started, is at work again; Carry on shows the card at work from the press, before its message has gone, and leaves the other cards' Carry on as they were", SLOW, async ($, on) => {
  // a8 is run again by Claude Code itself in the new process; a9's run went with the old one. a7's message from the press goes
  // out only once the test lets it (`sent`), as on a Mac under load
  let sent = () => undefined as void
  let isSlow = false
  const going = new Promise<void>(done => (sent = done))
  const { files, clock, resumed, submitted } = world(on, { agents: { a8: 'running' }, ended: new Set(['a9']), slow: what => (isSlow && what === 'send a7' ? going : undefined) })
  const at = KEEP_NOW - 600_000
  const card = (id: string, title: string, more: object = {}) => ({ id, parentId: '', isFork: false, tokens: 0, title, words: '', items: [], entries: [], answer: '', startedAt: at - 60_000, endedAt: 0, status: 'working', model: 'claude-opus-5-5', ...more })
  const cards = [
    card('a7', 'Solve the cameras', { items: [{ text: 'Place the frames', state: 'done' }, { text: 'Write the report', state: 'doing' }], entries: [{ at, kind: 'note', text: 'I am writing the report.' }], worktree: '/work/rig-cams', branch: 'cams' }),
    card('a8', 'Train the splats'),
    card('a9', 'Clean the frames', { ask: { text: 'May I delete the 12 old frames?', choices: ['Delete them', 'Keep them'], from: 'a9', at } }),
    // (cut off before, then answered in words, which carries it on)
    card('a3', 'Sort the takes', { status: 'failed', why: 'The app closed while it worked', endedAt: at, up: true, ask: { text: 'Which take first?', from: 'a3', at, replied: { text: 'the best one', at, isWaking: true } } }),
    card('a5', 'Check the totals', { status: 'done', endedAt: at, up: true, reportAt: at, answer: 'March adds up.' }),
    card('a6', 'Draw the chart', { status: 'stopped', endedAt: at, up: true, byYou: { at } }),
    // (stopped by no one, as the app's quit stops every task, as the process ended)
    card('a4', 'Fit the ears', { status: 'stopped', endedAt: at - 1000, up: true, stoppedUnasked: true }),
  ]
  const lastProcess = (pid: string) => files.set(`${LEDGER}.json`, JSON.stringify({ chat: 'engine-id', title: '', folder: '/repo', pid, savedAt: at, tasks: cards.map(one => ({ id: one.id, title: one.title, state: '', note: '', transcript: '', card: one })) }))
  files.set(`${LEDGER}/a7.brief.md`, 'Solve the cameras with the new rig: all 158 frames placed.')
  const lines = async () => {
    const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
    const texts = (await pane.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
    const buttons = (await pane.findAll({ type: 'Button' })).map(one => String(one.props.label ?? ''))
    await pane.unmount()
    return { cut: texts.filter(text => text.startsWith('⏸ Interrupted')).length, said: texts, carry: buttons.filter(label => label === 'Carry on').length, again: buttons.filter(label => label === 'Start again').length }
  }
  // The same process wrote it: a reload of the mod, which ends nothing
  lastProcess('4242')
  await $.session.start(start)
  await clock.advance(31_000)
  expect((await lines()).cut).toBe(0)
  // Another process wrote it and is gone: what was at work ended with it, and each card comes back whole
  lastProcess('3131')
  await $.session.start(start)
  const now = await until(async () => ((await lines()).cut === 3 ? await lines() : undefined))
  // (each says why, never a note of its own from before the close)
  expect(now?.said.filter(text => text.startsWith('⏸ Interrupted'))).toEqual(Array(3).fill('⏸ Interrupted · The app closed while it worked'))
  expect(now?.said).not.toContain(' · I am writing the report.')
  // (orange down its edge, a7, a3 and a4 alike)
  const look = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  expect((await look.findAll({ type: 'Box' })).filter(one => one.props.width === 1 && one.props.backgroundColor === '#F0703C').length).toBe(3)
  await look.unmount()
  // (a8, which Claude Code runs again, stays at work)
  expect(now?.said).toEqual(expect.arrayContaining(['Solve the cameras', 'Fit the ears', 'May I delete the 12 old frames?', '◐ Delivered', 'Stopped', '1 waiting · 1 working', ' · 1 delivered', ' · 3 interrupted', 'Opus 5.5 · 1 of 2 to-dos done · 11m 31s']))
  expect([now?.carry, now?.again, now?.said.some(text => text.startsWith('✓ Done'))]).toEqual([3, 1, false])
  expect(files.get(`${MEMORY}/log.md`)).toContain("the chat's process was replaced (3131 to 4242) while work was at work: a7, a4 ended with it")
  // Nothing goes before the chat's turn ends, and the chat is told to start nothing
  await clock.advance(91_000)
  expect([resumed, submitted.filter(line => /Carry on|again/.test(line))]).toEqual([[], []])
  // Loaded again in this process, the cards are as they were: cut off once, never a second time
  await $.session.start(start)
  await clock.advance(31_000)
  expect((await lines()).cut).toBe(3)

  // A cut-off task that takes a step, started again by anything (here no press of Codopus's), is at work again at that step,
  // before any tool call of its own
  for await (const _ of $.turn.step({ turnId: 'back', index: 0, model: 'm', messageCount: 2, agentId: 'a4' } as never)) void _
  expect(await until(async () => ((await lines()).cut === 2 ? true : undefined))).toBe(true)

  // The chat's turn ends: a7 goes on by itself in its own run, told the app's close stopped it; a4, at work again already, is
  // sent nothing, and a3, cut off before this process, waits for its answer as it did
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't9', reason: 'answer' } as never)
  expect(await until(async () => resumed.find(text => text.startsWith('a7: The Claude app closed while you worked')))).toContain('Codopus carries you on now that the chat is back: go on from where you stopped')
  expect(await until(async () => ((await lines()).cut === 1 ? true : undefined))).toBe(true)
  expect(resumed.filter(text => text.startsWith('a4: '))).toEqual([])
  let pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  expect(await keyed(pane, `carry-small-a7`)).toBeUndefined()
  expect(await until(async () => pane.find({ type: 'Text', text: /Write the report/ }))).toBeDefined()
  await pane.unmount()

  // The process is replaced again within half an hour: what went on so is cut off and waits for Carry on this time
  const ledgerNow = JSON.parse(files.get(`${LEDGER}.json`) ?? '{}') as object
  files.set(`${LEDGER}.json`, JSON.stringify({ ...ledgerNow, pid: '3131' }))
  await $.session.start(start)
  expect(await until(async () => ((await lines()).cut === 3 ? true : undefined))).toBe(true)
  expect(files.get(`${MEMORY}/log.md`)).toContain("left for the person's Carry on: a7, a4")
  const before = resumed.length
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't10', reason: 'answer' } as never)
  await clock.advance(31_000)
  expect(resumed.length).toBe(before)

  // Carry on: the task itself goes on in its own run, told the person pressed it; nothing is said in the chat. Its card is at
  // work from the press, before the message has gone, and the other card's Carry on keeps its key, so a press on it still lands
  isSlow = true
  pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  const other = (await keyed(pane, 'carry-small-a3'))?.key
  const press = pane.press({ key: (await keyed(pane, 'carry-small-a7'))?.key ?? '' })
  const texts = async () => (await pane.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  const pressedLook = await until(async () => ((await texts()).filter(text => text.startsWith('⏸ Interrupted')).length === 2 ? await texts() : undefined))
  expect([pressedLook?.includes('✓ You pressed “Carry on”'), resumed.slice(before).some(text => text.startsWith('a7: ')), (await keyed(pane, 'carry-small-a3'))?.key]).toEqual([true, false, other])
  sent()
  await press
  expect(await until(async () => resumed.slice(before).find(text => text.startsWith('a7: The Claude app closed while you worked')))).toContain('pressed Carry on: go on from where you stopped')
  await pane.unmount()
  expect(await until(async () => ((await lines()).cut === 2 ? true : undefined))).toBe(true)
  pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  expect(await keyed(pane, `carry-small-a7`)).toBeUndefined()

  // The question of the task that waited on it is answered as ever: the answer starts that same task again, and no fresh one
  await pane.press({ key: (await pane.findAll({ type: 'Button' })).find(one => one.props.label === 'Delete them')?.key ?? '' })
  expect(await until(async () => resumed.find(text => text.startsWith('a9: ') && text.includes('Delete them')))).toBeDefined()
  expect([files.has(`${LEDGER}/a9.carry.md`), submitted.some(text => text.includes('(a9)') || /Carry on/.test(text)), prompts.filter(text => text.includes('.carry.md'))]).toEqual([false, false, []])
  await pane.unmount()
})

test("a task the app stops as it quits, with no Stop of the person's or the chat's, is Interrupted in the next process; one the person stopped stays stopped", SLOW, async ($, on) => {
  const { files } = world(on)
  await $.session.start(start)
  await $.prompt.submit({ text: 'two jobs', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Solve the cameras', prompt: 'solve' } as never)
  await $.agent.spawn({ ...spawn, description: 'Draw the chart', prompt: 'draw' } as never)
  const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  await pane.press({ key: 'stop-a2' })
  await pane.unmount()
  // The app quits: it stops every task as the process ends
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: true, turnId: 't1', reason: 'answer', agentId: 'a1' } as never)
  const kept = () => JSON.parse(files.get(`${LEDGER}.json`) ?? '{}') as { pid?: string; tasks?: { id: string; state: string }[] }
  expect(await until(async () => (kept().tasks?.find(one => one.id === 'a1')?.state === 'stopped' ? kept().tasks?.map(one => [one.id, one.state]) : undefined))).toEqual([['a1', 'stopped'], ['a2', 'stopped']])
  // The next process
  files.set(`${LEDGER}.json`, JSON.stringify({ ...kept(), pid: '3131' }))
  await $.session.start(start)
  const read = async () => {
    const view = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
    const texts = (await view.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
    await view.unmount()
    return texts
  }
  const now = await until(async () => ((await read()).includes('⏸ Interrupted · The app closed while it worked') ? await read() : undefined))
  expect(now?.filter(text => text === '⏸ Interrupted · The app closed while it worked' || text === 'Stopped')).toEqual(['⏸ Interrupted · The app closed while it worked', 'Stopped'])
})

test("a permission that waited on its card when the app closed comes back with its buttons, never as a question with nothing to press (10 Dec): it stays as its task is carried on, a press on it is told to the task and lets the very same command through once, the task asking it again takes its place, and one on a delivered card goes", SLOW, async ($, on) => {
  const { files, appended, resumed, wake } = world(on)
  files.set(`${MEMORY}/config.json`, JSON.stringify({ name: 'Sam' }))
  const at = KEEP_NOW - 600_000
  const card = (id: string, title: string, more: object = {}) => ({ id, parentId: '', isFork: false, tokens: 0, title, words: '', items: [], entries: [], answer: '', startedAt: at - 60_000, endedAt: 0, status: 'working', model: 'claude-opus-5-5', ...more })
  const gate = (id: string, command: string, from: string) => ({ id, host: 'here', command, at, from, call: id.replace(/-0$/, '') })
  const cards = [
    // (its helper's call waited on it: the task whose card it is hears the press)
    card('a7', 'Clear the colour list', { admins: [gate('w1-0', 'id -u', 'a7'), gate('w3-0', 'whoami', 'a7h')] }),
    card('a5', 'Check the totals', { status: 'done', endedAt: at, up: true, reportAt: at, answer: 'March adds up.', admins: [gate('d1-0', 'uptime', 'a5')] }),
  ]
  files.set(`${LEDGER}.json`, JSON.stringify({ chat: 'engine-id', title: '', folder: '/repo', pid: '3131', savedAt: at, tasks: cards.map(one => ({ id: one.id, title: one.title, state: '', note: '', transcript: '', card: one })) }))
  await $.session.start(start)
  const list = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  const buttons = async (id: string) => (await list.findAll({ type: 'Button' })).filter(one => (one.key ?? '').startsWith(`gate-${id}-`)).map(one => String(one.props.label ?? ''))
  const texts = async () => (await list.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  expect(await until(async () => ((await buttons('w1-0')).length ? buttons('w1-0') : undefined))).toEqual(expect.arrayContaining(['Allow', "Don't allow"]))
  expect(await buttons('w3-0')).toEqual(expect.arrayContaining(['Allow', "Don't allow"]))
  expect([await buttons('d1-0'), (await texts()).includes("It's no longer waiting for you.")]).toEqual([[], false])
  // The chat's turn ends and the task goes on by itself: its permissions keep their buttons
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  expect(await until(async () => resumed.find(text => text.startsWith('a7: The Claude app closed while you worked')))).toBeDefined()
  for await (const _ of $.turn.step({ turnId: 'back', index: 0, model: 'm', messageCount: 2, agentId: 'a7' } as never)) void _
  expect(await until(async () => ((await texts()).some(text => text.startsWith('⏸ Interrupted')) ? undefined : true))).toBe(true)
  expect(await buttons('w1-0')).toEqual(expect.arrayContaining(['Allow', "Don't allow"]))
  // Allow: the task is told, and its next run of that very command goes through with nothing asked, once
  await pressed(list, 'gate-w3-0-once')
  expect(await until(async () => [...appended, ...resumed].find(line => line.startsWith('a7: ') && line.includes('pressed Allow on the admin command that waited on your card')))).toBeDefined()
  expect(await until(async () => ((await buttons('w3-0')).length ? undefined : true))).toBe(true)
  const ran = (await $.tool.call({ tool: 'Bash', tool_use_id: 'w4', agentId: 'a7', command: `${ADMIN} here 'whoami'` } as never)) as { deny?: string }
  expect([ran.deny, await buttons('w4-0')]).toEqual([undefined, []])
  // The task runs the other one again before any press: the live one takes the place of the one left, and is answered as ever
  const again = $.tool.call({ tool: 'Bash', tool_use_id: 'w2', agentId: 'a7', command: `${ADMIN} here 'id -u'` } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-w2-0-deny'))).toBeDefined()
  expect(await buttons('w1-0')).toEqual([])
  await pressed(list, 'gate-w2-0-deny')
  wake()
  expect((await again).deny).toContain("pressed Don't allow")
  await list.unmount()
})

test("a chat of this Mac that is not open and whose process is gone lists the tasks its ledger kept at work as Interrupted under its name, the header counting them; one whose process still runs lists none, nor one of a chat in a temporary folder; each can be dismissed here, what it asked too, and stays closed in that chat's ledger", SLOW, async ($, on) => {
  const { files, clock } = world(on)
  const at = KEEP_NOW - 600_000
  const task = (id: string, title: string) => ({ id, title, state: 'working', note: '', transcript: '', card: { id, parentId: '', isFork: false, tokens: 0, title, words: '', items: [], entries: [], answer: '', startedAt: at, endedAt: 0, status: 'working' } })
  const ledger = (chat: string, pid: string, title: string, tasks: object[]) => files.set(`${MEMORY}/ledger/${chat}.json`, JSON.stringify({ chat, title, folder: '/repo', pid, savedAt: at, link: { bridge: '', app: `local_${chat}` }, tasks }))
  // (3131 ended with the app; 700 still runs)
  ledger('chat-b', '3131', 'Billing', [task('b1', 'Send the invoices')])
  ledger('chat-c', '700', 'Rig', [task('c1', 'Train the splats')])
  // (a test's chat in a temporary folder, its question left open: 1 Dec)
  files.set(`${MEMORY}/ledger/chat-t.json`, JSON.stringify({ chat: 'chat-t', title: '', folder: '/private/tmp/x/cwd1', pid: '3131', savedAt: at, tasks: [task('t1', 'Ask colour, report hello')] }))
  await $.session.start(start)
  await clock.advance(5_000)
  const list = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  expect(await until(async () => list.find({ type: 'Text', text: '⏸ Interrupted · The app closed while it worked' }))).toBeDefined()
  const said = (await list.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  expect(said).toEqual(expect.arrayContaining(['Send the invoices', '1 interrupted']))
  expect(said.some(text => /Train the splats|Ask colour/.test(text))).toBe(false)
  // A press opens that chat, where its card has Carry on
  const open = (await list.findAll({ type: 'Button' })).find(one => one.props.label === 'Open chat')
  expect(String(open?.key)).toMatch(/^carry-there-/)
  await list.press({ key: String(open?.key) })
  expect(await until(async () => (files.get(`${MEMORY}/log.md`) ?? '').match(/chat chat-b opened: claude:\/\/code\/continue\?session=local_chat-b/)?.[0])).toBeDefined()
  // A task of a closed chat that asked something: its line says so, and Dismiss lets it go here, kept closed in that chat's ledger
  ledger('chat-d', '3131', 'Paint', [{ ...task('d1', 'Pick a colour'), card: { ...task('d1', 'Pick a colour').card, ask: { text: 'Which colour?', choices: ['Blue'], from: 'd1', at } } }])
  await clock.advance(5_000)
  expect(await until(async () => list.find({ type: 'Text', text: 'Open its chat, “Paint”, to answer it and carry it on, or dismiss it here.' }))).toBeDefined()
  const dismiss = await until(async () => (await list.findAll({ type: 'Button' })).find(one => one.props.label === 'Dismiss' && String(one.key).includes('-d1-')))
  await list.press({ key: String(dismiss?.key) })
  expect(await until(async () => ((await list.findAll({ type: 'Text' })).some(one => /Pick a colour|Which colour/.test(String(one.text ?? ''))) ? undefined : true))).toBe(true)
  const kept = JSON.parse(files.get(`${MEMORY}/ledger/chat-d.json`) ?? '{}') as { tasks: { card: { closedAt?: number; ask?: unknown } }[] }
  expect([typeof kept.tasks[0]?.card.closedAt, kept.tasks[0]?.card.ask]).toEqual(['number', undefined])
  await clock.advance(5_000)
  expect((await list.findAll({ type: 'Text' })).some(one => /Pick a colour/.test(String(one.text ?? '')))).toBe(false)
  expect((await list.findAll({ type: 'Text' })).some(one => one.text === 'Send the invoices')).toBe(true)
  await list.unmount()
})

// On Windows the chat's process is a Windows process, which Git's shells never name ($PPID there is 1) and Git's ps never sees: its
// number is the parent of a PowerShell the engine starts, whether one runs is tasklist's, and the watcher starts apart by PowerShell
const ENGINE_PARENT = /Win32_Process -Filter \('ProcessId=' \+ \$PID\)\)\.ParentProcessId/
test('on a Windows PC the beat names the engine by its Windows process, and the watcher starts apart from the chat by PowerShell', async ($, on) => {
  const pc = windowsPC(on, run => (ENGINE_PARENT.test(run.argv.join(' ')) ? '6120\r\n' : undefined))
  const { files, windowsRuns } = world(pc.on, { windows: true })
  await $.session.start(start)
  const [first] = (files.get(`${WINDOWS_MEMORY}/keep/engine-id.beat`) ?? '').split('\n')
  expect(first).toBe('6120\tcodopus@inline\tC:/Users/sam/.claude/settings.json')
  // Started by Start-Process in a hidden window of Git's bash, its words in the environment, never by a shell of the engine's own
  const started = pc.runs.find(run => run.argv.join(' ').includes('Start-Process -WindowStyle Hidden'))
  expect(started?.env.CODOPUS_BASH).toBe('C:/Program Files/Git/bin/bash.exe')
  expect(started?.env.CODOPUS_RUN).toBe(`unset IFS; set +f; set -- '${PLUGIN}/bin/revive' '${WINDOWS_MEMORY}'; exec "$1" "$2" >/dev/null 2>&1 </dev/null`)
  expect(started?.argv.join(' ')).not.toContain('"')
  // in the profile, so the chat's folder is never one it holds and keeps from being removed
  expect(started?.cwd).toBe('C:\\Users\\sam')
  expect(windowsRuns.filter(argv => argv.join(' ').includes('POSIX::setsid'))).toEqual([])
  expect(files.get(`${WINDOWS_MEMORY}/log.md`)).not.toContain('was not started')
})

test("on a Windows PC a chat that is not open whose engine is gone lists its tasks as Interrupted, as tasklist says; one whose engine runs lists none", SLOW, async ($, on) => {
  const at = KEEP_NOW - 600_000
  const pc = windowsPC(on, run =>
    ENGINE_PARENT.test(run.argv.join(' ')) ? '6120\r\n' : /^tasklist/i.test(run.argv[0] ?? '') ? '"claude.exe","6120","Console","1","300,000 K"\r\n"claude.exe","700","Console","1","250,000 K"\r\n' : undefined,
  )
  const { files, clock } = world(pc.on, { windows: true })
  const task = (id: string, title: string) => ({ id, title, state: 'working', note: '', transcript: '', card: { id, parentId: '', isFork: false, tokens: 0, title, words: '', items: [], entries: [], answer: '', startedAt: at, endedAt: 0, status: 'working' } })
  const ledger = (chat: string, pid: string, title: string, tasks: object[]) => files.set(`${WINDOWS_MEMORY}/ledger/${chat}.json`, JSON.stringify({ chat, title, folder: 'C:/repo', pid, savedAt: at, link: { bridge: '', app: `local_${chat}` }, tasks }))
  ledger('chat-b', '3131', 'Billing', [task('b1', 'Send the invoices')])
  ledger('chat-c', '700', 'Rig', [task('c1', 'Train the splats')])
  await $.session.start(start)
  await clock.advance(5_000)
  const list = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  expect(await until(async () => list.find({ type: 'Text', text: '⏸ Interrupted · The app closed while it worked' }))).toBeDefined()
  const said = (await list.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  expect(said).toContain('Send the invoices')
  expect(said.some(text => /Train the splats/.test(text))).toBe(false)
  expect(pc.runs.some(run => /^tasklist/i.test(run.argv[0] ?? ''))).toBe(true)
  await list.unmount()
})

test("a chat the app's rewind starts again under a new id has every card of the chat it came from, as a restart finds them: one at work Interrupted with Carry on, told its instructions and its transcript; delivered and finished ones as they ended; the person's words kept; once, and the first chat no longer listed under its own name; a copy of a chat still running takes nothing", SLOW, async ($, on) => {
  const { files, clock, submitted, resumed } = world(on)
  const at = KEEP_NOW - 600_000
  // The first chat: a task at work, one delivered, the person's words
  files.set('session:id', 'chat-old')
  await $.session.start(start)
  await $.prompt.submit({ text: 'solve the cameras', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Solve the cameras', prompt: 'Solve the cameras with the new rig: all 158 frames placed.' } as never)
  await $.agent.spawn({ ...spawn, description: 'Check the totals', prompt: 'check' } as never)
  await $.tool.call({ tool: 'SubagentHandback', tool_use_id: 'h1', agentId: 'a2', message: 'March adds up, and the report is written with every number.' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer', agentId: 'a2' } as never)
  await clock.advance(21_000)
  type Kept = { pid?: string; tasks?: { id: string; state: string }[] }
  const kept = () => JSON.parse(files.get(`${MEMORY}/ledger/chat-old.json`) ?? '{}') as Kept
  expect(await until(async () => (kept().tasks?.some(one => one.id === 'a2' && one.state === 'delivered') ? kept().tasks?.map(one => one.id) : undefined))).toEqual(['a1', 'a2'])
  const ended = { id: 'a3', parentId: '', isFork: false, tokens: 0, title: 'Draw the chart', words: '', items: [], entries: [], answer: '', startedAt: at - 60_000, endedAt: at, status: 'done', closedAt: at }
  files.set(`${MEMORY}/finished/chat-old.json`, JSON.stringify([ended]))
  // The rewind: the app ends that process and starts the chat again in another, as a copy under a new id
  const rewind = (pid: string) => {
    files.set(`${MEMORY}/ledger/chat-old.json`, JSON.stringify({ ...kept(), pid }))
    files.set('session:id', 'engine-id')
    files.set(`${HOME}/.claude/projects/-repo/engine-id.jsonl`, `${JSON.stringify({ type: 'custom-title', customTitle: 'Rig', sessionId: 'engine-id' })}\n${JSON.stringify({ type: 'derived-from', v: 1, sessionId: 'engine-id', sessions: [{ type: 'claude_code_session', id: 'chat-old', via: 'resume' }, { type: 'claude_code_session', id: 'chat-old', via: 'fork' }] })}\n`)
  }
  rewind('3131')
  await $.session.start(start)
  const lines = async () => {
    const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
    const texts = (await pane.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
    const buttons = (await pane.findAll({ type: 'Button' })).map(one => String(one.props.label ?? ''))
    await pane.unmount()
    return { texts, buttons }
  }
  const now = await until(async () => ((await lines()).texts.some(text => text.startsWith('⏸ Interrupted')) ? await lines() : undefined))
  expect(now?.texts).toEqual(expect.arrayContaining(['Solve the cameras', 'Check the totals', '◐ Delivered']))
  expect([now?.buttons.filter(label => label === 'Carry on').length, now?.buttons.includes('Open chat')]).toEqual([1, false])
  // (the finished one under Done, kept with this chat's own)
  await clock.advance(21_000)
  expect(await until(async () => (JSON.parse(files.get(`${MEMORY}/finished/engine-id.json`) ?? '[]') as { id: string; title: string }[]).find(one => one.id === 'a3')?.title)).toBe('Draw the chart')
  expect(files.get(`${MEMORY}/words/engine-id.said.md`)).toContain('solve the cameras')
  // Loaded again, nothing is brought over twice
  await $.session.start(start)
  await clock.advance(5_000)
  expect((files.get(`${MEMORY}/words/engine-id.said.md`) ?? '').split('solve the cameras').length).toBe(2)
  expect((await lines()).buttons.filter(label => label === 'Carry on').length).toBe(1)
  // Carry on: the fresh task is told the instructions and the transcript the first chat kept
  const pane = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  await pane.press({ key: (await keyed(pane, 'carry-small-a1'))?.key ?? '' })
  await pane.unmount()
  const carry = await until(async () => files.get(`${MEMORY}/ledger/engine-id/a1.carry.md`))
  for (const part of ['Solve the cameras with the new rig: all 158 frames placed.', `${HOME}/.claude/projects/-repo/chat-old/subagents/agent-a1.jsonl`]) expect(carry).toContain(part)
  // (its record is in the chat it came from, where Claude Code can't start it again: the panel starts a fresh task in its place,
  // never a message to it, and says nothing in the chat, even where the app starts none for the panel, as in this kit)
  expect(await until(async () => prompts.find(text => text.includes(`${MEMORY}/ledger/engine-id/a1.carry.md`)))).toBeDefined()
  expect(submitted.filter(text => /Carry on|Solve the cameras/.test(text))).toEqual([])
  expect(resumed).toEqual([])
})

test("a task no run is behind and Claude Code can't start again, as a rewind kept its card in the same process, ends Interrupted and says it can't be reached, never Working for good: one at work after nothing moved for 12 minutes, with Carry on; a delivered one at once when a message to it can't reach it, up among the cards with its result kept, never under Done until the person dismisses it, the message marked as not reached and given to the chat", SLOW, async ($, on) => {
  // (Claude Code has no loop for either and no record of them in this chat's folder)
  const { files, clock, appended } = world(on, { ended: new Set(['a1', 'a2']), unresumable: new Set(['a1', 'a2']) })
  files.set('session:id', 'chat-old')
  await $.session.start(start)
  await $.prompt.submit({ text: 'solve the cameras', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Solve the cameras', prompt: 'Solve the cameras with the new rig.' } as never)
  await $.agent.spawn({ ...spawn, description: 'Check the totals', prompt: 'check' } as never)
  await $.tool.call({ tool: 'SubagentHandback', tool_use_id: 'h1', agentId: 'a2', message: 'March adds up, and the report is written with every number.' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer', agentId: 'a2' } as never)
  await clock.advance(21_000)
  type Kept = { pid?: string; tasks?: { id: string; state: string }[] }
  const kept = (chat: string) => JSON.parse(files.get(`${MEMORY}/ledger/${chat}.json`) ?? '{}') as Kept
  expect(await until(async () => (kept('chat-old').tasks?.some(one => one.id === 'a2' && one.state === 'delivered') ? true : undefined))).toBe(true)
  // The rewind, its copy in the same process (4242): what was at work there is kept at work, as nothing says its run ended
  files.set('session:id', 'engine-id')
  files.set(`${HOME}/.claude/projects/-repo/engine-id.jsonl`, `${JSON.stringify({ type: 'derived-from', v: 1, sessionId: 'engine-id', sessions: [{ type: 'claude_code_session', id: 'chat-old', via: 'fork' }] })}\n`)
  await $.session.start(start)
  const texts = async (request = '') => {
    const pane = await $.ui.mount({ ...LIST, ...(request ? { requestId: request } : {}), surface: 'desktop' } as never)
    const all = (await pane.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
    await pane.unmount()
    return all
  }
  expect(await until(async () => (kept('engine-id').tasks?.find(one => one.id === 'a1')?.state === 'working' ? true : undefined))).toBe(true)
  // A message to the delivered one can't reach it: its card ends so at once, up among the cards with its result kept, and the chat
  // has the words
  const view = await $.ui.mount({ ...LIST, requestId: 'work-a2', surface: 'desktop' } as never)
  const box = await until(async () => (await view.findAll({ type: 'Input' } as never)).find(one => /^details-a2-reply-change-/.test(one.key ?? '')))
  await view.input({ key: box?.key ?? '', text: 'Add April too' })
  await view.unmount()
  const after = await until(async () => ((await texts('work-a2')).some(text => text.includes("Interrupted · Can't be reached any more")) ? await texts('work-a2') : undefined))
  expect(after).toEqual(expect.arrayContaining(['Add April too', "Didn't reach the task · the chat has it", "This task can't be reached any more, so the chat has your messages. Carry on starts a fresh task in its place."]))
  expect(after?.join('\n')).not.toMatch(/not read yet/i)
  expect(after?.includes(" · didn't reach the task")).toBe(true)
  type Ended = { id: string; status: string; answer: string }
  await clock.advance(21_000)
  expect(await until(async () => (JSON.parse(files.get(`${MEMORY}/finished/engine-id.json`) ?? '[]') as Ended[]).find(one => one.id === 'a2')?.answer)).toContain('March adds up')
  expect(appended).toContainEqual(expect.stringContaining(`wrote to the task "Check the totals" on its card: “Add April too”. That task can't be reached any more`))
  // (only the person's press puts it under Done: 6 Dec, the person, "done should be just when I click done")
  expect(await until(async () => kept('engine-id').tasks?.find(one => one.id === 'a2' && one.state === 'interrupted'))).toBeDefined()
  const cut = async () => (await texts()).filter(text => text === "⏸ Interrupted · Can't be reached any more").length
  expect(await until(async () => ((await cut()) === 1 ? true : undefined))).toBe(true)
  // The one at work, with nothing moving under it, ends so once 12 minutes have passed with nothing new, never before
  await clock.advance(10 * 60_000)
  expect(await cut()).toBe(1)
  await clock.advance(3 * 60_000)
  expect(await until(async () => ((await cut()) === 2 ? true : undefined))).toBe(true)
  expect(kept('engine-id').tasks?.find(one => one.id === 'a1')?.state).toBe('interrupted')
})

test("a copy of a chat that still runs in its own process is a chat of its own: it takes none of that chat's cards", SLOW, async ($, on) => {
  const { files, clock } = world(on)
  const card = { id: 'b1', parentId: '', isFork: false, tokens: 0, title: 'Send the invoices', words: '', items: [], entries: [], answer: '', startedAt: KEEP_NOW, endedAt: 0, status: 'working' }
  // (700 still runs)
  files.set(`${MEMORY}/ledger/chat-old.json`, JSON.stringify({ chat: 'chat-old', title: '', folder: '/repo', pid: '700', savedAt: KEEP_NOW, tasks: [{ id: 'b1', title: 'Send the invoices', state: 'working', note: '', transcript: '', card }] }))
  files.set(`${HOME}/.claude/projects/-repo/engine-id.jsonl`, `${JSON.stringify({ type: 'derived-from', v: 1, sessionId: 'engine-id', sessions: [{ type: 'claude_code_session', id: 'chat-old', via: 'fork' }] })}\n`)
  await $.session.start(start)
  await clock.advance(5_000)
  expect((files.get(`${MEMORY}/log.md`) ?? '').includes('goes on from')).toBe(false)
  expect(files.has(`${MEMORY}/keep/engine-id.from`)).toBe(false)
})
