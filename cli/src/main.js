import { createInterface } from 'node:readline/promises'

import { forgetMe, joinAs, leave, linkCode, loadMe, nameInCodopus, NAME_RULE, placeFor, placeOf, send } from './board.js'
import { allTime, figuresFrom, figuresOf, onceEach } from './count.js'
import { findChats, foldersOf } from './find.js'
import { readAll } from './readAll.js'

const { stdin, stdout } = process
const hasColour = stdout.isTTY && !process.env.NO_COLOR
const paint = code => text => (hasColour ? `\x1b[${code}m${text}\x1b[0m` : `${text}`)
const [bold, soft, purple, green] = [paint(1), paint(90), paint('1;38;5;141'), paint(32)]
const say = (text = '') => stdout.write(`${text}\n`)
const count = n => n.toLocaleString('en-US')

const PAGE = 'https://www.codopus.ai/leaderboard'
const UNREACHED = "Couldn't reach the leaderboard. Try again in a minute."
const HELP = `Shows how much your Claude Code and Codex agents worked, and joins the Codopus leaderboard.

  npx codopus         Your last 30 days. Pick a username to join, or run it again to update
  npx codopus leave   Take your username and totals off the leaderboard
  npx codopus link    A code that moves your username into the Codopus app

It reads the chats on this computer and sends nothing until you pick a username.`

// 9d 0h 18m, 5h 03m, 45m, as the leaderboard writes it
export const hours = ms => {
  const m = Math.round(ms / 60_000)
  const [d, h, mm] = [Math.floor(m / 1440), Math.floor(m / 60) % 24, String(m % 60).padStart(2, '0')]
  return d ? `${d}d ${h}h ${mm}m` : h ? `${h}h ${mm}m` : `${m}m`
}
const times = ({ work, clock }) => {
  const x = clock ? work / clock : 0
  return x ? `${x.toFixed(2)}×` : '–'
}
const placeText = place => purple(`#${place.rank} of ${place.total}`)

const countAll = async now => {
  const files = await findChats(await foldersOf())
  if (!files.length) return undefined
  const line = 'Reading your Claude Code and Codex history on this computer'
  let shown = 0
  if (!stdout.isTTY) say(line)
  else stdout.write(soft(line))
  const { agents, failed } = await readAll(files, read => {
    if (!stdout.isTTY || Date.now() - shown < 100) return
    shown = Date.now()
    stdout.write(`\r\x1b[K${soft(`${line}  ${Math.floor(read * 100)}%`)}`)
  })
  if (stdout.isTTY) say(`\r\x1b[K${soft(line)}`)
  if (failed) say(soft(`${count(failed)} of ${count(files.length)} files couldn't be read and are left out.`))
  const once = onceEach(agents)
  return once.length ? { once, figures: figuresOf(once, now) } : undefined
}

const table = (title, f) => {
  say()
  say(bold(title))
  say(`AI time              ${bold(hours(f.work))}`)
  say(`Real time            ${hours(f.clock)}`)
  say(`Efficiency           ${times(f)}`)
  say(`Most agents at once  ${purple(f.most)}`)
  say()
}

const askToJoin = async figures => {
  say(soft('Joining sends these totals for today, 7 days, 30 days and all time.'))
  say(soft('Your chats, code and file names stay on this computer.'))
  const lines = createInterface({ input: stdin, output: stdout })
  // Ctrl+C or Ctrl+D is a no
  const closed = new Promise(done => lines.once('close', () => done('')))
  try {
    for (;;) {
      const name = (await Promise.race([lines.question('Pick a username to join: '), closed])).trim()
      if (!name) return void say(`${stdin.readableEnded ? '\n' : ''}Nothing was sent.`)
      if (!NAME_RULE.test(name)) {
        say('Use 3 to 20 letters, numbers, - or _.')
        continue
      }
      const said = await joinAs(name, figures)
      if (said === 'joined') return name
      if (said === 'unreached') return void say(UNREACHED)
      say(said === 'taken' ? `Someone already has ${name}.` : `${name} can't be used.`)
    }
  } finally {
    lines.close()
  }
}

const run = async () => {
  const now = Date.now()
  const got = await countAll(now)
  if (!got) {
    say('No Claude Code or Codex chats found on this computer.')
    return 1
  }
  const { once, figures } = got
  const [range, title] = figures.d30.work ? ['d30', 'Your last 30 days'] : ['all', 'All time']
  table(title, figures[range])

  const inCodopus = await nameInCodopus()
  if (inCodopus) {
    say(`You're on the leaderboard as ${bold(inCodopus)}, and Codopus keeps it up to date.`)
    say(`${PAGE}/${inCodopus}`)
    return 0
  }
  const me = await loadMe()
  if (me.token) {
    const all = allTime(figures.all, me.all, figuresFrom(once, me.sentAt ?? now, now))
    const said = await send(me, { ...figures, all }, now)
    if (said === 'unreached') {
      say(UNREACHED)
      return 1
    }
    if (said === 'sent') {
      const place = await placeOf(me.name, range)
      say(`${green('Updated.')} ${place ? `You're ${placeText(place)}.` : ''}`)
      say(`${PAGE}/${me.name}`)
      return 0
    }
    await forgetMe()
    say(`${me.name} is no longer on the leaderboard.`)
  }

  const place = await placeFor(figures[range].work, range)
  if (place?.rank) say(`That puts you ${placeText({ rank: place.rank, total: place.total + 1 })} on the leaderboard.\n`)
  else if (place) say(`${count(place.total)} people are on the leaderboard.\n`)
  if (!stdin.isTTY || !stdout.isTTY) {
    say(`Run npx codopus in a terminal to join: ${PAGE}`)
    return 0
  }
  const name = await askToJoin(figures)
  if (!name) return 0
  const joined = place?.rank ? undefined : await placeOf(name, range)
  say()
  say(`${green("You're on it.")} ${joined ? `${placeText(joined)}. ` : ''}${PAGE}/${name}`)
  say(soft('Run npx codopus again to update it. The Codopus app does it for you: https://www.codopus.ai'))
  return 0
}

const withMe = async what => {
  const me = await loadMe()
  if (me.token) return what(me)
  const inCodopus = await nameInCodopus()
  say(inCodopus ? `${inCodopus} joined from Codopus. Change it in its Leaderboard tab.` : "You haven't joined the leaderboard from this computer.")
  return 1
}
const commands = {
  leave: () => withMe(async me => {
    if (!(await leave(me))) {
      say(UNREACHED)
      return 1
    }
    await forgetMe()
    say(`${me.name} is off the leaderboard, and its totals are deleted.`)
    return 0
  }),
  link: () => withMe(async me => {
    const code = await linkCode(me)
    if (typeof code !== 'string') {
      say(UNREACHED)
      return 1
    }
    say(`Your code: ${bold(code)}`)
    say("In Codopus, open the Leaderboard tab and enter it under Join. It works once, for 30 minutes.")
    return 0
  }),
}

export const main = async ([command, ...rest]) => {
  if (!command) return run()
  if (commands[command] && !rest.length) return commands[command]()
  say(HELP)
  return ['help', '--help', '-h'].includes(command) ? 0 : 1
}
