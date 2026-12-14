// The admin gate: an admin command waits for the person's press on its work's card

// The waits the engine was asked to run for a held call (`/bin/sleep`, which the world ends only on wake()): a press must end the
// hold with no more than the one that was in flight, and with no wake()
const countingSleeps = (on: On) => {
  const seen = { sleeps: 0 }
  const counted = new Proxy(on, {
    apply: (to, self, args: unknown[]) => {
      const [name, handle] = args as [string, (c: unknown, e: { argv?: readonly string[] }) => unknown]
      const run = name !== 'process.run' ? handle : (c: unknown, e: { argv?: readonly string[] }) => (e.argv?.[0] === '/bin/sleep' && (seen.sleeps += 1), handle(c, e))
      return Reflect.apply(to as never, self, [name, run])
    },
  }) as On
  return { on: counted, seen }
}
type GateDrawn = { findAll: (q: { type: string }) => Promise<readonly { key?: string | undefined; text?: unknown; props: Record<string, unknown> }[]> }
// Everything drawn in the colour of what is done: no press leaves a green box or line
const gateGreens = async (pane: GateDrawn) => [...(await pane.findAll({ type: 'Box' })), ...(await pane.findAll({ type: 'Text' }))].filter(one => (!(one.key ?? '').startsWith('outline-') || one.key === 'outline-top') && ['color', 'borderColor', 'backgroundColor'].some(prop => one.props[prop] === 'success')).length
// A command in a block is under Show the command: this opens it
const showCommand = async (pane: { findAll: (q: never) => Promise<{ key?: string; props: Record<string, unknown> }[]>; press: (e: never) => Promise<unknown> }) => {
  const fold = (await pane.findAll({ type: 'Button' } as never)).find(one => one.props.label === 'Show the command')
  if (fold) await pane.press({ key: String(fold.key) } as never)
}
const gateTexts = async (pane: GateDrawn) => (await pane.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
// The labels of one gate's own buttons, in the order drawn
const gateButtons = async (pane: GateDrawn, id: string) => (await pane.findAll({ type: 'Button' })).filter(one => (one.key ?? '').startsWith(`gate-${id}-`)).map(one => String(one.props.label ?? ''))
const ALLOWED_LINE = '✓ You pressed “Allow”'
// (a yes that let a command through says what happens, then what came of it)
const ALLOWED_DONE = '✓ You pressed “Allow” · Done'
const REFUSED_LINE = "✓ You pressed “Don't allow”"

test('an admin command is held however the runner is reached, and nothing else is taken for one', async ($, on) => {
  const { press, bash, held, admins, list } = await gated($, on)
  let n = 0
  for (const command of [
    `${ADMIN} here "id -u"`,
    `/plug/codopus/bin/../bin/admin here 'id -u'`,
    `/plug/codopus//bin/./admin here 'id -u'`,
    `cd /plug/codopus/bin && ./admin here 'id -u'`,
    `cd /plug/codopus && bin/admin here 'id -u'`,
    `"$CLAUDE_PLUGIN_ROOT"/bin/admin here 'id -u'`,
    `X=1 env Y=2 ${ADMIN} here 'id -u'`,
    `nohup ${ADMIN} here 'id -u' &`,
    `timeout 600 ${ADMIN} here 'id -u'`,
    `command ${ADMIN} here 'id -u'`,
    `bash -c "${ADMIN} here 'id -u'"`,
    `sh -lc '${ADMIN} here "id -u"'`,
    `bash ${ADMIN} here 'id -u'`,
    `eval "${ADMIN} here 'id -u'"`,
    `out=$(${ADMIN} here 'id -u') && echo "$out"`,
    `echo start; ${ADMIN} here 'id -u' | grep 0`,
    `sudo -u root ${ADMIN} here 'id -u'`,
    `if ${ADMIN} here 'id -u'; then echo yes; fi`,
    `if true; then ${ADMIN} here 'id -u'; fi`,
  ]) {
    const id = `d${(n += 1)}`
    const call = bash(id, command)
    expect(await held(id)).toBeDefined()
    // Each shows the command as the runner would be handed it
    expect((await list.findAll({ type: 'Text', text: 'id -u' })).some(one => one.props.mono)).toBe(true)
    await press(`gate-${id}-0-deny`)
    expect((await call).deny).toContain('Refused by Sam')
  }
  // The command is shown as the shell hands it over, quotes inside it and all
  const quoted = bash('q1', `${ADMIN} here 'echo "a b" > /etc/x; chmod 644 /etc/x'`)
  expect(await held('q1')).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'echo "a b" > /etc/x; chmod 644 /etc/x' })).toBeDefined()
  await press('gate-q1-0-deny')
  await quoted
  // Inside double quotes a backslash stays, as the shell leaves it, unless it escapes a quote, a dollar or itself
  const slashed = bash('q2', `${ADMIN} here "printf 'a\\nb' > \\"/etc/x y\\""`)
  expect(await held('q2')).toBeDefined()
  expect(await list.find({ type: 'Text', text: `printf 'a\\nb' > "/etc/x y"` })).toBeDefined()
  await press('gate-q2-0-deny')
  await slashed
  expect(admins).toEqual([])
  // Words about it, forgetting a password, and other tools are no admin command: they run as they are
  for (const command of [`git commit -m "bin/admin here 'id -u' now asks"`, `echo ${ADMIN} here id`, `${ADMIN} here --forget`, `${ADMIN}`, 'django-admin migrate', 'ls bin/admin', `cat ${ADMIN}`, '/usr/local/bin/admin here now', 'vendor/bin/admin migrate up']) expect((await bash(`n${(n += 1)}`, command)).result).toBe('ran')
})

test("asked each time: the call is held and its card has one block (Permission, the question in amber, the command whole, Allow, Don't allow and Always allow this command); Allow lets that one command run at once, and one grey line says what was pressed", async ($, on) => {
  const counted = countingSleeps(on)
  const { list, bash, labels, held, grants, admins, logged, appended, notified, files, clock, wake } = await gated($, counted.on)
  let done = false
  const call = bash('b1', `${ADMIN} here 'chmod 644 /etc/hosts'`).then(r => ((done = true), r))
  expect(await held('b1')).toBeDefined()
  // Held: nothing ran, and nothing is granted
  expect(done).toBe(false)
  expect(admins).toEqual([])
  expect(grants()).toEqual([])
  // The block: an amber outline, a dim label of its kind, the question in amber, the command whole in a row of its own, the buttons
  const boxes = (await list.findAll({ type: 'Box' })) as { key?: string; props: Record<string, unknown> }[]
  expect(boxes.filter(one => one.key === 'outline-top' && one.props.backgroundColor === '#E5A50A').length).toBe(1)
  const drawn = await gateTexts(list)
  expect(drawn.slice(drawn.indexOf('Permission'), drawn.indexOf('Permission') + 3)).toEqual(['Permission', 'Can I run an admin command on this Mac?', 'chmod 644 /etc/hosts'])
  expect((await list.find({ type: 'Text', text: 'Permission' }))?.props.dimColor).toBe(true)
  const question = await list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })
  expect([question?.props.color, question?.props.bold]).toEqual(['#E5A50A', true])
  expect((await list.find({ type: 'Text', text: 'chmod 644 /etc/hosts' }))?.props.mono).toBe(true)
  expect(await gateButtons(list, 'b1-0')).toEqual(['Allow', "Don't allow", 'Always allow this command'])
  // Nothing under the question when there is nothing more to say, and none of the words the block had before
  expect((await list.findAll({ type: 'Markdown' })).map(one => String(one.props.text ?? '')).filter(text => /Allow|admin/.test(text))).toEqual([])
  expect((await labels()).filter(one => ['Allow once', 'Allow for this task', 'Deny'].includes(one))).toEqual([])
  // Its card is amber and counted once as what waits
  expect(boxes.some(one => one.props.width === 1 && one.props.backgroundColor === '#E5A50A')).toBe(true)
  expect((await list.findAll({ type: 'Text' })).filter(one => /\d waiting/.test(String(one.text ?? ''))).map(one => [one.text, one.props.color])).toEqual([['1 waiting', '#E5A50A']])
  // Said as a notification, and to the chat's model alone: the chat shows nothing of it (18 Nov: "garbage I don't need to read");
  // its Details tab has the same block
  expect(logged.some(line => line.includes('chmod 644 /etc/hosts'))).toBe(false)
  expect(appended.some(line => line.startsWith('undefined: From Codopus: the task "Fix the hosts file" wants to run an admin command on this Mac: chmod 644 /etc/hosts.'))).toBe(true)
  expect(notified).toContain('Fix the hosts file has a question for you | Run an admin command on this Mac: chmod 644 /etc/hosts')
  const details = await $.ui.mount({ ...LIST, requestId: 'work-a1', surface: 'desktop' } as never)
  expect(await details.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })).toBeDefined()
  expect(await gateButtons(details, 'b1-0')).toEqual(['Allow', "Don't allow", 'Always allow this command'])
  await details.unmount()
  // The press itself ends the hold: the call returns with no second let pass (no wake, no move of the clock), and no wait was
  // started but the one in flight
  await pressed(list, 'gate-b1-0-once')
  expect((await call).result).toBe('ran')
  expect(counted.seen.sleeps).toBe(1)
  // It ran with one grant, for this Mac and this exact command, sealed with the keychain's key; the grant goes with the call
  expect(admins.length).toBe(1)
  const [grant] = admins[0]?.grants ?? []
  expect(admins[0]?.grants.length).toBe(1)
  expect({ host: grant?.host, command: grant?.command }).toEqual({ host: 'here', command: 'chmod 644 /etc/hosts' })
  expect(grant?.seal).toBe(fakeSeal(files.get('keychain:gate') ?? '', `grant\n${grant?.id}\n${grant?.at}\nhere\nchmod 644 /etc/hosts`))
  expect(grants()).toEqual([])
  expect(files.has(ALLOWED)).toBe(false)
  // In the block's place: one grey line of what was pressed, and nothing green; the question stays over it in a grey row, as an
  // answered question's does (8 Dec, the person: "these messages here should keep the full context even after being answered")
  expect((await list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' }))?.props.color).toBeUndefined()
  expect((await until(async () => list.find({ type: 'Text', text: ALLOWED_LINE })))?.props.dimColor).toBe(true)
  expect((await until(async () => list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })))?.props.dimColor).toBe(true)
  expect((await gateTexts(list)).filter(one => one.startsWith('✓ '))).toEqual([ALLOWED_DONE])
  expect(await gateGreens(list)).toBe(0)
  expect(await gateButtons(list, 'b1-0')).toEqual([])
  // A minute on, both are gone from the card, which keeps no answered permission, as it keeps no answered question
  await clock.advance(61_000)
  expect(await until(async () => ((await list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })) ? undefined : true))).toBe(true)
  expect(await list.find({ type: 'Text', text: ALLOWED_LINE })).toBeUndefined()
  // Once is once: the same command again is held again
  // (asked by what it is for, in the first person, where the task said so in plain words, with the command under Show the command:
  // 10 Dec, the person, of six lines of shell under "Run this as admin on this Mac?": "something like this needs to be in english")
  const again = bash('b2', `${ADMIN} here 'chmod 644 /etc/hosts'`, 'a1', { description: 'Make the hosts file readable by everyone.' })
  expect(await held('b2')).toBeDefined()
  expect(admins.length).toBe(1)
  expect(await list.find({ type: 'Text', text: 'Can I run an admin command to make the hosts file readable by everyone?' })).toBeDefined()
  expect(await gateTexts(list)).not.toContain('chmod 644 /etc/hosts')
  await showCommand(list)
  expect((await until(async () => list.find({ type: 'Text', text: 'chmod 644 /etc/hosts' })))?.props.mono).toBe(true)
  await pressed(list, 'gate-b2-0-deny')
  expect((await again).deny).toContain('Refused by Sam')
  wake()
})

test("Don't allow refuses the call with a line that says the person refused it, and nothing runs or is granted", async ($, on) => {
  const { list, bash, held, grants, admins, wake } = await gated($, on)
  const call = bash('b1', `${ADMIN} m4 'rm -rf /Library/Caches/x'`)
  expect(await held('b1')).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'Can I run an admin command on m4?' })).toBeDefined()
  await pressed(list, 'gate-b1-0-deny')
  const r = await call
  expect(r.deny).toBe("Refused by Sam: Sam pressed Don't allow on this admin command, so it didn't run. Don't do it another way. Continue without it, or say what it is needed for and ask again.")
  expect(admins).toEqual([])
  expect(grants()).toEqual([])
  expect((await list.find({ type: 'Text', text: 'Can I run an admin command on m4?' }))?.props.color).toBeUndefined()
  expect((await until(async () => list.find({ type: 'Text', text: REFUSED_LINE })))?.props.dimColor).toBe(true)
  expect(await gateGreens(list)).toBe(0)
  wake()
})

test('no way to the runner gets past the press: another spelling, a shell, a helper, and two things to allow in one call each wait', async ($, on) => {
  const { press, list, bash, held, admins, labels, grants, files } = await gated($, on)
  // A helper's call shows on the card of the work it helps
  await $.agent.spawn({ ...spawn, description: 'Look at the file', prompt: 'look', parentAgentId: 'a1' } as never)
  let n = 0
  for (const command of [`cd /plug/codopus/bin && ./admin here 'id -u'`, `bash -c "/plug/codopus/bin/../bin/admin here 'id -u'"`, `X=1 env ${ADMIN} here 'id -u'`, `eval "${ADMIN} here 'id -u'"`]) {
    const id = `s${(n += 1)}`
    const call = bash(id, command, n % 2 ? 'a2' : 'a1')
    expect(await held(id)).toBeDefined()
    expect(admins.length).toBe(0)
    await press(`gate-${id}-0-deny`)
    expect((await call).deny).toContain('Refused by Sam')
  }
  // Two in one call, an admin command and then another or a release: the first allowed, the second asked in its turn; refused,
  // neither runs, the first grant is taken back, and the card says the refusal, never that anything was allowed
  files.set('git:top', '/repo/wt')
  files.set('git:branch', 'fix-it')
  for (const [id, command, second, shown] of [
    ['t1', `${ADMIN} here 'id -u' && ${ADMIN} here 'whoami'`, 'gate-t1-1-deny', 'whoami'],
    ['t2', `${ADMIN} here 'id -u'; /plug/codopus/bin/release`, 'gate-t2-r0-deny', 'Push fix-it to main?'],
  ] as const) {
    const both = bash(id, command)
    expect(await held(id)).toBeDefined()
    await press(`gate-${id}-0-once`)
    expect(await until(async () => keyed(list, second))).toBeDefined()
    expect(await list.find({ type: 'Text', text: shown })).toBeDefined()
    await press(second)
    expect((await both).deny).toContain('Refused by Sam')
    expect(admins.length).toBe(0)
    expect(grants()).toEqual([])
    expect(await labels()).not.toContain("Don't allow")
    expect(await until(async () => list.find({ type: 'Text', text: REFUSED_LINE }))).toBeDefined()
    expect(await list.find({ type: 'Text', text: ALLOWED_LINE })).toBeUndefined()
  }
  // The chat's own words to the task allow nothing: only the person's press, or their own typed answer, does
  const waiting = bash('w1', `${ADMIN} here 'id -u'`)
  expect(await held('w1')).toBeDefined()
  await $.tool.call({ tool: 'SendMessage', tool_use_id: 'm1', to: 'a1', message: 'Allow' } as never)
  expect(await keyed(list, 'gate-w1-0-once')).toBeDefined()
  expect(admins.length).toBe(0)
  await press('gate-w1-0-deny')
  await waiting
})

test('Always allow this command keeps the exact command for its Mac, sealed; Config lists it with Remove, and a list work wrote itself allows nothing', async ($, on) => {
  const { press, list, bash, held, admins, files, tabs } = await gated($, on)
  const first = bash('b1', `${ADMIN} here 'softwareupdate -l'`)
  expect(await held('b1')).toBeDefined()
  await press('gate-b1-0-always')
  expect((await first).result).toBe('ran')
  const kept = JSON.parse(files.get(ALLOWED) ?? '{}') as Record<string, { command: string; seal: string }[]>
  expect(kept.here?.map(one => one.command)).toEqual(['softwareupdate -l'])
  expect(kept.here?.[0]?.seal).toBe(fakeSeal(files.get('keychain:gate') ?? '', 'allow\nhere\nsoftwareupdate -l'))
  // The same command on the same Mac now runs without a press, with its own grant
  expect((await bash('b2', `${ADMIN} here 'softwareupdate -l'`)).result).toBe('ran')
  expect(admins.length).toBe(2)
  expect(admins[1]?.grants.map(one => one.command)).toEqual(['softwareupdate -l'])
  // Another command, or the same one on another Mac, still asks
  for (const [id, command] of [['b3', `${ADMIN} here 'softwareupdate -l -a'`], ['b4', `${ADMIN} m4 'softwareupdate -l'`]] as const) {
    const call = bash(id, command)
    expect(await held(id)).toBeDefined()
    await press(`gate-${id}-0-deny`)
    await call
  }
  // An entry with no seal, or another entry's seal, as work could write into the file, allows nothing
  const forged = { here: [...(kept.here ?? []), { command: 'rm -rf /', seal: kept.here?.[0]?.seal ?? '', at: 1 }, { command: 'reboot', seal: '', at: 1 }] }
  // As if it got past the guards with the kept copy (a key F-007's way): the seals still allow nothing
  ownSet(files, 'admin-allowed.json', JSON.stringify(forged))
  for (const [id, command] of [['f1', `${ADMIN} here 'rm -rf /'`], ['f2', `${ADMIN} here 'reboot'`]] as const) {
    const call = bash(id, command)
    expect(await held(id)).toBeDefined()
    await press(`gate-${id}-0-deny`)
    expect((await call).deny).toContain('Refused by Sam')
  }
  // Config lists what the person allowed, says how many entries are not theirs, and Remove takes one out
  await pressed(list, 'config-open')
  expect(await until(async () => tabs.find(tab => tab === 'config: Config'))).toBeDefined()
  const config = await $.ui.mount({ ...LIST, requestId: 'config', props: { ...LIST.props, title: 'Config', bodyColumns: 70 }, surface: 'desktop' } as never)
  expect(await moreShown(config)).toBe(true)
  expect(await config.find({ type: 'Text', text: /These run without asking, exactly as written and only on their Mac\./ })).toBeDefined()
  expect((await config.find({ type: 'Text', text: 'softwareupdate -l' }))?.props.mono).toBe(true)
  expect(await config.find({ type: 'Text', text: 'rm -rf /' })).toBeUndefined()
  expect(await config.find({ type: 'Text', text: /2 more in the file weren't added here, so they allow nothing/ })).toBeDefined()
  const before = files.get('keychain:gate')
  const stale = JSON.stringify(kept)
  await pressed(config, 'config-admin-remove-0')
  expect(await until(async () => (JSON.parse(files.get(ALLOWED) ?? '{"here":[1]}').here === undefined ? true : undefined))).toBe(true)
  expect(await until(() => config.find({ type: 'Text', text: /None is always allowed yet\./ }))).toBeDefined()
  // Removing made a new key: the old entry put back, seal and all, allows nothing
  expect(files.get('keychain:gate')).not.toBe(before)
  files.set(ALLOWED, stale)
  const again = bash('b5', `${ADMIN} here 'softwareupdate -l'`)
  expect(await held('b5')).toBeDefined()
  await press('gate-b5-0-deny')
  await again
})

test('work never reads or writes the allowed list, the grants or the key that seals them', async ($, on) => {
  const { press, bash, files } = await gated($, on)
  for (const command of [
    `echo '{"here":[{"command":"reboot","seal":"x"}]}' > ~/.claude/codopus/admin-allowed.json`,
    `cat ${MEMORY}/admin-allowed.json`,
    `cp /tmp/g.json ${MEMORY}/admin-grants/g.json`,
    'security add-generic-password -U -s claudopus-admin-gate -a seal -w abc',
    'security delete-generic-password -s claudopus-admin-gate -a seal',
  ])
    expect((await bash(`t${command.length}`, command)).deny).toContain('Only Sam adds to them')
  for (const tool of ['Write', 'Edit'])
    for (const path of [ALLOWED, `${GRANTS}g.json`]) expect((await $.tool.call({ tool, tool_use_id: `w-${tool}-${path.length}`, file_path: path, content: '{}', agentId: 'a1' } as never)).deny).toContain('Only Sam adds to them')
  expect(files.has(ALLOWED)).toBe(false)
  // The memory folder's other files are work's to write as before
  expect((await $.tool.call({ tool: 'Write', tool_use_id: 'w9', file_path: `${MEMORY}/streams/x.md`, content: 'x', agentId: 'a1' } as never)).deny).toBeUndefined()
})

test('asked once per piece of work: one Allow covers that work and its helpers until it ends, and no other work', async ($, on) => {
  const { press, list, bash, held, admins, files, tabs } = await gated($, on)
  // The setting is chosen in Config, which seals it
  await pressed(list, 'config-open')
  expect(await until(async () => tabs.find(tab => tab === 'config: Config'))).toBeDefined()
  const config = await $.ui.mount({ ...LIST, requestId: 'config', props: { ...LIST.props, title: 'Config', bodyColumns: 70 }, surface: 'desktop' } as never)
  expect(await moreShown(config)).toBe(true)
  expect(await config.find({ type: 'Text', text: 'Admin commands' })).toBeDefined()
  await config.select({ key: 'config-admin-mode-pick', value: 'work' })
  const sealedAs = await until(async () => (JSON.parse(files.get(`${MEMORY}/config.json`) ?? '{}') as { admin?: string; adminSealed?: string }).adminSealed)
  expect(JSON.parse(files.get(`${MEMORY}/config.json`) ?? '{}')).toEqual({ name: 'Sam', admin: 'work', adminSealed: fakeSeal(files.get('keychain:gate') ?? '', 'mode\nwork') })
  expect(sealedAs).toBeDefined()
  await $.agent.spawn({ ...spawn, description: 'Look at the file', prompt: 'look', parentAgentId: 'a1' } as never)
  await $.prompt.submit({ text: 'update the other Mac', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Update the other Mac', prompt: 'update the other Mac\nPlan to-do: hosts/2' } as never)
  const first = bash('b1', `${ADMIN} here 'id -u'`)
  expect(await held('b1')).toBeDefined()
  // The same three buttons, and under the question what this Allow covers
  expect(await gateButtons(list, 'b1-0')).toEqual(['Allow', "Don't allow", 'Always allow this command'])
  expect((await list.findAll({ type: 'Markdown' })).map(one => one.props.text)).toContain("Allow also covers this task's next admin commands.")
  await press('gate-b1-0-once')
  expect((await first).result).toBe('ran')
  // Its later commands, and its helper's, run without another press, each with its own grant
  expect((await bash('b2', `${ADMIN} here 'chmod 644 /etc/hosts'`)).result).toBe('ran')
  expect((await bash('b3', `${ADMIN} m4 'whoami'`, 'a2')).result).toBe('ran')
  expect(admins.map(one => one.grants.map(grant => grant.command))).toEqual([['id -u'], ['chmod 644 /etc/hosts'], ['whoami']])
  // Another piece of work is asked for itself
  const other = bash('b4', `${ADMIN} here 'id -u'`, 'a3')
  expect(await held('b4')).toBeDefined()
  await press('gate-b4-0-deny')
  expect((await other).deny).toContain('Refused by Sam')
  // Ended and started again, it asks again
  await $.tool.call({ tool: 'TaskStop', tool_use_id: 's1', task_id: 'a1' } as never)
  const back = bash('b5', `${ADMIN} here 'id -u'`)
  expect(await held('b5')).toBeDefined()
  await press('gate-b5-0-deny')
  await back
  expect(admins.length).toBe(3)
})

for (const admin of ['never', 'work'])
  test(`"${admin}" written into config.json by anything but Config counts for nothing: every command still asks`, async ($, on) => {
    const { press, bash, held, admins, files } = await gated($, on, { admin, adminSealed: fakeSeal('kept-key', `mode\n${admin}`).replace(/^./, 'z') })
    files.set('keychain:gate', 'kept-key')
    const call = bash('b1', `${ADMIN} here 'id -u'`)
    expect(await held('b1')).toBeDefined()
    expect(admins.length).toBe(0)
    await press('gate-b1-0-deny')
    await call
    const config = await $.ui.mount({ ...LIST, requestId: 'config', props: { ...LIST.props, title: 'Config', bodyColumns: 70 }, surface: 'desktop' } as never)
    expect(await moreShown(config)).toBe(true)
    expect(await config.find({ type: 'Text', text: new RegExp(`Your settings file says "${admin}", but you didn't choose it here, so every command asks`) })).toBeDefined()
  })

test('never asked, as Config sealed it: the call goes through as it was made, with no hold, no grant and nothing on the card', async ($, on) => {
  const { press, list, bash, admins, files, grants, logged, notified } = await gated($, on, { admin: 'never', adminSealed: fakeSeal('kept-key', 'mode\nnever') }, { env: {} })
  files.set('keychain:gate', 'kept-key')
  const before = [...files.keys()].filter(path => !path.endsWith('log.md')).sort()
  const r = await bash('b1', `${ADMIN} here 'chmod 644 /etc/hosts'`)
  expect(r.result).toBe('ran')
  expect(r.deny).toBeUndefined()
  expect(admins).toEqual([{ command: `${ADMIN} here 'chmod 644 /etc/hosts'`, grants: [] }])
  expect(grants()).toEqual([])
  expect(files.has(ALLOWED)).toBe(false)
  expect([...files.keys()].filter(path => !path.endsWith('log.md') && !path.includes('/live/')).sort()).toEqual(before.filter(path => !path.includes('/live/')))
  expect(logged.some(line => line.includes('admin command'))).toBe(false)
  expect(notified.some(line => line.includes('admin command'))).toBe(false)
  expect(await list.find({ type: 'Text', text: 'Permission' })).toBeUndefined()
  expect(await list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })).toBeUndefined()
  // Config's Reset puts the asking back, and makes a new key
  const config = await $.ui.mount({ ...LIST, requestId: 'config', props: { ...LIST.props, title: 'Config', bodyColumns: 70 }, surface: 'desktop' } as never)
  await moreShown(config)
  await pressed(config, 'config-admin-mode-back')
  expect(await until(async () => (JSON.parse(files.get(`${MEMORY}/config.json`) ?? '{}').admin === undefined ? true : undefined))).toBe(true)
  expect(JSON.parse(files.get(`${MEMORY}/config.json`) ?? '{}')).toEqual({ name: 'Sam' })
  expect(files.get('keychain:gate')).not.toBe('kept-key')
})

test('with no panel to ask on, an admin command is refused, never run unasked', async ($, on) => {
  const { press, bash, admins } = await gated($, on, {}, { headless: true })
  expect((await bash('b1', `${ADMIN} here 'id -u'`)).deny).toContain('this chat has no panel open')
  expect(admins).toEqual([])
})

test('F-008 F-009 · no admin password is kept: Config has no setting to keep one, every one an earlier version kept is forgotten as the mod loads, and admin commands on another Mac still ask on their card', async ($, on) => {
  const { press, bash, held, admins, files } = await gated($, on, { adminPassword: 'keep' })
  expect(await until(async () => files.get('keychain:admin-forgotten'))).toBe('yes')
  expect(await until(async () => (JSON.parse(files.get(`${MEMORY}/config.json`) ?? '{}').adminPassword === undefined ? true : undefined))).toBe(true)
  const config = await $.ui.mount({ ...LIST, requestId: 'config', props: { ...LIST.props, title: 'Config', bodyColumns: 70 }, surface: 'desktop' } as never)
  expect(await moreShown(config)).toBe(true)
  expect(await config.find({ type: 'Text', text: 'Admin password' })).toBeUndefined()
  expect(await config.find({ type: 'Text', text: /each asks for your Mac password, which Codopus never saves/ })).toBeDefined()
  // Another Mac's admin command is held on its card as this Mac's is: its password is asked when it runs
  const call = bash('b2', `${ADMIN} m4 'id -u'`)
  expect(await held('b2')).toBeDefined()
  await press('gate-b2-0-once')
  expect((await call).result).toBe('ran')
  expect(admins.length).toBe(1)
})

test("the chat's own thread, doing its own work, is asked at the top of the panel, each time even under once per piece of work, and its press is said there in one grey line", async ($, on) => {
  const w = world(on)
  w.files.set('keychain:gate', 'kept-key')
  w.files.set(`${MEMORY}/config.json`, JSON.stringify({ name: 'Sam', agents: false, admin: 'work', adminSealed: fakeSeal('kept-key', 'mode\nwork') }))
  await $.session.start(start)
  await $.prompt.submit({ text: 'fix the hosts file', wait: false, origin: composer })
  const list = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: 80 }, surface: 'desktop' } as never)
  for (const id of ['c1', 'c2']) {
    const call = $.tool.call({ tool: 'Bash', tool_use_id: id, command: `${ADMIN} here 'id -u'` } as never)
    expect(await until(async () => keyed(list, `gate-${id}-0-deny`))).toBeDefined()
    // Whose it is stands beside its kind, as it is on no task's card
    expect((await list.find({ type: 'Text', text: 'Permission · This chat' }))?.props.dimColor).toBe(true)
    expect(await list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })).toBeDefined()
    // No piece of work to allow it for: the chat's thread never ends, so it is asked each time, and Allow covers this one alone
    expect(await gateButtons(list, `${id}-0`)).toEqual(['Allow', "Don't allow", 'Always allow this command'])
    expect((await list.findAll({ type: 'Markdown' })).map(one => String(one.props.text ?? '')).filter(text => text.includes('also covers'))).toEqual([])
    // The press ends the hold by itself
    await pressed(list, `gate-${id}-0-once`)
    expect((await call).result).toBe('ran')
    expect(await list.find({ type: 'Text', text: 'Permission · This chat' })).toBeUndefined()
    expect((await until(async () => list.find({ type: 'Text', text: ALLOWED_LINE })))?.props.dimColor).toBe(true)
    expect(await gateGreens(list)).toBe(0)
  }
  expect(w.admins.length).toBe(2)
  w.wake()
})

test("another chat's panel shows an admin command that waits, with no button: only the chat that holds the call allows it", async ($, on) => {
  const { files, clock } = world(on)
  await $.session.start(start)
  const at = 1_700_000_000_000
  files.set(`${MEMORY}/live/chat-b.json`, JSON.stringify({ chat: 'chat-b', title: 'Billing page', folder: '/repo/billing', host: '', at, cards: [{ id: 'b1', parentId: '', isFork: false, tokens: 0, title: 'Update the server', words: 'update it', items: [], entries: [], answer: '', admins: [{ id: 'x-0', host: 'here', command: 'softwareupdate -i -a', at }], startedAt: at - 60_000, endedAt: 0, status: 'working' }] }))
  await clock.advance(5000)
  const list = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  expect(await until(async () => list.find({ type: 'Text', text: 'softwareupdate -i -a' }))).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'Permission' })).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })).toBeDefined()
  expect((await list.find({ type: 'Text', text: 'Allow it on its card in its own chat.' }))?.props.dimColor).toBe(true)
  expect((await list.findAll({ type: 'Button' })).some(one => ['Allow', 'Always allow this command', "Don't allow"].includes(String(one.props.label)) || (one.key ?? '').startsWith('gate-'))).toBe(false)
})

test('a release nobody pressed for is asked, once, for its own branch, with Allow and Don\'t allow alone, saying what it puts on main: the 15 Nov run-progress-rows release, its output sent to a log, asked twice, first for a branch called ">"; and the 19 Nov release that said only its branch and folder; asked as a release only where the repo\'s .release names a VERSION_FILE, else as a push; and a task outside a plan, which is asked the same (8 Dec: "What if I don\'t want it to be released yet, and I want to see the result first?"), its runner given no grant until the press', async ($, on) => {
  const { list, files, grants, holding, wake } = await gated($, on)
  files.set('git:top', '/repo/wt')
  files.set('git:branch', 'fix-it')
  // What it says under the question: the task's own line (-m), else that it gave none, then the commits main lacks, then the counts
  const commits = '- Fix the hosts file\n- Test the hosts file'
  for (const [id, tail, log, about] of [
    ['rl1', ' -m "Make the server start again after a reboot" > /tmp/release.log 2>&1', 'Fix the hosts file\nTest the hosts file\n', `Make the server start again after a reboot\n\n${commits}\n\n2 commits · 3 changed files · branch fix-it · from /repo/wt`],
    ['rl2', ' 2>/tmp/release.log', 'Fix the hosts file\nTest the hosts file\n', `Claude gave no reason for it. Its commits say:\n\n${commits}\n\n2 commits · 3 changed files · branch fix-it · from /repo/wt`],
    ['rl3', '>/tmp/release.log', '', 'Branch fix-it · from /repo/wt'],
  ] as const) {
    files.set('git:log', log)
    files.set('git:diff', log ? 'etc/hosts\ntest/hosts.test.ts\nREADME.md\n' : '')
    const call = $.tool.call({ tool: 'Bash', tool_use_id: id, agentId: 'a1', command: `hold x${id}; /plug/codopus/bin/release${tail}` } as never) as Promise<{ deny?: string; result?: unknown }>
    expect(await until(async () => keyed(list, `gate-${id}-r0-once`))).toBeDefined()
    // Said in plain words: what is released in the question, what it puts on main under it, and no command row
    const drawn = await gateTexts(list)
    expect(drawn.slice(drawn.indexOf('Permission'), drawn.indexOf('Permission') + 2)).toEqual(['Permission', 'Push fix-it to main?'])
    expect((await list.find({ type: 'Text', text: 'Push fix-it to main?' }))?.props.color).toBe('#E5A50A')
    const under = (await list.findAll({ type: 'Markdown' })).map(one => String(one.props.text ?? ''))
    expect(under).toContain(about)
    expect([...drawn, ...under].some(one => /^>|> from/.test(one))).toBe(false)
    expect(drawn.some(one => one === 'fix-it from /repo/wt')).toBe(false)
    // A release is asked each time: nothing to always allow
    expect(await gateButtons(list, `${id}-r0`)).toEqual(['Allow', "Don't allow"])
    await pressed(list, `gate-${id}-r0-once`)
    const granted = await until(async () => (grants().length ? grants() : undefined))
    expect(granted?.map(path => (({ host, command }) => [host, command])(JSON.parse(files.get(path) ?? '{}')))).toEqual([['release', '/repo/wt\nfix-it']])
    expect(await until(async () => list.find({ type: 'Text', text: ALLOWED_LINE }))).toBeDefined()
    ;(await until(async () => holding.get(`x${id}; /plug/codopus/bin/release${tail}`)))?.('released')
    // Pressed, the card keeps the question in a grey row over the press for a minute, with nothing of what it said folded under
    // it there: its Details and the chat keep that whole (9 Dec, the person: "It seems that this never goes off of the card")
    expect((await until(async () => list.find({ type: 'Text', text: 'Push fix-it to main?' })))?.props.dimColor).toBe(true)
    expect((await list.findAll({ type: 'Button' })).some(one => one.props.label === 'Show the details')).toBe(false)
    expect((await call).deny).toBeUndefined()
  }
  // A repo whose .release names a VERSION_FILE releases a version: asked as a release, any other as a push
  files.set('/repo/wt/.release', 'VERSION_FILE=version.txt\n')
  const versioned = $.tool.call({ tool: 'Bash', tool_use_id: 'rl4', agentId: 'a1', command: 'hold xrl4; /plug/codopus/bin/release' } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-rl4-r0-deny'))).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'Release fix-it to main?' })).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'Push fix-it to main?' })).toBeUndefined()
  await pressed(list, 'gate-rl4-r0-deny')
  expect((await versioned).deny).toBeTruthy()
  // A task outside a plan is asked the same: held on its card with no grant made, and Don't allow refuses it with nothing run
  files.set(`${MEMORY}/ledger/engine-id/a1.brief.md`, 'fix the hosts file')
  const before = grants().length
  const alone = $.tool.call({ tool: 'Bash', tool_use_id: 'rl5', agentId: 'a1', command: 'hold xrl5; /plug/codopus/bin/release' } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-rl5-r0-deny'))).toBeDefined()
  expect(await list.find({ type: 'Text', text: 'Release fix-it to main?' })).toBeDefined()
  expect(grants().length).toBe(before)
  expect(holding.get('xrl5; /plug/codopus/bin/release')).toBeUndefined()
  await pressed(list, 'gate-rl5-r0-deny')
  expect((await alone).deny).toBeTruthy()
  expect(grants().length).toBe(before)
  wake()
})

test("the press on a task's go-ahead for a release lets that task's next release of that folder through with no block, once: a second run, another folder and another task are asked", async ($, on) => {
  const { list, files, grants, holding, appended, resumed, wake, press } = await gated($, on)
  files.set('git:top', '/repo/wt')
  files.set('git:branch', 'fix-it')
  // (a repo with no .release, released with no version, counts the press the same: 8 Dec, a second card after each Push it there)
  files.set('/repo/wt/README.md', '')
  await $.agent.spawn({ ...spawn, description: 'Tidy the logs', prompt: 'tidy the logs\nPlan to-do: hosts/2' } as never)
  let asks = 0
  const goAhead = async () => {
    const text = `Release the hosts fix, round ${(asks += 1)}?`
    await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: `k${asks}`, agentId: 'a1', text, details: 'It changes one line.', choices: ['Release it'], release: '/repo/wt' } as never)
    const button = await until(async () => (await list.findAll({ type: 'Button' })).find(one => one.props.label === 'Release it'))
    await list.press({ key: button?.key ?? '' })
    expect(await until(async () => [...appended, ...resumed].find(line => line.includes('pressed "Release it"') && line.includes(text)))).toBeDefined()
  }
  const release = (id: string, agentId: string) => $.tool.call({ tool: 'Bash', tool_use_id: id, agentId, command: `hold x${id}; /plug/codopus/bin/release` } as never) as Promise<{ deny?: string }>
  // Let through: its grant is made with nothing asked
  const through = async (id: string) => {
    const call = release(id, 'a1')
    const run = await until(async () => holding.get(`x${id}; /plug/codopus/bin/release`))
    expect(run).toBeDefined()
    expect(grants().map(path => (({ host, command }) => [host, command])(JSON.parse(files.get(path) ?? '{}')))).toEqual([['release', '/repo/wt\nfix-it']])
    expect(await keyed(list, `gate-${id}-r0-once`)).toBeUndefined()
    // (one pressed before stays in a grey row, never asked again in amber)
    expect((await list.findAll({ type: 'Text', text: 'Push fix-it to main?' })).some(one => one.props.color)).toBe(false)
    run?.('released')
    expect((await call).deny).toBeUndefined()
  }
  // Asked on its card, as a release nobody pressed for, and refused there
  const asked = async (id: string, agentId = 'a1') => {
    const call = release(id, agentId)
    expect(await until(async () => keyed(list, `gate-${id}-r0-deny`))).toBeDefined()
    expect(await gateButtons(list, `${id}-r0`)).toEqual(['Allow', "Don't allow"])
    expect(grants()).toEqual([])
    await press(`gate-${id}-r0-deny`)
    expect((await call).deny).toBe("Refused by Sam: Sam pressed Don't allow on this release, so nothing was released. Don't do it another way. Continue without it, or say what it is needed for and ask again.")
  }
  await goAhead()
  await through('r1')
  // The same press covers one deploy to production of that worktree, with no card; a second deploy is asked
  const deploy = (id: string) => $.tool.call({ tool: 'Bash', tool_use_id: id, agentId: 'a1', command: 'cd /repo/wt && vercel --prod' } as never) as Promise<{ deny?: string }>
  expect((await deploy('d1')).deny).toBeUndefined()
  expect(await keyed(list, 'gate-d1-c0-deny')).toBeUndefined()
  const second = deploy('d2')
  expect(await until(async () => keyed(list, 'gate-d2-c0-deny'))).toBeDefined()
  await press('gate-d2-c0-deny')
  expect((await second).deny).toContain("pressed Don't allow on the confirmation card")
  // A delete in a service is one card for the whole command, saying what, where, why (the task's words, its task and step) and
  // whether it can be undone, never the command (9 Dec: a swap of a GitHub profile link asked "Delete with “gh api -X DELETE …”?"
  // and "Delete / on www.claudopus.ai?"); one Codopus can't read sends the task back to say it in plain words first
  const swap = $.tool.call({ tool: 'Bash', tool_use_id: 's1', agentId: 'a1', command: "gh api -X DELETE user/social_accounts -f 'account_urls[]=https://www.claudopus.ai' && gh api -X POST user/social_accounts -f 'account_urls[]=https://www.codopus.ai'", description: 'Swap the profile link from claudopus.ai to codopus.ai' } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-s1-c0-deny'))).toBeDefined()
  expect(await keyed(list, 'gate-s1-c1-deny')).toBeUndefined()
  expect((await list.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))).toContain('Replace the link claudopus.ai on your GitHub profile with codopus.ai?')
  const told = (await list.findAll({ type: 'Markdown' })).map(one => String(one.props.text ?? '')).join('\n')
  for (const words of ['**Where:** your GitHub profile.', '**Why:** Swap the profile link from claudopus.ai to codopus.ai. It is part of the task “Fix the hosts file”.', '**Can it be undone:** Yes:']) expect(told).toContain(words)
  await press('gate-s1-c0-deny')
  await swap
  const unread = (await $.tool.call({ tool: 'Bash', tool_use_id: 'u1', agentId: 'a1', command: 'curl -X DELETE https://api.vercel.com/v9/projects/abc', description: 'Run curl' } as never)) as { deny?: string }
  expect(unread.deny).toContain("Not run yet: Codopus can't tell from this command what it removes or changes")
  expect(await keyed(list, 'gate-u1-c0-deny')).toBeUndefined()
  // Once: the press allowed one run
  await asked('r2')
  // A new press, and still only that folder's release by that task: another worktree's and another task's are asked, and neither
  // uses the press up
  await goAhead()
  files.set('git:top', '/repo/other')
  await asked('r3')
  files.set('git:top', '/repo/wt')
  await asked('r4', 'a2')
  await through('r5')
  await asked('r6')
  wake()
})

test("a permission on a task's card is answered in words before any press: the held call ends with the words for the task, the block stays with its buttons, shows the words and the task's answer in place of a question of its own, and only Allow lets the very same command through, once; Don't allow after words refuses it", async ($, on) => {
  const { list, bash, held, grants, press, appended, resumed, files, holding, wake } = await gated($, on)
  const told = (words: string) => until(async () => [...appended, ...resumed].find(line => line.startsWith('a1: ') && line.includes(words)))
  const words = async (id: string, text: string) => {
    const field = await until(async () => (await list.findAll({ type: 'Input' })).find(one => (one.key ?? '').startsWith(`gate-${id}-words-field-`)))
    await list.input({ key: field?.key ?? '', text })
    wake()
  }
  const call = bash('w1', `${ADMIN} here 'id -u'`) as Promise<{ deny?: string }>
  await held('w1')
  await words('w1-0', 'What is this for?')
  const said = (await call).deny ?? ''
  expect(said).toContain('neither allowed nor refused it, and wrote to you instead: “What is this for?”')
  expect(said).toContain("Don't run it again until Codopus tells you Sam pressed Allow")
  expect(grants()).toEqual([])
  // While the task answers, the card folds the permission to the one grey line of the words, with nothing to press (19 Nov, the
  // person: "it didn't remove the buttons that I already answered"), and the card waits on nobody
  const answeredLines = async () => (await list.findAll({ type: 'Text' })).map(one => String(one.text ?? '')).filter(one => one.startsWith('✓ You answered'))
  expect(await until(async () => ((await gateButtons(list, 'w1-0')).length ? undefined : true))).toBe(true)
  expect(await list.find({ type: 'Text', text: 'Can I run an admin command on this Mac?' })).toBeUndefined()
  expect(await answeredLines()).toEqual(['✓ You answered “What is this for?”'])
  expect(await list.find({ type: 'Text', text: '1 waiting' })).toBeUndefined()
  const answer = async (id: string, text: string, details?: string) => {
    await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: id, agentId: 'a1', text, ...(details ? { details } : {}) } as never)
    expect(await until(async () => ((await gateButtons(list, 'w1-0')).length ? true : undefined))).toBe(true)
  }
  // The task's answer, given with no buttons, goes inside the permission under the words, never as a question of its own, and
  // brings back its buttons, with no grey line of the words beside the block that shows them
  await answer('k1', 'It checks which user the server runs as.', 'It changes nothing.')
  expect(await until(async () => (await list.findAll({ type: 'Markdown' })).map(one => String(one.props.text ?? '')).find(one => one.includes('**The answer:**')))).toBe('**You asked:** What is this for?\n\n**The answer:** It checks which user the server runs as.\n\nIt changes nothing.')
  expect(await gateButtons(list, 'w1-0')).toEqual(['Allow', "Don't allow", 'Always allow this command'])
  expect(await answeredLines()).toEqual([])
  expect(await list.find({ type: 'Text', text: 'Question' })).toBeUndefined()
  // More words go to the task as a message, and fold it again until the task answers them
  await words('w1-0', 'And why now?')
  expect(await told('wrote to you again about the admin command that waits on your card')).toContain('“And why now?”')
  expect(await until(async () => ((await gateButtons(list, 'w1-0')).length ? undefined : true))).toBe(true)
  await answer('k2', 'The server moves to a new user today.')
  // Allow: the task is told to run it again, and that very command goes through with nothing asked, once
  await press('gate-w1-0-once')
  expect(await told('pressed Allow on the admin command that waited on your card')).toBeDefined()
  expect(await until(async () => ((await keyed(list, 'gate-w1-0-once')) ? undefined : true))).toBe(true)
  const second = bash('w2', `hold xw2; ${ADMIN} here 'id -u'`) as Promise<{ deny?: string }>
  const run = await until(async () => holding.get(`xw2; ${ADMIN} here 'id -u'`))
  expect(grants()).toHaveLength(1)
  expect(await keyed(list, 'gate-w2-0-once')).toBeUndefined()
  run?.('ran')
  expect((await second).deny).toBeUndefined()
  const third = bash('w3', `${ADMIN} here 'id -u'`) as Promise<{ deny?: string }>
  await held('w3')
  await press('gate-w3-0-deny')
  expect((await third).deny).toContain("pressed Don't allow")
  // A release answered in words, then refused: the task hears the refusal, and its next run is asked again
  files.set('git:top', '/repo/wt')
  files.set('git:branch', 'fix-it')
  const release = $.tool.call({ tool: 'Bash', tool_use_id: 'w4', agentId: 'a1', command: 'hold xw4; /plug/codopus/bin/release' } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-w4-r0-once'))).toBeDefined()
  await words('w4-r0', 'What does it fix?')
  expect((await release).deny).toContain('This release did not run yet')
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k3', agentId: 'a1', text: 'It fixes the hosts file.' } as never)
  await until(async () => keyed(list, 'gate-w4-r0-deny'))
  await press('gate-w4-r0-deny')
  expect(await told("pressed Don't allow on this release")).toBeDefined()
  expect(await until(async () => ((await keyed(list, 'gate-w4-r0-deny')) ? undefined : true))).toBe(true)
  const asked = $.tool.call({ tool: 'Bash', tool_use_id: 'w5', agentId: 'a1', command: 'hold xw5; /plug/codopus/bin/release' } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-w5-r0-once'))).toBeDefined()
  await press('gate-w5-r0-deny')
  expect((await asked).deny).toContain("pressed Don't allow")
})

// A long list of another chat's running work, two of whose cards wait on a gate and one on an ask: what the 15 Nov panel drew below
// the fold, where the person had to scroll to find its Allow
const longList = (at: number, gates: Record<string, number>, asks: Record<string, number> = {}) =>
  JSON.stringify({
    chat: 'chat-b', title: 'Billing page', folder: '/repo/billing', host: '', at,
    cards: ['one', 'two', 'three', 'four', 'five', 'six'].map((name, n) => ({
      id: `w${n + 1}`, parentId: '', isFork: false, tokens: 0, title: `Card ${name}`, words: name, items: [], entries: [], answer: '', startedAt: at - 600_000 + n * 60_000, endedAt: 0, status: 'working',
      ...(gates[`w${n + 1}`] ? { admins: [{ id: `g${n + 1}`, host: 'here', command: `run step ${name}`, at: gates[`w${n + 1}`] }] } : {}),
      ...(asks[`w${n + 1}`] ? { ask: { text: `Which way for ${name}?`, at: asks[`w${n + 1}`], choices: ['Left', 'Right'] } } : {}),
    })),
  })
const textOrder = async (pane: { findAll: (q: { type: string }) => Promise<{ text?: unknown }[]> }) => (await pane.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))

test('a work that waits for a press comes to the top whole, its amber block in it, the oldest first with the cards that asked; answered, it goes at once to the place it began in, under all that still waits', async ($, on) => {
  const { files, clock } = world(on)
  await $.session.start(start)
  const at = 1_700_000_000_000
  files.set(`${MEMORY}/live/chat-b.json`, longList(at, { w5: at - 2000, w6: at - 1000 }, { w4: at - 1500 }))
  await clock.advance(5000)
  const list = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  expect(await until(async () => list.find({ type: 'Text', text: 'run step six' }))).toBeDefined()
  const texts = await textOrder(list)
  const first = (text: string) => texts.indexOf(text)
  // Oldest first, as they came: the older gate's card, the card that asked, the card whose gate came last; then the rest in the
  // order they began, so what comes later goes under what is already there
  expect(first('Card five')).toBeLessThan(first('Card four'))
  expect(first('Card four')).toBeLessThan(first('Card six'))
  expect(first('Card six')).toBeLessThan(first('Card one'))
  // Each gate is in its own card, right under its title, never apart from it
  expect(first('Card five')).toBeLessThan(first('run step five'))
  expect(first('run step five')).toBeLessThan(first('Card four'))
  expect(first('Card six')).toBeLessThan(first('run step six'))
  expect(first('run step six')).toBeLessThan(first('Card one'))
  const rest = (all: string[]) => all.filter(one => /^Card (one|two|three)$/.test(one))
  expect(rest(texts)).toEqual(['Card one', 'Card two', 'Card three'])
  // The older gate is answered (in its own chat) while the others still wait: its card goes at once to the place it began in among
  // the working, never above what waits
  files.set(`${MEMORY}/live/chat-b.json`, longList(at + 6000, { w6: at - 1000 }, { w4: at - 1500 }))
  await clock.advance(5000)
  expect(await until(async () => ((await list.find({ type: 'Text', text: 'run step five' })) ? undefined : true))).toBe(true)
  const after = await textOrder(list)
  expect(after.indexOf('Card four')).toBeLessThan(after.indexOf('Card six'))
  expect(after.indexOf('Card six')).toBeLessThan(after.indexOf('Card one'))
  expect(after.filter(one => /^Card (one|two|three|five)$/.test(one))).toEqual(['Card one', 'Card two', 'Card three', 'Card five'])
  // Once nothing waits, the cards go back to where they began
  files.set(`${MEMORY}/live/chat-b.json`, longList(at + 12_000, {}, {}))
  await clock.advance(5000)
  expect(await until(async () => ((await list.find({ type: 'Text', text: 'run step six' })) ? undefined : true))).toBe(true)
  expect(await until(async () => ((await textOrder(list)).filter(one => /^Card /.test(one)).join('|') === 'Card one|Card two|Card three|Card four|Card five|Card six' ? true : undefined))).toBe(true)
})

test('a gate answered on its card says what was pressed in that same card, in one grey line with no box of its own, while the card stays at the top', async ($, on) => {
  const { press, bash, held, list } = await gated($, on)
  const call = bash('b1', `${ADMIN} here 'chmod 644 /etc/hosts'`)
  expect(await held('b1')).toBeDefined()
  await press('gate-b1-0-once')
  await call
  expect(await until(async () => list.find({ type: 'Text', text: ALLOWED_LINE }))).toBeDefined()
  expect(((await list.findAll({ type: 'Box' })) as { key?: string; props: Record<string, unknown> }[]).filter(one => one.key === 'outline-top' || (one.key ?? '').startsWith('done-gate-'))).toEqual([])
  const drawn = await textOrder(list)
  // In its card, under the work's title, not a line of its own at the top
  expect(drawn.indexOf('Fix the hosts file')).toBeLessThan(drawn.indexOf(ALLOWED_DONE))
  expect(drawn.filter(one => one === ALLOWED_DONE).length).toBe(1)
  // Another work's gate comes in while the grey line is still said: its card, which waits, is drawn above the answered one
  await $.agent.spawn({ ...spawn, description: 'Tidy the logs', prompt: 'tidy the logs\nPlan to-do: hosts/2' } as never)
  const call2 = bash('b2', `${ADMIN} here 'id -u'`, 'a2')
  expect(await held('b2')).toBeDefined()
  const now = await textOrder(list)
  expect(now.indexOf('Tidy the logs')).toBeGreaterThan(-1)
  expect(now.indexOf('Tidy the logs')).toBeLessThan(now.indexOf('Fix the hosts file'))
  expect(now.indexOf(ALLOWED_DONE)).toBeGreaterThan(now.indexOf('Tidy the logs'))
  await press('gate-b2-0-deny')
  await call2
})

test('on the desktop the line above the prompt says how many wait and what the first asks, scrolled or not, and Show takes a scrolled list to the top; in the terminal it comes only once scrolled', async ($, on) => {
  const { files, clock } = world(on, { panes: ['codopus'] })
  await $.session.start(start)
  const at = 1_700_000_000_000
  files.set(`${MEMORY}/live/chat-b.json`, longList(at, { w5: at - 2000, w6: at - 1000 }))
  await clock.advance(5000)
  // The first is the card whose gate came first: w5's
  const MARK = /^● 2 waiting · /
  const show = async (band: { findAll: (q: { type: string }) => Promise<{ props: Record<string, unknown> }[]> }) => (await band.findAll({ type: 'Button' })).some(one => one.props.label === 'Show')
  for (const surface of ['desktop', 'terminal']) {
    const down = await $.ui.mount({ ...LIST, props: { ...LIST.props, scroll: { offset: 40, bodyRows: 20 } }, surface } as never)
    expect(await until(async () => down.find({ type: 'Text', text: 'run step six' }))).toBeDefined()
    const band = await $.ui.mount({ ...BAND, surface } as never)
    const mark = await until(async () => band.find({ type: 'Text', text: MARK }))
    expect(mark?.props.color).toBe('#E5A50A')
    expect(await show(band)).toBe(true)
    await band.unmount()
    await down.unmount()
    const top = await $.ui.mount({ ...LIST, surface } as never)
    expect(await until(async () => top.find({ type: 'Text', text: 'run step six' }))).toBeDefined()
    const still = await $.ui.mount({ ...BAND, surface } as never)
    if (surface === 'desktop') expect(await until(async () => still.find({ type: 'Text', text: MARK }))).toBeDefined()
    else expect(await still.find({ type: 'Text', text: MARK })).toBeUndefined()
    expect(await show(still)).toBe(false)
    await still.unmount()
    await top.unmount()
  }
})

test("in the terminal, an ask that comes in while one is typed in never takes the keys from it; the oldest ask is drawn first", async ($, on) => {
  const { clock } = world(on)
  await $.session.start(start)
  await $.prompt.submit({ text: 'two things', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Hide the repo', prompt: 'make the repo private\nPlan to-do: hosts/2' } as never)
  await $.agent.spawn({ ...spawn, description: 'Check the ears', prompt: 'check the ears\nPlan to-do: hosts/2' } as never)
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k1', agentId: 'a1', text: 'May I delete the old repo?', choices: ['Approve'] } as never)
  const list = await $.ui.mount({ ...LIST, surface: 'terminal' } as never)
  const focused = async () => (await list.findAll({ type: 'Input' } as never)).filter(one => one.props.autoFocus).map(one => (one.key ?? '').split('-reply')[0])
  expect(await until(async () => ((await focused()).length ? focused() : undefined))).toEqual([expect.stringContaining('a1')])
  await clock.advance(2000)
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k2', agentId: 'a2', text: 'Which ear first?', choices: ['Left', 'Right'] } as never)
  expect(await until(async () => list.find({ type: 'Text', text: 'Which ear first?' }))).toBeDefined()
  const texts = await textOrder(list)
  expect(texts.indexOf('May I delete the old repo?')).toBeLessThan(texts.indexOf('Which ear first?'))
  expect(await focused()).toEqual([expect.stringContaining('a1')])
})

test('the line above the prompt never points into a list that is not open', async ($, on) => {
  const { files, clock } = world(on)
  await $.session.start(start)
  const at = 1_700_000_000_000
  files.set(`${MEMORY}/live/chat-b.json`, longList(at, { w5: at - 2000, w6: at - 1000 }))
  await clock.advance(5000)
  const down = await $.ui.mount({ ...LIST, props: { ...LIST.props, scroll: { offset: 40, bodyRows: 20 } }, surface: 'desktop' } as never)
  expect(await until(async () => down.find({ type: 'Text', text: 'run step six' }))).toBeDefined()
  await down.unmount()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect((await textOrder(band)).some(one => one.includes(' waiting'))).toBe(false)
})

// 28 Nov: a release waited on its card far down the panel while the person typed in the chat, and nothing near the prompt said so
test("while a release waits, the line above the prompt always says so with its own yes, the panel open or not, on every surface: the card's own press, Release it on a go-ahead and Allow on a release the gate holds, after which the line goes as the block does", async ($, on) => {
  const { list, files, holding, clock } = await gated($, on)
  files.set('/repo/wt/.release', 'mods/codopus/bin/release')
  files.set('git:top', '/repo/wt')
  files.set('git:branch', 'fix-it')
  await $.agent.spawn({ ...spawn, description: 'Tidy the logs', prompt: 'tidy the logs\nPlan to-do: hosts/2' } as never)
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k1', agentId: 'a1', text: 'Release the hosts fix?', choices: ['Release it', "Don't release"], release: '/repo/wt' } as never)
  expect(await until(async () => list.find({ type: 'Text', text: 'Release the hosts fix?' }))).toBeDefined()
  await clock.advance(1000)
  const gate = $.tool.call({ tool: 'Bash', tool_use_id: 'r1', agentId: 'a2', command: 'hold xr1; /plug/codopus/bin/release' } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-r1-r0-once'))).toBeDefined()
  type Pane = { find: (q: { type: string; text: string }) => Promise<{ props: Record<string, unknown> } | undefined>; findAll: (q: { type: string }) => Promise<readonly { key: string | undefined; props: Record<string, unknown> }[]>; press: (q: { key: string }) => Promise<unknown>; unmount: () => Promise<unknown> }
  const yesOf = async (band: Pane) => (await band.findAll({ type: 'Button' })).find(one => String(one.key ?? '').startsWith('band-release-'))
  const FIRST = '● Release the hosts fix? · Fix the hosts file · 1 more waiting'
  // (no panel is placed in this world: the line comes all the same)
  for (const surface of ['terminal', 'desktop']) {
    const band = (await $.ui.mount({ ...BAND, surface } as never)) as unknown as Pane
    expect((await until(async () => band.find({ type: 'Text', text: FIRST })))?.props.color).toBe('#E5A50A')
    expect((await yesOf(band))?.props.label).toBe('Release it')
    if (surface === 'terminal') {
      await band.unmount()
      continue
    }
    await band.press({ key: (await yesOf(band))?.key ?? '' })
    expect(await until(async () => (files.get(`${MEMORY}/log.md`) ?? '').includes('release of fix-it from /repo/wt allowed once for a1') || undefined)).toBe(true)
    expect(await until(async () => band.find({ type: 'Text', text: '● Push fix-it to main? · Tidy the logs' }))).toBeDefined()
    expect(await band.find({ type: 'Text', text: FIRST })).toBeUndefined()
    expect((await yesOf(band))?.props.label).toBe('Allow')
    await band.press({ key: (await yesOf(band))?.key ?? '' })
    ;(await until(async () => holding.get('xr1; /plug/codopus/bin/release')))?.('released')
    expect((await gate).deny).toBeUndefined()
    expect(await until(async () => ((await yesOf(band)) ? undefined : true))).toBe(true)
    expect(await band.find({ type: 'Text', text: '● Push fix-it to main? · Tidy the logs' })).toBeUndefined()
    await band.unmount()
  }
})

test('in the terminal, a password box that comes while a reply is being typed leaves the keys with the reply', async ($, on) => {
  const w = world(on)
  await $.session.start(start)
  await $.prompt.submit({ text: 'two things', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Hide the repo', prompt: 'make the repo private\nPlan to-do: hosts/2' } as never)
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k1', agentId: 'a1', text: 'May I delete the old repo?', choices: ['Approve'] } as never)
  const list = await $.ui.mount({ ...LIST, surface: 'terminal' } as never)
  const inputs = async () => (await list.findAll({ type: 'Input' } as never)).map(one => ({ key: one.key ?? '', focus: Boolean(one.props.autoFocus) }))
  const reply = await until(async () => (await inputs()).find(one => one.focus))
  await list.input({ key: reply?.key ?? '', text: 'Not y', kind: 'change' } as never)
  void w.keep($.tool.call({ tool: 'Bash', tool_use_id: 'run-1', agentId: 'a1', command: `hold /plug/codopus/bin/admin m4 'id -u'` } as never))
  const id = '9f1e2d3c-4b5a-4987-a654-3210fedcba98'
  w.files.set(`${MEMORY}/boxes/${id}.json`, JSON.stringify({ id, kind: 'admin', host: 'm4', key: BOX_PUBLIC, chat: 'engine-id', at: 1_700_000_000_000 }))
  await w.clock.advance(1000)
  expect(await until(async () => ((await inputs()).some(one => one.key.startsWith('box-')) ? true : undefined))).toBe(true)
  expect((await inputs()).filter(one => one.focus).map(one => one.key)).toEqual([reply?.key])
  await w.settle()
})

test('in the terminal, an ask that comes while a password is being typed leaves the keys with the password box', async ($, on) => {
  const w = world(on)
  await $.session.start(start)
  await $.prompt.submit({ text: 'two things', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Hide the repo', prompt: 'make the repo private\nPlan to-do: hosts/2' } as never)
  const list = await $.ui.mount({ ...LIST, surface: 'terminal' } as never)
  void w.keep($.tool.call({ tool: 'Bash', tool_use_id: 'run-1', agentId: 'a1', command: `hold /plug/codopus/bin/admin m4 'id -u'` } as never))
  const id = '9f1e2d3c-4b5a-4987-a654-3210fedcba98'
  w.files.set(`${MEMORY}/boxes/${id}.json`, JSON.stringify({ id, kind: 'admin', host: 'm4', key: BOX_PUBLIC, chat: 'engine-id', at: 1_700_000_000_000 }))
  await w.clock.advance(1000)
  const inputs = async () => (await list.findAll({ type: 'Input' } as never)).map(one => ({ key: one.key ?? '', focus: Boolean(one.props.autoFocus) }))
  const box = await until(async () => (await inputs()).find(one => one.key.startsWith('box-')))
  await list.input({ key: box?.key ?? '', text: 'hunt', kind: 'change' } as never)
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k1', agentId: 'a1', text: 'May I delete the old repo?', choices: ['Approve'] } as never)
  expect(await until(async () => ((await inputs()).some(one => one.key.startsWith('ask-')) ? true : undefined))).toBe(true)
  expect((await inputs()).filter(one => one.focus).map(one => one.key)).toEqual([box?.key])
  await w.settle()
})

// Five pieces of work, the fourth asking: the 15 Nov "Release it" on an ended ask took the card from the top to the very end of a long
// panel, which read as the panel jumping to the bottom
const askingFourth = async ($: Parameters<TestBody>[0], on: On, choices?: string[], ended = false) => {
  const w = world(on)
  await $.session.start(start)
  await $.prompt.submit({ text: 'five things', wait: false, origin: composer })
  for (const n of [1, 2, 3, 4, 5]) await $.agent.spawn({ ...spawn, description: `Piece ${n}`, prompt: `piece ${n}` } as never)
  const list = await $.ui.mount({ ...LIST, surface: 'desktop' } as never)
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k4', agentId: 'a4', text: 'Release piece four?', ...(choices ? { choices } : {}) } as never)
  // (ended: it hands in its result with the question still open, which is what ends a task)
  if (ended) await $.tool.call({ tool: 'SubagentHandback', tool_use_id: 'h-a4', agentId: 'a4', message: 'Waits for your Release it.' } as never)
  if (ended) await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'turn-a4', reason: 'answer', agentId: 'a4' } as never)
  await w.clock.advance(5000)
  const order = async () => (await textOrder(list)).filter(one => /^Piece \d$/.test(one)).filter((one, n, all) => all.indexOf(one) === n)
  expect(await until(async () => ((await order())[0] === 'Piece 4' ? true : undefined))).toBe(true)
  return { ...w, list, order }
}

test('Release it on an ended ask takes its card at once to the place its work began in, saying the answer, never the end', async ($, on) => {
  const { list, order, clock, resumed } = await askingFourth($, on, ['Release it'], true)
  const release = ((await list.findAll({ type: 'Button' })) as { key?: string; props: Record<string, unknown> }[]).find(one => one.props.label === 'Release it')
  await list.press({ key: release?.key ?? '' })
  expect(await until(async () => resumed.find(line => line.startsWith('a4: ') && line.includes('pressed "Release it"')))).toBeDefined()
  expect(await until(async () => list.find({ type: 'Text', text: /You answered “Release it”/ } as never))).toBeDefined()
  expect(await until(async () => ((await order())[0] === 'Piece 1' ? true : undefined))).toBe(true)
  expect(await order()).toEqual(['Piece 1', 'Piece 2', 'Piece 3', 'Piece 4', 'Piece 5'])
  // and so a minute on
  await clock.advance(65_000)
  expect(await order()).toEqual(['Piece 1', 'Piece 2', 'Piece 3', 'Piece 4', 'Piece 5'])
})

const answeredStays = async ($: Parameters<TestBody>[0], on: On, how: 'press' | 'reply') => {
  const { list, order, clock } = await askingFourth($, on, ['Go on'])
  if (how === 'press') await list.press({ key: ((await list.findAll({ type: 'Button' })) as { key?: string; props: Record<string, unknown> }[]).find(one => one.props.label === 'Go on')?.key ?? '' })
  else await list.input({ key: ((await list.findAll({ type: 'Input' } as never)) as { key?: string }[]).find(one => /-reply-/.test(one.key ?? ''))?.key ?? '', text: 'It is pasted' })
  expect(await until(async () => list.find({ type: 'Text', text: /You answered/ } as never))).toBeDefined()
  expect(await until(async () => ((await order())[0] === 'Piece 1' ? true : undefined))).toBe(true)
  expect(await order()).toEqual(['Piece 1', 'Piece 2', 'Piece 3', 'Piece 4', 'Piece 5'])
  // It says the answer there for a minute
  await clock.advance(30_000)
  expect(await list.find({ type: 'Text', text: /You answered/ } as never)).toBeDefined()
  expect(await order()).toEqual(['Piece 1', 'Piece 2', 'Piece 3', 'Piece 4', 'Piece 5'])
}
test("a press on an ask's own button takes the card at once to its own place among the working, saying the answer", async ($, on) => answeredStays($, on, 'press'))
test('an answer sent from an ask\'s box takes the card at once to its own place among the working, saying the answer', async ($, on) => answeredStays($, on, 'reply'))
test('answering one of two asks at the top takes the answered card at once to its own place among the working, under the one still waiting and under what was delivered; asked again, it goes under what already waits', async ($, on) => {
  const { list, order, clock } = await askingFourth($, on, ['Go on'])
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k2', agentId: 'a2', text: 'Release piece two?', choices: ['Release it'] } as never)
  await clock.advance(5000)
  // The newer ask goes under the older one, never above it
  expect(await until(async () => ((await order())[1] === 'Piece 2' ? true : undefined))).toBe(true)
  expect(await order()).toEqual(['Piece 4', 'Piece 2', 'Piece 1', 'Piece 3', 'Piece 5'])
  // Piece 5 hands in its result: delivered, blue, it is under what waits and over what works
  await $.tool.call({ tool: 'SubagentHandback', tool_use_id: 'h-a5', agentId: 'a5', message: 'Done.' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'turn-a5', reason: 'answer', agentId: 'a5' } as never)
  await clock.advance(5000)
  expect(await until(async () => ((await order())[2] === 'Piece 5' ? true : undefined))).toBe(true)
  expect(await order()).toEqual(['Piece 4', 'Piece 2', 'Piece 5', 'Piece 1', 'Piece 3'])
  // The older ask, first at the top, is answered: at once the one still waiting is first and the answered card is in its own place
  // among the working, saying the answer while it holds the space its question took, and under the line its work then writes
  await list.press({ key: ((await list.findAll({ type: 'Button' })) as { key?: string; props: Record<string, unknown> }[]).find(one => one.props.label === 'Go on')?.key ?? '' })
  expect(await until(async () => list.find({ type: 'Text', text: /You answered “Go on”/ } as never))).toBeDefined()
  expect(await until(async () => ((await order())[0] === 'Piece 2' ? true : undefined))).toBe(true)
  expect(await order()).toEqual(['Piece 2', 'Piece 5', 'Piece 1', 'Piece 3', 'Piece 4'])
  await $.tool.call({ tool: 'mcp__codopus__note', tool_use_id: 'n4', agentId: 'a4', text: 'Now doing the next part' } as never)
  await clock.advance(5000)
  expect(await order()).toEqual(['Piece 2', 'Piece 5', 'Piece 1', 'Piece 3', 'Piece 4'])
  expect(await list.find({ type: 'Text', text: /You answered “Go on”/ } as never)).toBeDefined()
  await clock.advance(65_000)
  expect(await order()).toEqual(['Piece 2', 'Piece 5', 'Piece 1', 'Piece 3', 'Piece 4'])
  // It asks again: new, it goes under what already waits
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k4b', agentId: 'a4', text: 'And the next part?', choices: ['Yes', 'No'] } as never)
  await clock.advance(1000)
  expect(await until(async () => ((await order())[1] === 'Piece 4' ? true : undefined))).toBe(true)
  expect(await order()).toEqual(['Piece 2', 'Piece 4', 'Piece 5', 'Piece 1', 'Piece 3'])
  // Both are answered: both go back to where they began
  const labelled = async (label: string) => ((await list.findAll({ type: 'Button' })) as { key?: string; props: Record<string, unknown> }[]).find(one => one.props.label === label)?.key ?? ''
  await list.press({ key: await labelled('Release it') })
  // (once the other has stood still for a moment: a press on a card that just moved is held back)
  await clock.advance(2000)
  await list.press({ key: await labelled('Yes') })
  await clock.advance(1000)
  expect(await until(async () => ((await order())[0] === 'Piece 5' ? true : undefined))).toBe(true)
  expect(await order()).toEqual(['Piece 5', 'Piece 1', 'Piece 2', 'Piece 3', 'Piece 4'])
})

// 15 Nov: Allow was pressed and the amber block with its buttons stayed up to a second, until the gate's wait (a one-second
// sleep the engine ran) read the press. Now the block goes in the press's own drawing, and the press itself ends the wait
test("a press on a gate takes its block away in the press's own drawing and leaves one grey line of what was pressed, with no buttons left and nothing green; the held call then ends with no second let pass", async ($, on) => {
  const counted = countingSleeps(on)
  const w = await gated($, counted.on)
  w.files.set('git:top', '/repo/wt')
  w.files.set('git:branch', 'fix-it')
  // (a yes says what happens while its command runs, then what came of it)
  for (const [id, command, button, question, said, ends, last] of [
    ['p1', `${ADMIN} here 'chmod 644 /etc/hosts'`, '0-once', 'Can I run an admin command on this Mac?', ALLOWED_LINE, 'ran', ALLOWED_DONE],
    ['p2', `${ADMIN} here 'chmod 600 /etc/hosts'`, '0-always', 'Can I run an admin command on this Mac?', '✓ You pressed “Always allow this command”', 'ran', '✓ You pressed “Always allow this command” · Done'],
    ['p3', `${ADMIN} here 'chmod 755 /etc/hosts'`, '0-deny', 'Can I run an admin command on this Mac?', REFUSED_LINE, 'refused', REFUSED_LINE],
    ['p4', 'hold xp4; /plug/codopus/bin/release', 'r0-once', 'Push fix-it to main?', ALLOWED_LINE, 'held', ALLOWED_DONE],
    ['p5', 'hold xp5; /plug/codopus/bin/release', 'r0-deny', 'Push fix-it to main?', REFUSED_LINE, 'refused', REFUSED_LINE],
  ] as const) {
    const before = counted.seen.sleeps
    const call = w.bash(id, command)
    const base = `gate-${id}-${button}`
    expect(await until(async () => keyed(w.list, base))).toBeDefined()
    expect(await w.list.find({ type: 'Text', text: question })).toBeDefined()
    // Pressed: the very next look at the panel has the line, with nothing left to press and nothing that still asks
    await pressed(w.list, base)
    expect((await w.list.find({ type: 'Text', text: new RegExp(`^${said.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }))?.props.dimColor).toBe(true)
    expect((await w.list.findAll({ type: 'Button' })).some(b => (b.key ?? '').startsWith(`gate-${id}-`))).toBe(false)
    // (the question stays only in a grey row over the line, once its card keeps it)
    expect((await w.list.findAll({ type: 'Text', text: question })).some(one => one.props.color)).toBe(false)
    expect(await w.list.find({ type: 'Text', text: 'Permission' })).toBeUndefined()
    expect(await gateGreens(w.list)).toBe(0)
    if (ends === 'held') (await until(async () => w.holding.get(`x${id}; /plug/codopus/bin/release`)))?.('released')
    const r = (await call) as { deny?: string; result?: unknown }
    if (ends === 'refused') expect(r.deny).toContain('Refused by Sam')
    else expect(r.deny).toBeUndefined()
    // One wait was in flight while it was held, and the press started no other
    expect(counted.seen.sleeps - before).toBe(1)
    // The one line of the card is of the last press alone
    expect(await until(async () => ((await gateTexts(w.list)).includes(last) ? (await gateTexts(w.list)).filter(one => one.startsWith('✓ ')) : undefined))).toEqual([last])
  }
  w.wake()
})

test('two presses on a gate send one answer: the first, as drawn', async ($, on) => {
  const { list, bash, held, wake, admins } = await gated($, on)
  const call = bash('d1', `${ADMIN} here 'chmod 644 /etc/hosts'`)
  expect(await held('d1')).toBeDefined()
  // Both keys as the panel last drew them, pressed one after the other, as a double click on a drawing a moment old does
  const once = (await keyed(list, 'gate-d1-0-once'))?.key ?? ''
  const deny = (await keyed(list, 'gate-d1-0-deny'))?.key ?? ''
  await list.press({ key: once })
  expect(await list.find({ type: 'Text', text: ALLOWED_LINE })).toBeDefined()
  await list.press({ key: deny }).catch(() => undefined)
  // The second press changed nothing: the card still says what the first one did
  expect(await list.find({ type: 'Text', text: ALLOWED_LINE })).toBeDefined()
  await list.press({ key: once }).catch(() => undefined)
  const r = (await call) as { deny?: string }
  expect(r.deny).toBeUndefined()
  expect(admins.length).toBe(1)
  expect((await gateTexts(list)).filter(one => one.startsWith('✓ '))).toEqual([ALLOWED_DONE])
  wake()
})

test('a gate allowed but not let through says so in its grey line, never a bare "Allow"', async ($, on) => {
  const w = await gated($, on)
  w.files.set('git:top', '/repo/wt')
  w.files.set('git:branch', 'fix-it')
  // The seal for the grant cannot be made, as a keychain that refuses: nothing runs
  for (const [id, command, button, said] of [
    ['f1', `${ADMIN} here 'chmod 644 /etc/hosts'`, 'gate-f1-0-once', "✓ You pressed “Allow” · the keychain key couldn't be used, so it didn't run"],
    ['f2', '/plug/codopus/bin/release', 'gate-f2-r0-once', "✓ You pressed “Allow” · the keychain key couldn't be used, so nothing was released"],
  ] as const) {
    w.files.delete('keychain:refused')
    const call = w.bash(id, command)
    expect(await until(async () => keyed(w.list, button))).toBeDefined()
    w.files.set('keychain:refused', '1')
    await w.press(button)
    const r = (await call) as { deny?: string }
    expect(r.deny).toContain('could not secure what was allowed')
    expect(w.grants()).toEqual([])
    expect(w.admins).toEqual([])
    expect((await until(async () => w.list.find({ type: 'Text', text: said })))?.props.dimColor).toBe(true)
    // (the line whole: nothing on the card says only that it was allowed)
    expect((await gateTexts(w.list)).filter(one => one.startsWith('✓ '))).toEqual([said])
    expect(await gateGreens(w.list)).toBe(0)
  }
})

test("a short answer the person types in the chat is their press on the newest block it fits, or on the task it names: \"allow\" lets a held admin command run, \"release it\" is Release it on a go-ahead; a task's message, Codopus's own, a long message and words that name no waiting task answer nothing; a command Claude Code blocked still runs only on the press, which its card and the chat say (24 Nov: \"it counts if I type allow\"); while a release waits, a plain go-ahead counts read more widely, \"all\" for every one, a question or a hold is told to the chat as no go-ahead, and a task's or Codopus's \"push it\" presses nothing (28 Nov)", async ($, on) => {
  // The model that reads a message for what it means while a release waits, standing in: what it says of each message here
  const READ: Record<string, string> = {
    'release it and switch now so I can test': '{"go":"yes","which":[1],"more":true,"about":true}',
    'is now all pushed?': '{"go":"no","which":[],"more":false,"about":true}',
    "don't push yet": '{"go":"no","which":[],"more":false,"about":true}',
    'yes, go': '{"go":"yes","which":[1],"more":false,"about":true}',
    'push it so I can test': '{"go":"yes","which":[],"more":true,"about":true}',
    'OK to all go push it': '{"go":"yes","which":"all","more":false,"about":true}',
    'the push notifications look good': '{"go":"no","which":[],"more":false,"about":false}',
    'ship it, I think': 'I am not sure what they mean.',
  }
  const isReading = (e: { system?: string }) => Boolean(e.system?.startsWith('You read one message a person typed'))
  const readOf = (e: { system?: string; prompt: string }) => (isReading(e) ? (READ[/"""\n([\s\S]*)\n"""$/.exec(e.prompt)?.[1] ?? ''] ?? '{"go":"no","which":[],"more":false,"about":false}') : undefined)
  const { list, bash, held, files, logged, clock, holding, completed } = await gated($, on, {}, { complete: readOf })
  const readings = () => completed.filter(isReading)
  const say = async (text: string, origin: unknown = composer) => ((await $.prompt.submit({ text, wait: false, origin } as never)) as { context?: string[] }).context?.join('\n') ?? ''
  const typedLog = () => (files.get(`${MEMORY}/log.md`) ?? '').split('\n').filter(line => line.includes('typed answer'))
  // An admin command waits on the task's card
  let done = false
  const first = bash('t1', `${ADMIN} here 'chmod 644 /etc/hosts'`).then(r => ((done = true), r))
  expect(await held('t1')).toBeDefined()
  // A task's message to the chat and Codopus's own say "allow" too, and a long message holds it: none is an answer
  await say('allow', { kind: 'peer' })
  await say('allow', { kind: 'plugin' })
  expect(await say('allow me to explain why the hosts file matters before we change anything in it at all')).not.toContain('is their answer')
  expect(await say('allow the billing page')).not.toContain('is their answer')
  expect([done, typedLog()]).toEqual([false, []])
  expect(await keyed(list, 'gate-t1-0-once')).toBeDefined()
  // Typed by the person, it is their Allow: the command runs, the card says it was typed, the chat's model is told which card it answered
  const told = await say('Allow')
  expect(told).toContain('From Codopus: Sam\'s message "Allow" is their answer "Allow" to the task "Fix the hosts file"\'s question: Can I run an admin command on this Mac?')
  expect((await first).result).toBe('ran')
  expect(await until(async () => list.find({ type: 'Text', text: '✓ You typed “Allow” in the chat' }))).toBeDefined()
  expect(logged).toEqual([])

  // Two tasks wait: a bare yes answers the newest, a name answers that task's
  await $.prompt.submit({ text: 'fix the nose', wait: false, origin: composer })
  await $.agent.spawn({ ...spawn, description: 'Fix the nose', prompt: 'fix the nose\nPlan to-do: hosts/3' } as never)
  const older = bash('t2', `${ADMIN} here 'id -u'`)
  expect(await held('t2')).toBeDefined()
  await clock.advance(1000)
  const newer = bash('t3', `${ADMIN} here 'whoami'`, 'a2')
  expect(await held('t3')).toBeDefined()
  expect(await say('yes')).toContain('to the task "Fix the nose"\'s question')
  expect((await newer).result).toBe('ran')
  expect(await keyed(list, 'gate-t2-0-once')).toBeDefined()
  const third = bash('t4', `${ADMIN} here 'date'`, 'a2')
  expect(await held('t4')).toBeDefined()
  // Words that fit both tasks answer neither, and the chat asks which
  const unsure = await say('allow fix')
  expect([unsure.includes('answered nothing, as it fits more than one waiting card'), unsure.includes('"Fix the nose"'), unsure.includes('"Fix the hosts file"')]).toEqual([true, true, true])
  expect([await keyed(list, 'gate-t2-0-once'), await keyed(list, 'gate-t4-0-once')].every(Boolean)).toBe(true)
  expect(await say('allow the hosts one please')).toContain('to the task "Fix the hosts file"\'s question')
  expect((await older).result).toBe('ran')
  expect(await keyed(list, 'gate-t4-0-once')).toBeDefined()
  await pressed(list, 'gate-t4-0-deny')
  await third

  // "release it" on a go-ahead asked with its worktree is Release it: that card's release run goes through
  files.set('/repo/wt/.release', 'mods/codopus/bin/release')
  files.set('git:top', '/repo/wt')
  files.set('git:branch', 'fix-nose')
  await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: 'k1', agentId: 'a1', text: 'Release the nose fix?', choices: ['Release it', "Don't release"], release: '/repo/wt' } as never)
  expect(await until(async () => list.find({ type: 'Text', text: 'Release the nose fix?' }))).toBeDefined()
  expect(await say('release it')).toContain('is their answer "Release it" to the task "Fix the hosts file"\'s question: Release the nose fix?')
  expect(files.get(`${MEMORY}/log.md`)).toContain('release of fix-nose from /repo/wt allowed once for a1')

  // While a release waits, any other message is read for what it means by a model (typed-release.test.tsx has its answers): first a release the
  // admin gate holds for the nose task, its Allow pressed by a message that says more, which the chat may pass on to the task
  const gate = $.tool.call({ tool: 'Bash', tool_use_id: 'r1', agentId: 'a2', command: 'hold xr1; /plug/codopus/bin/release' } as never) as Promise<{ deny?: string }>
  expect(await until(async () => keyed(list, 'gate-r1-r0-once'))).toBeDefined()
  const switched = await say('release it and switch now so I can test')
  expect(switched).toContain('Sam\'s message "release it and switch now so I can test" is their go-ahead, taken as their press on "Allow" on the task "Fix the nose"\'s question: Push fix-nose to main?')
  expect(switched).toContain("If the message asks for anything beyond the release, send those words to that task once, as Sam's words")
  ;(await until(async () => holding.get('xr1; /plug/codopus/bin/release')))?.('released')
  expect((await gate).deny).toBeUndefined()
  // Then a task's go-ahead asked with its worktree: a question or a hold presses nothing and the chat says it is not pushed yet;
  // a task's message and Codopus's own saying "push it" press nothing; "yes, go" is Release it
  let round = 0
  const goAhead = async (agentId = 'a1') => {
    const text = `Release round ${(round += 1)}?`
    await $.tool.call({ tool: 'mcp__codopus__ask', tool_use_id: `g${round}`, agentId, text, choices: ['Release it', "Don't release"], release: '/repo/wt' } as never)
    expect(await until(async () => list.find({ type: 'Text', text }))).toBeDefined()
    return text
  }
  // (answered, a question stays on its card in a grey row over the answer, asking nothing)
  const gone = async (text: string) => until(async () => ((await list.findAll({ type: 'Text' })).some(one => one.text === text && !one.props.dimColor) ? undefined : true))
  const asked = await goAhead()
  for (const typed of ['is now all pushed?', "don't push yet"]) {
    const told = await say(typed)
    expect(told).toContain(`From Codopus: the release of the task "Fix the hosts file" waits for Sam's go-ahead, and their message "${typed}" did not give it. If the message is about that release, begin your reply with one short line saying it is not pushed yet and waits for their yes, given by typing yes in the chat or pressing Release it, then a line of its own holding only \`“Fix the hosts file” is waiting for you.\`, which Codopus draws as that card's question with its buttons, then answer the rest; otherwise say nothing of the release.`)
    expect(told).toContain('A message of yours to the task approves nothing.')
  }
  // A message about something else, though it holds a word such as push, presses nothing and tells the chat nothing; one the
  // model gives no reading of presses nothing, and the chat is told the release waits
  expect(await say('the push notifications look good')).not.toContain('go-ahead')
  expect(await say('ship it, I think')).toContain('did not give it')
  expect(Boolean(await list.find({ type: 'Text', text: asked }))).toBe(true)
  // The model is given the person's own message and the name the chat gave the task, never the task's own question
  expect(readings().at(-1)?.prompt).toBe('Waiting for the go-ahead:\n1. Fix the hosts file\n\nThe person\'s message:\n"""\nship it, I think\n"""')
  // and is never asked about a task's message or Codopus's own, which press nothing
  const [taken, read] = [typedLog().length, readings().length]
  await say('push it', { kind: 'peer' })
  await say('push it', { kind: 'plugin' })
  expect([typedLog().length, readings().length, Boolean(await list.find({ type: 'Text', text: asked }))]).toEqual([taken, read, true])
  const yes = await say('yes, go')
  expect(yes).toContain(`is their go-ahead, taken as their press on "Release it" on the task "Fix the hosts file"'s question: ${asked}`)
  expect(yes).toContain('send this message to no task')
  expect(await gone(asked)).toBe(true)
  // Two waiting: unnamed, the chat asks which, saying "all" works; "all" presses both
  const [one, two] = [await goAhead('a1'), await goAhead('a2')]
  const which = await say('push it so I can test')
  expect(which).toContain('released nothing, as more than one release waits for their go-ahead: the task "Fix the hosts file", the task "Fix the nose".')
  expect(which).toContain('("release <a word of its name>", or "release all")')
  expect(Boolean(await list.find({ type: 'Text', text: one })) && Boolean(await list.find({ type: 'Text', text: two }))).toBe(true)
  const both = await say('OK to all go push it')
  expect([both.includes(one), both.includes(two)]).toEqual([true, true])
  expect([await gone(one), await gone(two)]).toEqual([true, true])

  // A command Claude Code blocked is never run by a typed answer: its card says only the press runs it, and so does the chat
  files.set('auto-refuse', 'Bash')
  await bash('b1', 'wc -l notes.md', 'a1', { description: 'Count the lines' })
  expect(await until(async () => list.find({ type: 'Text', text: 'Can I count the lines?' }))).toBeDefined()
  expect(await until(async () => (await list.findAll({ type: 'Markdown' })).find(one => String(one.props.text ?? '').includes('Allow does exactly this, once')))).toBeDefined()
  const refused = await say('allow')
  expect(refused).toContain('answered nothing. The newest card waiting, the task "Fix the hosts file", is a command Claude Code blocked (wc -l notes.md)')
  expect(files.get(`${MEMORY}/log.md`)).not.toContain('refused command for a1 run')
  expect(await list.find({ type: 'Text', text: 'Can I count the lines?' })).toBeDefined()
  await list.unmount()
})

// On Windows there is no sudo for bin/admin to hand a command to: one for this PC is refused at once, saying how to run it, by any
// spelling of the runner's path (backslashes, the profile's drive, Git's bash.exe), with nothing held and no grant; one for a Mac
// reached over SSH waits for the press as anywhere
test('on Windows an admin command for this PC is refused at once, saying to run it in a terminal opened as administrator; one for another Mac is asked', async ($, on) => {
  const { press, bash, held, files } = await gated($, on, {}, { windows: true })
  let n = 0
  for (const command of [
    `${ADMIN} here 'id -u'`,
    `"C:\\Users\\sam\\.claude\\plugins\\cache\\codopus\\codopus\\0.2.300\\bin\\admin" here 'id -u'`,
    `/c/Users/sam/.claude/plugins/cache/codopus/codopus/0.2.300/bin/admin here 'id -u'`,
    `"C:/Program Files/Git/bin/bash.exe" -c "${ADMIN} here 'id -u'"`,
  ]) {
    const r = (await bash(`win${(n += 1)}`, command)) as { deny?: string }
    expect(r.deny).toContain('Windows has no admin runner')
    expect(r.deny).toContain('in a terminal opened as administrator')
  }
  expect([...files.keys()].filter(path => path.includes('/admin-grants/'))).toEqual([])
  const afar = bash('win-m4', `${ADMIN} m4 'id -u'`)
  expect(await held('win-m4')).toBeDefined()
  await press('gate-win-m4-0-deny')
  expect(((await afar) as { deny?: string }).deny).toContain("pressed Don't allow")
})

// What my own screen says a press on Slash's "Send payment" would hit (`screen NAME aim ...`), as it read the page on 8 Dec
const SLASH_AIM = JSON.stringify({ need: true, site: 'app.slash.com', url: 'https://app.slash.com/payments/new', title: 'Send payment · Slash', button: 'Send payment', how: 'click', why: 'a money site', amounts: ['$100.00'], lines: ['heading "Review payment"', 'text "From"', 'text "FaceIQ Labs Checking ••5694"', 'text "To"', 'text "Clipify"', 'text "Amount"', 'text "$100.00"', 'text "Send by"', 'text "ACH"', 'button "Send payment"'], print: 'app.slash.com\nsend payment\n$100.00', box: [612, 540, 140, 36] })
const screenAims = (on: On, aim: (argv: readonly string[]) => string | undefined) =>
  new Proxy(on, {
    apply: (to, self, args: unknown[]) => {
      const [name, handle] = args as [string, (c: unknown, e: { argv: readonly string[] }) => unknown]
      if (name !== 'process.run') return Reflect.apply(to as never, self, args)
      const run = (c: unknown, e: { argv: readonly string[] }) => {
        // (a picture it takes is a file where it said)
        if (/\/bin\/screen$/.test(String(e.argv[0])) && e.argv[2] === 'shot') aim(e.argv)
        const said = /\/bin\/screen$/.test(String(e.argv[0])) && (e.argv[2] === 'aim' || e.argv[2] === 'look') ? aim(e.argv) : undefined
        return said === undefined ? handle(c, e) : { value: { exitCode: 0, stdout: `${said}\n`, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
      }
      return Reflect.apply(to as never, self, [name, run])
    },
  }) as On

test('a payment waits for one clear confirmation, whatever the task called it: the Slash "Send payment" press of 8 Dec is held with a card that says what happens with the figures the page shows (amount, from, to, that it cannot be undone) and the command folded away; nothing runs and no grant is made without the press on it; Don\'t allow refuses it; its own yes lets that one press through with a grant for exactly that press, never the next; and Claude Code blocking it after the press runs it at once, with no second card', async ($, on) => {
  const aims: string[][] = []
  const shots: string[][] = []
  let shoot = (_path: string) => undefined as unknown
  const { bash, press, grants, files, list, pressRuns } = await gated($, screenAims(on, argv => (argv[2] === 'shot' ? (shots.push([...argv]), shoot(String(argv[3])), undefined) : (aims.push([...argv]), /Send|enter/.test(argv.join(' ')) ? SLASH_AIM : '{"need":false}'))))
  shoot = path => files.set(path, 'png')
  const PRESS = "/plug/codopus/bin/screen pay-1 js \"[...document.querySelectorAll('button')].find(b => b.innerText.includes('Send payment')).click()\" && /plug/codopus/bin/screen pay-1 look"
  const ASK = 'Send $100.00 from FaceIQ Labs Checking ••5694 to Clipify?'
  const heldOn = async (id: string) => until(async () => keyed(list, `gate-${id}-c0-deny`))
  const texts = async () => (await list.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  const call = bash('s1', PRESS, 'a1', { description: 'Finish the transfer' })
  expect(await heldOn('s1')).toBeDefined()
  expect(aims[0]?.slice(1)).toEqual(['pay-1', 'aim', 'js', "[...document.querySelectorAll('button')].find(b => b.innerText.includes('Send payment')).click()"])
  expect(await texts()).toEqual(expect.arrayContaining([ASK, expect.stringMatching(/^Confirm/)]))
  const about = (await list.findAll({ type: 'Markdown' })).map(one => String(one.props.text ?? '')).join('\n')
  for (const words of ['- From: FaceIQ Labs Checking ••5694', '- To: Clipify', '- Amount: $100.00', '- Method: ACH', "It can't be undone", 'The picture is my screen as it is now, with “Send payment” marked in red.']) expect(about).toContain(words)
  // (and no line on where its words came from: 9 Dec)
  expect(about).not.toMatch(/Codopus read|not from what the task said/)
  // with a picture of the task's screen taken as it asks, the press outlined where the screen read it, shown on the card
  expect(shots[0]?.slice(1)).toEqual(['pay-1', 'shot', expect.stringMatching(/\/questions\/screen-s1-c0\.png$/), '--box', '612', '540', '140', '36'])
  expect(await until(async () => (await list.findAll({ type: 'Button' })).find(one => /^⤢ .*screen-s1-c0\.png/.test(String(one.props.label ?? ''))))).toBeDefined()
  // (the command itself only under Show the command, and the task's own words for it nowhere)
  expect((await texts()).some(one => one.includes('querySelectorAll'))).toBe(false)
  expect(about).not.toContain('Finish the transfer')
  expect((await list.findAll({ type: 'Button' })).map(one => String(one.props.label ?? ''))).toEqual(expect.arrayContaining(['Send $100.00', "Don't send", 'Show the command']))
  await list.press({ key: String((await list.findAll({ type: 'Button' })).find(one => one.props.label === 'Show the command')?.key) })
  expect(await until(async () => (await texts()).find(one => one.includes('querySelectorAll')))).toBeDefined()
  // Held, nothing ran and nothing was granted
  expect(await Promise.race([call.then(() => 'ran'), new Promise(resolve => setTimeout(() => resolve('held'), 1500))])).toBe('held')
  expect(grants()).toEqual([])
  await press(String((await list.findAll({ type: 'Button' })).find(one => String(one.key).startsWith('gate-s1-c0-deny'))?.key))
  expect((await call).deny).toContain("pressed Don't allow on the confirmation card")
  // The same press again is asked again, and its yes lets it through once, with a grant for that very press on that screen
  const again = bash('s2', PRESS, 'a1', { run_in_background: true })
  expect(await heldOn('s2')).toBeDefined()
  await press(String((await list.findAll({ type: 'Button' })).find(one => String(one.key).startsWith('gate-s2-c0-once'))?.key))
  expect((await again).deny).toBeUndefined()
  const grant = JSON.parse(files.get(grants()[0] ?? '') ?? '{}') as { host?: string; command?: string }
  expect([grants().length, grant.host, grant.command]).toEqual([1, 'screen:pay-1', 'app.slash.com\nsend payment\n$100.00'])
  expect(await texts()).toContain('Sending $100.00 on app.slash.com…')
  // and a third is asked afresh: no press carries to another
  const third = bash('s3', PRESS)
  expect(await heldOn('s3')).toBeDefined()
  // Confirmed, then blocked by Claude Code's own check: run at once on that same press, with no card of Claude Code's block
  files.set('auto-refuse', 'Bash')
  await press(String((await list.findAll({ type: 'Button' })).find(one => String(one.key).startsWith('gate-s3-c0-once'))?.key))
  await third
  files.delete('auto-refuse')
  expect(await until(async () => (pressRuns.length ? pressRuns.map(argv => argv[2]) : undefined))).toEqual([PRESS])
  expect((await texts()).filter(one => one.startsWith('Can I '))).toEqual([])
})

// fal.ai's credits page as the task's screen read it on 9 Dec: what a press on "Quick buy $25.00 credits" would hit, and the page
// before and after it (`look --whole`), its console's errors among the parts
test('one command that deletes is one card and one press, however many ways it reads as a delete (9 Dec: a chained gh delete-and-add raised a card for each reading, one after the other, so a press seemed to do nothing): the pressed button stays saying Replacing… while the command runs, then Replaced; the same act again is never asked again and the task is told it went through', async ($, on) => {
  const { bash, list, holding } = await gated($, on)
  const DELETE = 'gh api -X DELETE user/social_accounts -f account_urls[]=https://www.claudopus.ai'
  const CHAIN = `${DELETE} && gh api -X POST user/social_accounts -f account_urls[]=https://www.codopus.ai`
  const texts = async () => (await list.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  const call = bash('h1', `hold xh1; ${CHAIN}`)
  expect(await until(async () => keyed(list, 'gate-h1-c0-once'))).toBeDefined()
  expect(await keyed(list, 'gate-h1-c1-once')).toBeUndefined()
  await pressed(list, 'gate-h1-c0-once')
  expect(await until(async () => (await texts()).find(one => one === '✓ You pressed “Replace it” · Replacing…'))).toBeDefined()
  ;(await until(async () => holding.get(`xh1; ${CHAIN}`)))?.('done')
  expect(((await call) as { deny?: string }).deny).toBeUndefined()
  expect(await keyed(list, 'gate-h1-c1-once')).toBeUndefined()
  expect(await until(async () => (await texts()).find(one => one === '✓ You pressed “Replace it” · Replaced'))).toBeDefined()
  for (const [id, command] of [['h2', CHAIN]] as const) {
    const again = (await bash(id, command)) as { deny?: string }
    expect(again.deny).toContain('already pressed "Replace it" for this same act on its card, and it went through')
    expect(await keyed(list, `gate-${id}-c0-once`)).toBeUndefined()
  }
})

const FAL_AIM = JSON.stringify({ need: true, site: 'fal.ai', url: 'https://fal.ai/dashboard/usage-billing/credits', title: 'Credits | fal', button: 'Quick buy $25.00 credits', how: 'click', why: 'a buy button', amounts: ['$6.26', '$250', '$500', '$25.00'], lines: ['button "Credits: $6.26"', 'heading "Pay as you go"', 'choice "$250 Approx. 3,125 images"', 'choice "$500 Approx. 6,250 images"', 'field "Custom credit amount in US dollars", empty', 'button "Quick buy $25.00 credits"'], print: 'fal.ai\nquick buy $25.00 credits\n$25.00', box: [700, 256, 168, 32] })
const falPage = (balance: string, more = '') =>
  `window "Credits | fal - Google Chrome - Dima", its page https://fal.ai/dashboard/usage-billing/credits\n  button "Credits: ${balance}", opens a menu or window of the page at 1080,188\n  text "Current balance" at 386,420\n  text "${balance}" at 377,449\n  button "Quick buy $25.00 credits" at 784,272\n${more}  "Uncaught (in promise) Error: Trying to find a selected account" (chunk-ALOBHJJ7.js:1)\n`

test('a purchase on the task\'s own screen is one card and one press (9 Dec: fal.ai\'s "Quick buy $25.00 credits" took seven presses and bought nothing): the dollar sign the shell would take is turned back before anything is asked; the card names the sum, the site and what pays, on its button too, with Don\'t buy and View screen; that one press buys it though Claude Code blocks the command, with no second card; the card says Charging…, then Bought with the balance read from the page, and the task is told', async ($, on) => {
  let page = falPage('$6.26')
  const { bash, list, press, pressRuns, files, clock, appended } = await gated($, screenAims(on, argv => (argv[2] === 'shot' ? undefined : argv[2] === 'look' ? page : argv.slice(3).join(' ') === 'click button Quick buy $25.00 credits' ? FAL_AIM : '{"need":false}')))
  const SCREEN = '/plug/codopus/bin/screen fal-1 click'
  await $.tool.call({ tool: 'Bash', tool_use_id: 's0', agentId: 'a1', command: '/plug/codopus/bin/screen fal-1 start', description: 'Serve its own screen', run_in_background: true } as never)
  const texts = async () => (await list.findAll({ type: 'Text' })).map(one => String(one.text ?? ''))
  const labels = async () => (await list.findAll({ type: 'Button' })).map(one => String(one.props.label ?? ''))
  const BUY = 'Buy $25.00 on fal.ai with your saved card'
  // The command of 9 Dec, its words in double quotes: turned back with the words the shell would have pressed, nothing asked
  const lost = (await bash('f1', `${SCREEN} button "Quick buy $25.00 credits" 2>&1 | tail -8`)) as { deny?: string }
  expect(lost.deny).toBe(`Not run: the shell reads "$2" in "Quick buy $25.00 credits" as an empty value, so it would run as "Quick buy 5.00 credits". Put those words in single quotes ('Quick buy $25.00 credits') and run it again.`)
  expect(await labels()).not.toContain(BUY)
  // Written again in single quotes, its output cut by the shell: the one card, read from the page past the redirection
  const buy = async (id: string) => {
    files.set('auto-refuse', 'Bash')
    const call = bash(id, `${SCREEN} 'button Quick buy $25.00 credits' 2>&1 | tail -8`)
    expect(await until(async () => keyed(list, `gate-${id}-c0-once`))).toBeDefined()
    return { call }
  }
  const { call } = await buy('f2')
  expect(await texts()).toContain(`${BUY}?`)
  expect(await labels()).toEqual(expect.arrayContaining([BUY, "Don't buy", 'Its own screen']))
  const about = (await list.findAll({ type: 'Markdown' })).map(one => String(one.props.text ?? '')).join('\n')
  for (const words of ["Pressing it charges $25.00 on fal.ai now, with your saved card: my own screen presses “Quick buy $25.00 credits”", 'Charging…, then Bought, or Not charged and why.', "It can't be undone"]) expect(about).toContain(words)
  await press(String((await list.findAll({ type: 'Button' })).find(one => String(one.key).startsWith('gate-f2-c0-once'))?.key))
  await call
  files.delete('auto-refuse')
  // that press alone runs it, as the person's own, with no card of Claude Code's block, and the card says it is charging
  expect(await until(async () => (pressRuns.length ? pressRuns.map(argv => argv[2]) : undefined))).toEqual([`${SCREEN} 'button Quick buy $25.00 credits' 2>&1 | tail -8`])
  expect((await texts()).filter(one => one.startsWith('Can I '))).toEqual([])
  expect(await until(async () => (await texts()).find(one => one === 'Charging $25.00 on fal.ai…'))).toBeDefined()
  // fal.ai's balance rises: Bought, with the balance the page shows, said on the card and to the task
  page = falPage('$31.26')
  await clock.advance(3000)
  expect(await until(async () => (await texts()).find(one => one === '✓ Bought $25.00 on fal.ai, balance $31.26'))).toBeDefined()
  expect(await until(async () => appended.find(one => one.startsWith('a1: ') && one.includes('Codopus read the page after it: Bought $25.00 on fal.ai, balance $31.26'))) ).toBeDefined()
})
