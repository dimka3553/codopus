// The chat's process and its ledger: every task of the chat is written to disk as it changes, so a task found at work after the
// process was replaced (the app quit, restarted or dropped the chat) is known to have been cut off, and carried on from what was
// written; and the watcher that brings Codopus back should Claude switch it off

// ---- The ledger: every task of this chat, on disk, as it changes ----

// ledger/<chat>.json: the chat (its folder, its process, its link) and each of its tasks a person may still look at, whole: at work,
// waiting, delivered, stopped, failed or cut off, until dismissed or marked done, with its helpers at work. ledger/<chat>/<task>.brief.md
// holds the instructions a task was started with, and <task>.carry.md what a fresh task is told to carry it on. Written on every change
// of the cards (changeTodos), one write at a time, the file whole under another name and then moved, so a quit or a crash mid-write
// leaves the last whole one. keep/<chat>.json, which kept only the ids, titles and process, is read once for a chat that has no ledger
const LEDGER_DIR = 'ledger'
const ledgerFile = (chat: string) => `${dir}/${LEDGER_DIR}/${chat}.json`
const ledgerPart = (chat: string, task: string, kind: 'brief' | 'carry') => `${dir}/${LEDGER_DIR}/${chat}/${task}.${kind}.md`
const keepFile = (id: string, kind = 'json') => `${dir}/keep/${id}.${kind}`
type LedgerTask = { id: string; title: string; state: Stage; note: string; transcript: string; card: Todo }
type Ledger = { chat: string; title: string; folder: string; pid: string; savedAt: number; link?: Link; from?: string; tasks: LedgerTask[] }
// What a card is kept with: all but what moves at every step and what a load reads afresh (its commands and their output)
const LEDGER_ENTRIES = 30
// What it made is kept too, its changed files cut to the first few (the card draws their count, and Details lists them afresh): left out,
// a load drew each card without it and then added them one card at a time as each was listed again, so the panel came together
// bit by bit over seconds (6 Dec)
const LEDGER_MADE_FILES = 8
const ledgerCard = (one: Todo): Todo => {
  const { running: _running, bg: _bg, seenJobs: _seen, endedRuns: _runs, newAt: _new, stuckAt: _stuck, stuckTold: _told, quiet: _quiet, owes: _owes, steps: _steps, tokens: _tokens, made, ...kept } = one
  const madeKept = made && (made.made.length || made.code) ? { ...made, ...(made.code ? { code: { ...made.code, files: made.code.files?.slice(0, LEDGER_MADE_FILES) } } : {}) } : undefined
  return { ...kept, ...(madeKept ? { made: madeKept } : {}), tokens: 0, entries: one.entries.slice(-LEDGER_ENTRIES), answer: one.answer.slice(0, 4000) }
}
// The tasks the ledger holds: each one the panel still shows, and the helpers at work under them
const ledgerTasks = (list: Todo[]) => {
  const tops = list.filter(one => !one.chat && !one.parentId && (one.status === 'working' || !one.closedAt) && (one.status === 'working' || one.up))
  const ids = new Set(tops.map(one => one.id))
  return [...tops, ...list.filter(one => !one.chat && one.parentId && one.status === 'working' && ids.has(topOf(list, one.id)))]
}
// The chat's own process, which runs the mod's commands: a load in the same process is a reload of the mod, which ends nothing.
// On Windows the engine is a Windows process, which the $PPID of Git's shells never names (it is the number of an MSYS process, or
// 1 for one Windows started), so the parent of a PowerShell the engine starts names it
let enginePid = ''
const pidOfEngine = async ($: EngineInterface) =>
  ((await runOn($, isWindows ? [...POWERSHELL, "(Get-CimInstance Win32_Process -Filter ('ProcessId=' + $PID)).ParentProcessId"] : ['/bin/sh', '-c', 'echo $PPID'], { timeoutMs: 15_000 }).catch(() => undefined))?.stdout ?? '').trim()

// ---- Windows' own processes ----
// On Windows the engine and every program a command starts (node, a browser, Claude itself) are Windows processes, which Git's ps,
// kill and /proc never see: whether one runs is asked of Windows' own tasklist, and what each runs of PowerShell, one call for all
const POWERSHELL = ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command']
// The numbers of every process that runs, or undefined when tasklist does not answer (then none is taken for gone)
const windowsAlive = async ($: EngineInterface) => {
  const r = await runOn($, ['tasklist.exe', '/FO', 'CSV', '/NH'], { timeoutMs: 15_000 }).catch(() => undefined)
  if (!r || r.exitCode !== 0) return undefined
  return new Set(r.stdout.split(/\r?\n/).flatMap(line => /^"[^"]*","(\d+)"/.exec(line)?.[1] ?? []))
}
// A command started on its own, to outlive the chat: on Windows by PowerShell's Start-Process, as Git's bash in a hidden window,
// which no pipe of the engine's reaches, so the start returns at once and nothing waits for it. The shell line comes in an
// environment value, with its words quoted in it, so nothing of it passes through Windows' quoting of a command line; the line
// Start-Process is given holds no double quote of the caller's. It starts in the profile, not the chat's folder: Windows lets no
// folder a process works in be removed, and the watcher outlives the chat by minutes, which would keep a worktree from going
const startOnWindows = async ($: EngineInterface, script: string, words: string[]) => {
  if (!gitBash) return { exitCode: 1, stderr: "Git for Windows' bash was not found" }
  const line = `unset IFS; set +f; set -- ${words.map(zshQuoted).join(' ')}; ${script}`
  const start = "Start-Process -WindowStyle Hidden -FilePath $env:CODOPUS_BASH -ArgumentList ('-c ' + [char]34 + 'set -f; IFS=; eval $CODOPUS_RUN' + [char]34)"
  return runOn($, [...POWERSHELL, start], { timeoutMs: 30_000, ...(windowsHome ? { cwd: windowsHome } : {}), env: { CODOPUS_BASH: gitBash, CODOPUS_RUN: line } }).catch(err => ({ exitCode: -1, stderr: String(err) }))
}
// Written only once this load has read what the last process left (noteClosed), so a load never writes over it before it is read
let isLedgerRead = false
let ledgerSign = ''
// The chat whose ledger folder this load has made
let ledgerMade = ''
const saveLedger = async ($: EngineInterface) => {
  const ranFrom = runFrom()
  try {
  const { id, title } = await read($, me)
  if (!id || !dir || !isLedgerRead || !SAFE_CHAT.test(id)) return
  const list = await ownCards($)
  const agents = await agentsFolder($, id)
  const tasks = await Promise.all(ledgerTasks(list).map(async one => ({ id: one.id, title: titleOf(one), state: stageOf(list, one), note: ownNote(one)?.text ?? '', transcript: `${one.chatWas ? await agentsFolder($, one.chatWas) : agents}/agent-${one.id}.jsonl`, card: ledgerCard(one) })))
  const body = { chat: id, title, folder: cwd, pid: enginePid, ...(chatFrom ? { from: chatFrom } : {}), ...(myLink ? { link: myLink } : {}), tasks }
  const sign = JSON.stringify(body)
  if (sign === ledgerSign) return
  const path = ledgerFile(id)
  const ledger: Ledger = { ...body, savedAt: await nowOf($) }
  if (ledgerMade !== id) (await runOn($, ['mkdir', '-p', `${dir}/${LEDGER_DIR}/${id}`]), (ledgerMade = id))
  await $.fs.write(`${path}.part`, JSON.stringify(ledger, null, 1))
  const r = await runOn($, ['mv', '-f', `${path}.part`, path])
  if (r.exitCode !== 0) throw new Error(`ledger not moved into place: ${r.stderr.slice(0, 200)}`)
  ledgerSign = sign
  void plansFollow($, id, tasks).catch(err => log($, `plans not followed: ${String(err)}`))
  } finally {
    runTo('saveLedger', ranFrom)
  }
}
// One write at a time; a change made while one is written is written after it
// and at most one every LEDGER_GAP: the list changes at every call of every task, and each save builds the whole ledger to see
// whether it differs (27 Nov: as costly as the change itself). A change that comes sooner is saved when the gap is over, so a quit
// or a crash loses at most that long
const LEDGER_GAP = 5000
let isLedgerBusy = false
let isLedgerDue = false
let ledgerAt = 0
const saveLedgerSoon = ($: EngineInterface) => {
  if (isLedgerBusy) return void (isLedgerDue = true)
  isLedgerBusy = true
  void (async () => {
    try {
      do {
        const wait = isTimed ? ledgerAt + LEDGER_GAP - Date.now() : 0
        if (wait > 0) await new Promise<void>(done => void $.clock.after(wait, done))
        isLedgerDue = false
        ledgerAt = Date.now()
        await saveLedger($).catch(err => log($, `ledger not written: ${String(err)}`))
      } while (isLedgerDue)
    } finally {
      isLedgerBusy = false
    }
  })()
}
const saveKeep = async ($: EngineInterface) => saveLedger($)
const parsedOr = <T,>(text: string, or: T): T => {
  try {
    return text ? (JSON.parse(text) as T) : or
  } catch {
    return or
  }
}
const isTaskId = (one: unknown): one is string => typeof one === 'string' && /^[\w-]{1,80}$/.test(one)
const isKeptCard = (one: unknown): one is Todo => {
  const card = one as Partial<Todo> | undefined
  return Boolean(card) && isTaskId(card?.id) && typeof card?.title === 'string' && Array.isArray(card?.items) && Array.isArray(card?.entries) && typeof card?.status === 'string'
}
// The cards a ledger holds, read as cards; an older chat's keep file gives each task at work its title alone
const keptCards = (text: string, now: number): { pid: string; cards: Todo[]; savedAt: number } => {
  const was = parsedOr<Partial<Ledger> & { ids?: unknown; titles?: unknown; at?: unknown }>(text, {})
  const pid = typeof was.pid === 'string' ? was.pid : ''
  const savedAt = Number(was.savedAt ?? was.at) || 0
  if (Array.isArray(was.tasks)) return { pid, savedAt, cards: was.tasks.map(one => (one as Partial<LedgerTask>)?.card).filter(isKeptCard) }
  const titles = Object.entries(was.titles && typeof was.titles === 'object' ? (was.titles as Record<string, unknown>) : {}).filter((pair): pair is [string, string] => isTaskId(pair[0]) && typeof pair[1] === 'string')
  return { pid, savedAt, cards: titles.map(([id, title]) => started(id, '', title, '', now)) }
}
// A task the app's close cut off: its run is gone, and its card says so until the person carries it on or dismisses it. What it
// asked the person stays on it, and an answer carries it on (toEnded)
const QUIT_WINDOW = 60_000
const cutOff = (one: Todo, now: number): Todo => ({ ...ended(one, 'failed', now), why: WHY_APP_CLOSED, running: undefined })
const isInterrupted = (one: Pick<Todo, 'status' | 'why'>) => one.status === 'failed' && (one.why === WHY_APP_CLOSED || one.why === WHY_UNREACHABLE)
// A task that only waited on its own question lost nothing with its run: it stays Waiting, its question and buttons on it, and the
// answer starts the same task again (4 Dec, the person, of one shown Interrupted: "confusing and wrong")
const isAsking = (one: Todo) => Boolean(one.ask) && !isActingOnReply(one)
const stillAsks = (one: Todo): Todo => ({ ...one, status: 'working', endedAt: 0, stoppedUnasked: undefined, bg: undefined, running: undefined })
// A task that can no longer be reached: no run of this process is behind its card, and Claude Code can't start it again, as its
// record is in the chat a rewind came from (27 Nov: a card brought over by a rewind, written to on its card, sat at Working for
// hours while every message to it stayed "Not read yet", and the chat said each answer "could not reach that task"). Its card ends
// Interrupted and says it can't be reached, with Carry on and its last result kept, up among the cards until the person dismisses it,
// one that had already handed in its result too: only the person's press puts a card under Done (6 Dec, the person: "done should be
// just when I click done"). What the person wrote to it that it never read is marked so, and goes to the chat
const lostEntry = (entry: Entry): Entry => {
  const { isUnread: _, ...rest } = entry
  return { ...rest, isLost: true }
}
const unreachable = (one: Todo, now: number): Todo => ({
  ...ended(one, 'failed', now),
  why: WHY_UNREACHABLE,
  running: undefined,
  entries: one.entries.map(entry => (entry.kind === 'steer' && entry.isUnread ? lostEntry(entry) : entry)),
})
// (`said`: words of an answer that did not reach it, beside those its card holds as unread; false for a card already ended so)
const cutUnreachable = async ($: EngineInterface, id: string, said: string[] = []) => {
  const now = await nowOf($)
  let lost: string[] = []
  let title = ''
  await changeTodos($, list =>
    ((lost = []), (title = ''), list).map(one => {
      if (one.id !== id || one.chat || one.parentId || isInterrupted(one)) return one
      lost = one.entries.filter(entry => entry.kind === 'steer' && entry.isUnread).map(entry => entry.text)
      title = titleOf(one)
      return unreachable(one, now)
    }),
  )
  if (!title) return false
  await log($, `task ${id} can't be reached any more: no run of this chat's is behind it, and it can't be started again`)
  const words = [...new Set([...lost, ...said].map(text => text.trim()).filter(Boolean))]
  if (words.length) {
    $.ui.log(LOST_FOR_YOU(title))
    await tellChat($, named(LOST_FOR_CHAT(title, words)))
  }
  redraw($)
  return true
}
// As the chat starts: a command lasts only while the app is open, so what was at work when the chat's process was replaced ended
// with it. Its card comes back from the ledger, whole, as cut off, and Codopus carries it on by itself, as Carry on does, from the
// end of the chat's next turn (sendWakes): on 7 Dec Claude Code exited on a message line it could not read, a message with a
// picture, and the person pressed Carry on six times. One carried on so that is cut off again within AUTO_AGAIN, as work that takes
// the chat down with it would be, waits for the person's Carry on; so does one a rewind brought over (chatWas). One that waited on
// its question waits still (isAsking).
// What Claude Code itself runs again in the new process is at work, and what had ended stays as it ended: a task the person or the
// chat stopped stays stopped
const AUTO_AGAIN = 30 * 60_000
// What waits to be carried on so: from inside the hook at the end of the chat's turn (carrySelf, chat.tsx), as an answer is sent,
// never while the chat starts, where carrying one on ended the whole test process
const carryLater: string[] = []
const carrySelf = async ($: EngineInterface) => {
  const ids = carryLater.splice(0)
  for (const one of ids) await carryOn($, one, '', true)
  if (ids.length) await log($, `carried on by itself: ${ids.join(', ')}`)
}
const noteClosed = async ($: EngineInterface, id: string) => {
  ledgerSign = ''
  if (!dir) return void (isLedgerRead = true)
  try {
    enginePid = await pidOfEngine($)
    const now = await nowOf($)
    const ledger = SAFE_CHAT.test(id) ? await readOr($, ledgerFile(id)) : ''
    const { pid: wasPid, cards: kept, savedAt } = keptCards(ledger || (await readOr($, keepFile(id))), now)
    if (!/^\d+$/.test(wasPid) || !/^\d+$/.test(enginePid) || wasPid === enginePid) return
    // A task stopped by no one here as that process ended (its ledger's last write, or its end as the chat said it) was stopped by
    // the app's quit: cut off too
    const endedThen = Number((await readOr($, keepFile(id, 'ended'))).split('\t')[1] ?? 0) * 1000
    const lastAt = Math.max(savedAt, endedThen)
    const isQuitStop = (one: Todo) => one.status === 'stopped' && Boolean(one.stoppedUnasked) && !one.byYou && !hasReport(one) && lastAt > 0 && one.endedAt >= lastAt - QUIT_WINDOW
    const live = await $.agent.list().catch(() => [])
    const isLive = (one: string) => live.some(agent => agent.id === one && WORKING.includes(agent.status))
    const closed: string[] = []
    const again: string[] = []
    const held: string[] = []
    const isAgain = (one: Todo) => !one.parentId && !one.chatWas && !(one.carriedSelf && now - one.carriedSelf < AUTO_AGAIN)
    const cut = (one: Todo) => {
      closed.push(one.id)
      if (!one.parentId) (isAgain(one) ? again : held).push(one.id)
      return { ...cutOff(one, now), ...(isAgain(one) ? { carriedSelf: now } : {}) }
    }
    await changeTodos($, list => {
      closed.length = again.length = held.length = 0
      const known = new Set(list.map(one => one.id))
      // (a card the new process does not have comes back as the ledger kept it, with what a load reads afresh left out)
      const added = kept.filter(one => !known.has(one.id)).map(one => ({ ...one, bg: undefined, running: undefined, stuckAt: undefined }))
      return capped([...list, ...added]).map(one => (one.chat || !(one.status === 'working' || isQuitStop(one)) || isLive(one.id) ? one : isAsking(one) ? stillAsks(one) : cut(one)))
    })
    if (closed.length) await log($, `the chat's process was replaced (${wasPid} to ${enginePid}) while work was at work: ${closed.join(', ')} ended with it`)
    if (held.length) await log($, `left for the person's Carry on: ${held.join(', ')} (cut off again within ${AUTO_AGAIN / 60_000} minutes of being carried on, or from a rewind)`)
    carryLater.push(...again.filter(one => !carryLater.includes(one)))
    if (again.length) await log($, `to carry on by itself from the end of the chat's next turn: ${again.join(', ')}`)
  } finally {
    isLedgerRead = true
  }
}

// ---- A rewind: the chat goes on under a new id ----

// The app's rewind starts the chat again as a copy under a new id (Claude Code's --resume <old> --fork-session), and what Codopus
// keeps by the chat's id stayed under the old one: on 27 Nov a rewound chat showed none of its cards. Claude Code names the chat a
// copy came from in a derived-from line at the top of its transcript. A copy of a chat no longer running takes over, once, all a
// restart finds: its ledger (tasks then at work cut off, with Carry on), its finished cards, the tasks' instructions, the person's
// words and its helpers' records. A card brought over keeps the chat whose folder holds its transcript (chatWas)
let chatFrom = ''
const fromFile = (id: string) => keepFile(id, 'from')
const transcriptOf = async ($: EngineInterface, id: string) => `${await configDir($)}/projects/${cwd.replace(/[^a-zA-Z0-9]/g, '-')}/${id}.jsonl`
// The chat a transcript's head says it was copied from, the nearest of those it names; '' for none
const derivedFrom = (head: string, id: string) => {
  let from = ''
  for (const row of head.split('\n')) {
    if (!row.includes('"derived-from"')) continue
    const o = parsedOr<{ type?: string; sessions?: { id?: unknown; via?: unknown }[] }>(row, {})
    if (o.type !== 'derived-from' || !Array.isArray(o.sessions)) continue
    const before = o.sessions.filter(one => typeof one?.id === 'string' && SAFE_CHAT.test(one.id) && one.id !== id && one.via !== 'background')
    from = String(before.at(-1)?.id ?? from)
  }
  return from
}
// Looked at as the chat loads, and again while its transcript has no message yet: the app starts the copy as it writes it
const FROM_LOOKS = 12
const FROM_EVERY = 5000
const lookRewound = async ($: EngineInterface, id: string, looks = 0): Promise<void> => {
  if (!dir || !SAFE_CHAT.test(id) || (await read($, me)).id !== id) return
  const done = (await readOr($, fromFile(id))).trim()
  if (SAFE_CHAT.test(done)) return void (chatFrom = done)
  const head = (await runOn($, ['head', '-n', '60', await transcriptOf($, id)]).catch(() => undefined))?.stdout ?? ''
  const from = derivedFrom(head, id)
  if (!from && !/"type":"(?:user|assistant)"/.test(head) && looks < FROM_LOOKS) return void $.clock.after(FROM_EVERY, () => void lookRewound($, id, looks + 1).catch(err => log($, `rewind not looked for: ${String(err)}`)))
  if (from) await takeOver($, id, from)
}
const takeOver = async ($: EngineInterface, id: string, from: string) => {
  const ledgerText = await readOr($, ledgerFile(from))
  const { pid, cards: kept, savedAt } = keptCards(ledgerText, await nowOf($))
  const wasPid = pid || (await readOr($, beatFile(from))).split('\t')[0] || ''
  // A copy of a chat that still runs in its own process is a chat of its own: the first keeps its cards
  // (on Windows as tasklist says, which sees the engine's own process where Git's ps does not)
  const stillRuns = async () => (isWindows ? Boolean((await windowsAlive($))?.has(wasPid)) : (await runOn($, ['ps', '-o', 'pid=', '-p', wasPid]).catch(() => undefined))?.stdout.trim().split(/\s+/)[0] === wasPid)
  if (/^\d+$/.test(wasPid) && wasPid !== enginePid && (await stillRuns())) return
  const now = await nowOf($)
  const endedThen = Number((await readOr($, keepFile(from, 'ended'))).split('\t')[1] ?? 0) * 1000
  const lastAt = Math.max(savedAt, endedThen)
  const isQuitStop = (one: Todo) => one.status === 'stopped' && Boolean(one.stoppedUnasked) && !one.byYou && !hasReport(one) && lastAt > 0 && one.endedAt >= lastAt - QUIT_WINDOW
  const isCut = wasPid !== enginePid
  const finished = parsedOr<unknown>(await readOr($, finishedPath(from)), [])
  const ended = (Array.isArray(finished) ? finished : []).filter(isKeptCard).filter(one => one.status !== 'working')
  const mine = (one: Todo): Todo => ({ ...one, chatWas: one.chatWas || from, bg: undefined, running: undefined, stuckAt: undefined })
  const live = await $.agent.list().catch(() => [])
  // (what was at work there ended with its process, as at a restart: noteClosed)
  const isGoneThere = (one: Todo) => isCut && !one.chat && (one.status === 'working' || isQuitStop(one)) && !live.some(agent => agent.id === one.id && WORKING.includes(agent.status))
  const ledgerIds = new Set(kept.map(one => one.id))
  const theirs = new Set([...ledgerIds, ...ended.map(one => one.id)])
  let brought = 0
  await changeTodos($, list => {
    const known = new Set(list.map(one => one.id))
    const fromLedger = kept.filter(one => !known.has(one.id))
    const fromEnded = ended.filter(one => !known.has(one.id) && !ledgerIds.has(one.id))
    brought = fromLedger.length + fromEnded.length
    return capped(byEnd([...fromEnded, ...list, ...fromLedger])).map(one => (theirs.has(one.id) ? mine(ledgerIds.has(one.id) && isGoneThere(one) ? cutOff(one, now) : one) : one))
  })
  // The person's words, the chat's, its asks and its helpers' records: the copy's own come after
  for (const path of [`${dir}/words/${from}.said.md`, `${dir}/words/${from}.md`, `${dir}/asks/${from}.md`, `${dir}/work/${from}.md`]) {
    const was = await readOr($, path)
    const to = path.replace(`/${from}.`, `/${id}.`)
    if (was) await $.fs.write(to, `${was.replace(/\n*$/, '\n\n')}${await readOr($, to)}`)
  }
  // Each task's instructions and what carries it on, where Carry on looks for them
  const parts = (await $.fs.list(`${dir}/${LEDGER_DIR}/${from}`).catch(() => [])).filter(entry => entry.kind === 'file' && /^[\w-]+\.(?:brief|carry)\.md$/.test(entry.name))
  if (parts.length) await runOn($, ['mkdir', '-p', `${dir}/${LEDGER_DIR}/${id}`])
  for (const entry of parts) if (!(await $.fs.exists(`${dir}/${LEDGER_DIR}/${id}/${entry.name}`))) await $.fs.write(`${dir}/${LEDGER_DIR}/${id}/${entry.name}`, await readOr($, `${dir}/${LEDGER_DIR}/${from}/${entry.name}`))
  await $.fs.write(fromFile(id), `${from}\n`)
  chatFrom = from
  // (a permission brought over waits on its card for the press, as at a restart)
  await clearGates($).catch(err => log($, `admin holds not cleared: ${String(err)}`))
  saveLedgerSoon($)
  await log($, `this chat goes on from ${from} (a rewind): ${brought} cards brought over`)
  void recoverEnded($).catch(err => log($, `ended work not read back: ${String(err)}`))
}

// ---- What a task needs to be carried on ----

// The instructions a task of the chat's own was started with, as the chat wrote them
const saveBrief = async ($: EngineInterface, task: string, prompt: string) => {
  const { id } = await read($, me)
  if (!dir || !SAFE_CHAT.test(id) || !isTaskId(task) || !prompt.trim()) return
  await runOn($, ['mkdir', '-p', `${dir}/${LEDGER_DIR}/${id}`])
  await $.fs.write(ledgerPart(id, task, 'brief'), prompt)
  // (a task started for a plan's to-do is linked to it: plans-tab)
  await planLinked($, id, task, prompt)
}
// The worktree a task made, as its command made it: `git worktree add [-b <branch>] <path>`, the path as the command gives it or
// under the folder it ran in (`cd <folder> &&`, `git -C <folder>`)
const worktreeOf = (command: string, folder: string) => {
  const m = /(?:^|[;&|(\s])git((?:\s+-C\s+\S+)?)\s+worktree\s+add\s+([^;&|\n]+)/.exec(command)
  if (!m) return undefined
  const words = (m[2] ?? '').trim().split(/\s+/).map(word => word.replace(/^["']|["']$/g, ''))
  let branch = ''
  const plain: string[] = []
  for (let at = 0; at < words.length; at += 1) {
    const word = words[at] ?? ''
    if (word === '-b' || word === '-B') branch = words[(at += 1)] ?? ''
    else if (word === '--reason' || word === '--orphan') at += 1
    else if (!word.startsWith('-')) plain.push(word)
  }
  const [path = ''] = plain
  if (!path) return undefined
  const base = /-C\s+(\S+)/.exec(m[1] ?? '')?.[1] ?? /(?:^|[;&|]\s*)cd\s+("[^"]+"|'[^']+'|\S+)\s*&&[^;]*$/.exec(command.slice(0, m.index + 1))?.[1]?.replace(/^["']|["']$/g, '') ?? folder
  const whole = path.startsWith('/') ? path : path.startsWith('~/') ? path : `${base.replace(/\/$/, '')}/${path}`
  // (what a later step names it by: the folder with no ./ or ../ left in it)
  const parts: string[] = []
  for (const part of whole.split('/')) part === '..' ? parts.pop() : part === '.' || (part === '' && parts.length) ? undefined : parts.push(part)
  return { worktree: parts.join('/') || whole, branch }
}
const noteWorktree = async ($: EngineInterface, agent: string, command: string) => {
  const found = worktreeOf(command, cwd)
  if (!found) return
  await changeTodos($, list => {
    const top = topOf(list, agent)
    return list.map(one => (one.id === top && !one.chat ? { ...one, worktree: found.worktree, ...(found.branch ? { branch: found.branch } : {}) } : one))
  })
}
// ---- Where a task's built work is, once the person marks it done ----

// Mark as done never loses what a task built (6 Dec, the person: "sometimes it doesn't push and I don't realize that it doesn't push
// and then it's lost", and "I might want to dismiss it, but then that kind of thing that was built still exists"). On the press, in
// the background so the press waits on nothing, Codopus looks where the commits of the branch the task made are: on main (its tip
// is in the remote's main), already on the remote (a branch there holds its tip), or only on this Mac, which it then pushes to the
// remote as a branch of its own, never main or master, and never by force. It commits nothing: what is not committed stays in the
// worktree, which bin/tidy never removes while anything in it is unsaved, nor a branch not merged. The card under Done says where,
// kept on it (place), so a restart keeps it too
type Place = NonNullable<Todo['place']>
const placing = new Set<string>()
const SAFE_BRANCH = /^(?![-/.])(?!.*\.\.)(?!.*\/\/)[\w./-]{1,200}$/
const MAIN_BRANCH = /^(?:main|master)$/
// The remote's page for a branch, where the remote is GitHub (an https or ssh address): github.com/<owner>/<repo>/tree/<branch>
const branchPage = (url: string, branch: string) => {
  const m = /github\.com[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(url.trim())
  return m ? `https://github.com/${m[1]}/${m[2]}/tree/${branch.split('/').map(encodeURIComponent).join('/')}` : ''
}
// The remote as the person names it: GitHub, else its host
const remoteName = (url: string) => (/github\.com[:/]/.test(url) ? 'GitHub' : (/^(?:[a-z+]+:\/\/)?(?:[^@/\s]+@)?([\w-]+(?:\.[\w-]+)+)[:/]/i.exec(url.trim())?.[1] ?? ''))
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
// Its one line under Done: On main, Saved on GitHub as branch <name>, or Only on this Mac with what is not pushed; and the files
// changed in its worktree that are not committed
const placeLine = (p: Place) =>
  [
    p.where === 'main' ? 'On main' : p.where === 'online' ? `Saved on ${p.host || 'its remote'} as branch ${p.branch}` : `Only on ${thisMac()} · branch ${p.branch}${p.commits ? `, ${plural(p.commits, 'commit')} not pushed` : ''}`,
    p.files ? `${plural(p.files, 'changed file')} not committed` : '',
  ]
    .filter(Boolean)
    .join(' · ')
const placeWork = async ($: EngineInterface, id: string) => {
  const card = (cardsKept ?? (await read($, todos))).find(one => one.id === id)
  if (!card || card.chat || card.parentId || !card.worktree || card.status === 'working' || !card.closedAt || placing.has(id)) return
  placing.add(id)
  try {
    const run = (folder: string, args: string[], timeoutMs = 20_000) => runOn($, ['git', '-C', folder, ...args], { timeoutMs, env: { GIT_TERMINAL_PROMPT: '0' } }).catch(() => ({ exitCode: 1, stdout: '', stderr: '' }))
    const out = async (folder: string, args: string[]) => {
      const r = await run(folder, args)
      return r.exitCode === 0 ? r.stdout.trim() : ''
    }
    const home = await homeFolder($)
    const tree = card.worktree.startsWith('~/') ? `${home}${card.worktree.slice(1)}` : card.worktree
    // (a worktree already taken away, as bin/tidy does once its branch is merged: its branch is looked for in the chat's folder)
    const isThere = Boolean(await out(tree, ['rev-parse', '--show-toplevel']))
    const folder = isThere ? tree : cwd
    const branch = card.branch || (isThere ? await out(tree, ['rev-parse', '--abbrev-ref', 'HEAD']) : '')
    if (!folder || branch === 'HEAD' || !SAFE_BRANCH.test(branch)) return
    const tip = await out(folder, ['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`])
    if (!tip) return
    const files = isThere ? (await out(tree, ['status', '--porcelain', '--untracked-files=all'])).split('\n').filter(Boolean).length : 0
    // (what the remote holds now; with no network, what it held when last fetched)
    await run(folder, ['fetch', '--quiet', 'origin'], 60_000)
    const main = (await out(folder, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])) || ((await out(folder, ['rev-parse', '--verify', '-q', 'refs/remotes/origin/master'])) ? 'origin/master' : 'origin/main')
    const url = await out(folder, ['remote', 'get-url', 'origin'])
    const online = (name: string): Omit<Place, 'at'> => ({ where: 'online', branch: name, ...(remoteName(url) ? { host: remoteName(url) } : {}), ...(branchPage(url, name) ? { page: branchPage(url, name) } : {}) })
    const onMac = async (): Promise<Omit<Place, 'at'>> => ({ where: 'mac', branch, commits: Number(await out(folder, ['rev-list', '--count', tip, '--not', '--remotes'])) || 0 })
    let place: Omit<Place, 'at'>
    let pushed = ''
    if ((await out(folder, ['merge-base', tip, main])) === tip) place = { where: 'main', branch }
    else {
      const holding = (await out(folder, ['branch', '-r', '--contains', tip, '--format=%(refname:short)'])).split('\n').map(name => name.trim()).filter(name => name.startsWith('origin/') && name !== 'origin/HEAD')
      const there = holding.find(name => name === `origin/${branch}`) ?? holding[0]
      if (there) place = online(there.slice('origin/'.length))
      else if (url && !MAIN_BRANCH.test(branch) && main !== `origin/${branch}`) {
        const r = await run(folder, ['push', '-u', 'origin', `refs/heads/${branch}:refs/heads/${branch}`], 120_000)
        pushed = r.exitCode === 0 ? 'pushed' : `not pushed: ${oneLine(r.stderr ?? '').slice(0, 200)}`
        place = r.exitCode === 0 ? online(branch) : await onMac()
      } else place = await onMac()
    }
    const at = await nowOf($)
    const kept: Place = { ...place, ...(files ? { files } : {}), at }
    // (only while the card is still under Done: a task at work again says nothing of it)
    await changeTodos($, list => list.map(one => (one.id === id && one.closedAt && one.status !== 'working' ? { ...one, place: kept } : one)))
    await log($, `task ${id} marked done: branch ${branch} ${pushed ? `${pushed}, ` : ''}${placeLine(kept)}`)
    redraw($)
    await saveFinished($).catch(err => log($, `finished work not kept: ${String(err)}`))
  } finally {
    placing.delete(id)
  }
}
// What a fresh task is told to carry on a task the app's close cut off: everything the ledger and the task's own record hold
const carryText = async ($: EngineInterface, one: Todo, answer: string) => {
  const { id: chat } = await read($, me)
  const worktree = one.worktree || asksOf(one).findLast(ask => ask.release)?.release || one.admins?.find(gate => gate.folder)?.folder || ''
  return named(carryDoc({ ...one, title: titleOf(one), model: one.model ? modelName(one.model) || one.model : '', cwd, worktree, transcript: `${await agentsFolder($, one.chatWas || chat)}/agent-${one.id}.jsonl`, brief: (await readOr($, ledgerPart(chat, one.id, 'brief'))).trim(), asks: one.ask ? asksOf(one) : [], answer }))
}
// Carry on, or an answer to a cut-off task, says nothing in the chat (4 Dec: "this shouldnt be sent"): the task goes on in its own
// run when Claude Code can start it again, else a fresh task the panel starts takes its card's place. One at work again is left be
const carrying = new Set<string>()
const carryOn = ($: EngineInterface, id: string, answer = '', isSelf = false) => {
  const run = carryNow($, id, answer, isSelf)
  onWay(run)
  return run
}
const carryNow = async ($: EngineInterface, id: string, answer: string, isSelf = false) => {
  const list = cardsKept ?? (await read($, todos))
  const one = list.find(card => card.id === topOf(list, id))
  // (said on the card from the press itself, as Start again is)
  if (one && !one.chat && isInterrupted(one) && !answer && !isSelf) pressedLine($, one.id, 'Carry on')
  const { id: chat } = await read($, me)
  if (!one || one.chat || !isInterrupted(one) || !dir || !SAFE_CHAT.test(chat) || carrying.has(one.id) || wakes.some(w => w.target === one.id)) return
  // (one press at a time: then the wake waiting, or the fresh start, holds it)
  carrying.add(one.id)
  const isLive = (await $.agent.list().catch(() => [])).some(agent => agent.id === one.id && WORKING.includes(agent.status))
  const when = new Date(one.endedAt || (await nowOf($))).toISOString().slice(0, 16).replace('T', ' ')
  carrying.delete(one.id)
  if (isLive) return wakeCard($, one.id)
  // (a rewind's card: its record is in the other chat). Sent as an answer is, from the press's own hook (sendWakes)
  const fresh = () => carryFresh($, one, answer, chat)
  if (one.chatWas || one.why === WHY_UNREACHABLE) return fresh()
  wakes.push({ target: one.id, text: named(CARRY_RESUME(when, answer, isSelf)), answers: [], orElse: fresh })
  if (await isInHook($)) await sendWakes($)
}
const carryFresh = async ($: EngineInterface, one: Todo, answer: string, chat: string) => {
  const path = ledgerPart(chat, one.id, 'carry')
  await runOn($, ['mkdir', '-p', `${dir}/${LEDGER_DIR}/${chat}`])
  await $.fs.write(path, await carryText($, one, answer))
  const model = modelName(one.model ?? '')
  const kind = /^c(?:laud|od)opus:quick$/.test(one.kind ?? '') ? 'codopus:quick' : 'codopus:task'
  await log($, `carry on ${one.id}: a fresh task starts from ${path}`)
  // (after the press's hook: a start from inside it waits on that hook for good)
  carrying.add(one.id)
  void panelStart($, { fork: false, background: true, subagentType: kind, description: titleOf(one), prompt: CARRY_PROMPT(path), ...(one.model ? { model: one.model } : {}) }, one.words ?? '')
    .catch(err => log($, `carry on ${one.id}: ${String(err)}`))
    .finally(() => carrying.delete(one.id))
}
// The person's press on Carry on. Its card is drawn at work from the press itself (asPressed), with what they pressed under it,
// before anything is awaited: the task's message went out within a tenth of a second, but its card said Interrupted until a
// drawing made after it reached the app, seconds later under load, and pressing it again did nothing (7 Dec, the person: "I've
// just been clicking Carry On on every single one, and once again, it seems to be non-responsive"). Its key never changes with
// another press (presses), so a press on the next card's Carry on, still on screen, is never a button already gone: two of six
// were, that morning ("ui_press not handled" in the app's log). Not resumed after CARRY_SHOWN, it says Interrupted again, with
// Carry on. One already at work says so
const CARRY_SHOWN = 60_000
const carryPressed = new Set<string>()
// (no new keys for the panel's other buttons, as other presses give them: the next card's Dismiss still answers too)
const carryPress = ($: EngineInterface, id: string) => {
  const one = cardsKept?.find(card => card.id === id)
  if (one && !one.chat && !isInterrupted(one)) return void pressedLine($, id, 'Carry on', one.status === 'working' ? 'it is already at work' : '')
  carryPressed.add(id)
  pressedLine($, id, 'Carry on')
  $.clock.after(CARRY_SHOWN, () => void (carryPressed.delete(id) && drawAgain($)))
  void carryOn($, id).catch(err => log($, `carry on ${id}: ${String(err)}`))
}
// The task a fresh task's instructions carry on, by its id, from the carry file they name
const carriedFrom = (prompt: string) => /\/ledger\/[A-Za-z0-9-]+\/([\w-]+)\.carry\.md/.exec(prompt)?.[1] ?? ''

// ---- Other chats whose process ended with tasks at work ----

// A chat of this Mac that is not open (no fresh file in live/) and whose process is gone, with tasks its ledger kept at work or cut
// off: those tasks are listed under its name, cut off, so the panel shows what every chat had at work after the app comes back. A
// press on the chat's name opens it, where each has Carry on. Ledgers not written for LEDGER_SHOWN are left out
const LEDGER_SHOWN = 3 * 24 * 3_600_000
const ledgersRead = new Map<string, { key: string; ledger: Partial<Ledger> }>()
const pidsSeen = { at: 0, alive: new Set<string>(), asked: '' }
const ledgerOthers = async ($: EngineInterface, me: string, open: Set<string>, now: number): Promise<Shared[]> => {
  if (!dir) return []
  const files = (await $.fs.list(`${dir}/${LEDGER_DIR}`).catch(() => [])).filter(entry => entry.kind === 'file' && entry.name.endsWith('.json') && entry.name !== `${me}.json`)
  for (const name of [...ledgersRead.keys()]) if (!files.some(entry => entry.name === name)) ledgersRead.delete(name)
  const found: { ledger: Partial<Ledger>; cards: Todo[] }[] = []
  // (a chat another went on from, by a rewind, is shown in that one: never again under its own name)
  const goneOn = new Set([chatFrom])
  for (const entry of files) {
    if (entry.mtimeMs && now - entry.mtimeMs > LEDGER_SHOWN) continue
    const key = `${entry.mtimeMs}:${entry.size}`
    const was = ledgersRead.get(entry.name)
    const ledger = was?.key === key ? was.ledger : parsedOr<Partial<Ledger>>(await readOr($, `${dir}/${LEDGER_DIR}/${entry.name}`), {})
    ledgersRead.set(entry.name, { key, ledger })
    if (typeof ledger.from === 'string') goneOn.add(ledger.from)
    if (typeof ledger.chat !== 'string' || !SAFE_CHAT.test(ledger.chat) || open.has(`/${ledger.chat}`) || !Array.isArray(ledger.tasks) || isThrowawayFolder(String(ledger.folder ?? ''))) continue
    const savedAt = Number(ledger.savedAt) || 0
    const cards = ledger.tasks
      .map(one => (one as Partial<LedgerTask>)?.card)
      .filter(isKeptCard)
      .filter(one => !one.parentId && !one.closedAt && !closedThere.has(`${ledger.chat}/${one.id}`) && (one.status === 'working' || isInterrupted(one) || (one.status === 'stopped' && Boolean(one.stoppedUnasked) && !one.byYou && one.endedAt >= savedAt - QUIT_WINDOW)))
    if (cards.length) found.push({ ledger, cards })
  }
  for (let at = found.length - 1; at >= 0; at -= 1) if (goneOn.has(String(found[at]?.ledger.chat))) found.splice(at, 1)
  if (!found.length) return []
  // Whether each process still runs, asked of the Mac at most every FOLLOW_EVERY: one that runs may be a chat whose Codopus Claude
  // switched off, whose tasks still work
  const pids = [...new Set(found.map(one => String(one.ledger.pid ?? '')).filter(pid => /^\d+$/.test(pid)))].sort()
  if (pids.join(',') !== pidsSeen.asked || now - pidsSeen.at > FOLLOW_EVERY) {
    // (on Windows by tasklist, as the engines are Windows processes; one that does not answer leaves every process as running)
    const alive = isWindows && pids.length ? await windowsAlive($) : undefined
    const r = pids.length && !isWindows ? await runOn($, ['ps', '-o', 'pid=', '-p', pids.join(',')]).catch(() => undefined) : undefined
    pidsSeen.alive = isWindows ? new Set(pids.filter(pid => !alive || alive.has(pid))) : new Set((r?.stdout ?? '').split('\n').map(line => line.trim().split(/\s+/)[0] ?? '').filter(pid => pids.includes(pid)))
    pidsSeen.at = now
    pidsSeen.asked = pids.join(',')
  }
  const shown = found.filter(({ ledger }) => !pidsSeen.alive.has(String(ledger.pid ?? '')))
  ledgerShown = new Set(shown.map(({ ledger }) => String(ledger.chat)))
  return shown
    .map(({ ledger, cards }) => ({
      chat: String(ledger.chat),
      title: typeof ledger.title === 'string' ? ledger.title : '',
      folder: typeof ledger.folder === 'string' ? ledger.folder : '',
      host: '',
      at: now,
      cards: cards.map(one => (isInterrupted(one) ? one : cutOff(one, Math.min(now, Number(ledger.savedAt) || now)))).map(one => ({ ...one, bg: undefined, running: undefined })),
      ...(linkOf(ledger.link) ? { link: linkOf(ledger.link) } : {}),
    }))
}

// The person's Dismiss on a cut-off task of a chat that is closed: kept closed in that chat's ledger, so it leaves every panel, and
// that chat's own if it is opened again
const closedThere = new Set<string>()
let ledgerShown = new Set<string>()
const canDismissThere = (one: Todo) => Boolean(one.chat && !one.chat.host && !one.parentId && isInterrupted(one) && ledgerShown.has(one.chat.id))
const dismissThere = async ($: EngineInterface, one: Todo) => {
  const c = one.chat
  if (!c || !canDismissThere(one) || closedThere.has(`${c.id}/${c.agent}`)) return
  closedThere.add(`${c.id}/${c.agent}`)
  othersKept = await update($, others, list => list.map(s => (s.chat === c.id && !s.host ? { ...s, cards: s.cards.filter(card => card.id !== c.agent) } : s)).filter(s => s.cards.length || s.prompts?.length))
  await update($, todosMark, n => n + 1)
  const ledger = parsedOr<Partial<Ledger>>(await readOr($, ledgerFile(c.id)), {})
  const at = await nowOf($)
  if (Array.isArray(ledger.tasks)) await $.fs.write(ledgerFile(c.id), JSON.stringify({ ...ledger, tasks: ledger.tasks.map(t => (t?.card?.id === c.agent ? { ...t, card: { ...t.card, closedAt: at, ask: undefined } } : t)) }, null, 1))
  await log($, `task ${c.agent} of the closed chat ${c.id} dismissed`)
}

// ---- Back by itself after Claude switches it off ----

// Claude's engine switches off an add-on that held its shared helper for five seconds, and that chat has no Codopus until the
// person types /reload-plugins. The engine loads an add-on again by itself when one of its own settings changes, so each chat's
// load writes its beat, keep/<chat>.beat naming the chat's process, every BEAT_EVERY, and starts bin/revive, one on the Mac at a
// time, which changes the setting "revived" (plugin.json's userConfig) when a beat goes quiet while its process still runs.
// Changed, it loads Codopus again in every chat, as an update does
const BEAT_EVERY = 3000
const beatFile = (id: string) => `${dir}/keep/${id}.beat`
const configDir = async ($: EngineInterface) => slashed((await $.env.get('CLAUDE_CONFIG_DIR')) || `${(await homeFolder($)) ?? ''}/.claude`)
// The key this copy has in the settings: codopus@<marketplace> for an installed one, whether Claude Code keeps it in its cache or
// loads it from the marketplace's own folder (a marketplace of a folder on this Mac, as Codopus's own checkout); codopus@inline
// for one loaded with --plugin-dir. On 16 Nov this Mac's chats ran from the checkout, and codopus@inline would have changed nothing
const ownKey = async ($: EngineInterface, configDir: string) => {
  const market = /\/plugins\/cache\/([^/]+)\/codopus\//.exec(pluginRoot($))?.[1]
  if (market && /^[\w.-]+$/.test(market)) return `codopus@${market}`
  const known = parsedOr<Record<string, { installLocation?: string }>>(await readOr($, `${configDir}/plugins/known_marketplaces.json`), {})
  const name = Object.entries(known).find(([, one]) => typeof one?.installLocation === 'string' && one.installLocation && (pluginRoot($) === one.installLocation || pluginRoot($).startsWith(`${one.installLocation.replace(/\/$/, '')}/`)))?.[0]
  return name && /^[\w.-]+$/.test(name) ? `codopus@${name}` : 'codopus@inline'
}
let beatLine = ''
const beat = async ($: EngineInterface, id: string) => {
  if (!dir || !beatLine || isEnded) return
  await $.fs.write(beatFile(id), beatLine)
  // The proof that it comes back, for someone who wants to see it: keep/<chat>.hold-test holding this chat's process number, written
  // by hand, makes this chat's Codopus hold Claude's helper long enough to be switched off, once, in the next drawing of its panel
  // or the next message: the engine switches off only an add-on that holds the helper while one of its hooks is answering, not in a
  // timer of its own (16 Nov trial). It is taken away whatever it holds
  const proof = `${dir}/keep/${id}.hold-test`
  if (!isHoldTestDue && (await $.fs.exists(proof))) {
    const said = (await readOr($, proof)).trim()
    await runOn($, ['rm', '-f', proof])
    if (said !== enginePid) return void log($, "a hold-test file that did not name this chat's process was taken away")
    isHoldTestDue = true
    $.ui.invalidate('ui.render')
  }
}
let isHoldTestDue = false
const holdTest = async ($: EngineInterface) => {
  if (!isHoldTestDue) return
  isHoldTestDue = false
  await log($, "holding Claude's helper on purpose, as keep/<chat>.hold-test asked")
  const end = Date.now() + 10_000
  while (Date.now() < end) Math.sqrt(Date.now())
}
const startReviver = async ($: EngineInterface, id: string) => {
  if (!dir || !SAFE_CHAT.test(id)) return
  if (!enginePid) enginePid = await pidOfEngine($)
  if (!/^\d+$/.test(enginePid)) return
  // A load the setting brought back says so in the log, with how long its chat had gone without it
  const back = (await readOr($, `${dir}/keep/${id}.revived`)).trim().split('\n').at(-1)?.split(' ') ?? []
  const backAt = Number(back[0] ?? 0) * 1000
  if (backAt && (await nowOf($)) - backAt < 120_000) await log($, `back after Claude switched Codopus off in this chat (its beat was quiet ${back[1] ?? '?'} s)`)
  const config = await configDir($)
  const settings = `${config}/settings.json`
  if (/[\t\n]/.test(settings)) return
  // and, on a line of its own, the load that writes it: one that beats again after the watcher's change was never off, only slow
  // (bin/revive; a watcher of an older version reads the first line as before)
  beatLine = `${enginePid}\t${await ownKey($, config)}\t${settings}\n${thisLoad}\n`
  await beat($, id)
  everyLoad($, BEAT_EVERY, () => beat($, id).catch(() => undefined))
  // In a session of its own, so it outlives the chat's process; it leaves at once when one of this copy already runs
  const script = `nohup /usr/bin/perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' "$1" "$2" >/dev/null 2>&1 </dev/null &`
  const r = isWindows
    ? await startOnWindows($, 'exec "$1" "$2" >/dev/null 2>&1 </dev/null', [`${pluginRoot($)}/bin/revive`, dir])
    : await runOn($, ['/bin/sh', '-c', script, 'sh', `${pluginRoot($)}/bin/revive`, dir]).catch(err => ({ exitCode: -1, stderr: String(err) }))
  if (r.exitCode !== 0) await log($, `the watcher that brings Codopus back was not started: ${r.stderr.slice(0, 200)}`)
}
// A chat that ends leaves no beat behind
const endBeat = async ($: EngineInterface, id: string) => {
  beatLine = ''
  // (the moment it ended, so a restart that follows says when, though the beat is gone)
  if (dir && SAFE_CHAT.test(id) && enginePid) await $.fs.write(`${dir}/keep/${id}.ended`, `${enginePid}\t${Math.round(await nowOf($))}\n`).catch(() => undefined)
  if (dir && SAFE_CHAT.test(id)) await runOn($, ['rm', '-f', beatFile(id)]).catch(() => undefined)
}
const SAFE_CHAT = /^[A-Za-z0-9-]{1,80}$/

// ---- Tasks keep their prompt cache an hour, as the chat does ----

// With Claude Code's 5 minutes, a task or helper that waits longer on a command or a helper pays to read its whole context again (a
// person's tasks woken after a wait rewrote theirs 82 times, a fifth of what Codopus cost them). So each chat's start sets
// subagentPromptCacheTtl to "1h" in the person's own settings.json, every other key as it was, as install/install.sh does for an install
// from codopus.ai, here for one made from the marketplace. A value already there, whatever it is, is the person's and stays; so
// does a file that cannot be read, is not a JSON object, or holds a number of more than 15 digits, which would come back changed
const TASK_CACHE = 'subagentPromptCacheTtl'
const setTaskCache = async ($: EngineInterface) => {
  const settings = `${await configDir($)}/settings.json`
  const isThere = await $.fs.exists(settings).catch(() => true)
  const text = isThere ? await $.fs.read(settings).catch(() => undefined) : ''
  if (text === undefined || /[-:[,\s]\d{16,}|\d\.\d{16,}/.test(text)) return
  const d = parsedOr<unknown>(text.trim() ? text : '{}', undefined)
  if (!d || typeof d !== 'object' || Array.isArray(d) || TASK_CACHE in d) return
  await $.fs.write(settings, `${JSON.stringify({ ...d, [TASK_CACHE]: '1h' }, null, 2)}\n`)
  await log($, `tasks keep their prompt cache an hour: ${TASK_CACHE} set to "1h" in ${settings}`)
}
const REVIVED_KEY = 'codopus.revived'
