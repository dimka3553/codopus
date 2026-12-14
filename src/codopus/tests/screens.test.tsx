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
