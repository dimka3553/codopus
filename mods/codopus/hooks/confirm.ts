// Payments and what can't be undone, with no engine in it: what a task's call would do, read from the call itself and from the page
// it would press on, never from the task's own words; the one card that asks the person to confirm exactly that; and the plain words
// of a command Claude Code blocked. (8 Dec, the person, after an Allow that showed only a command for a $100 payment: "Before any
// payment or serious non-reversible action, it should be a very clear confirmation. Moreover, it should probably be enforced on a
// way deeper level than an agent thinking that it's a non-reversible action, so it has to be verified somehow.")
// A press on a page is judged by my own screen as it presses (screen/main.swift: `aim`, and its refusal without a grant);
// everything else here, by what the command, its scripts or the connector's call say.
import { commandAt, pathOf as fullPath, progName, shellWords } from './shell'

const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text)
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

// One act to confirm: the amber question, the yes button's words, what it is about (Markdown lines), and for a press on the task's
// own screen what the grant names (the screen and the press as the screen read it)
// (`aim`: what the screen read of the press, for its card made again with the picture taken as it asks)
// (`no`: the refusing button's words where they are not Don't allow; `amount` and `site`: what a payment's card follows after the press)
export type Act = { kind: 'money' | 'delete' | 'deploy' | 'email' | 'press'; ask: string; yes: string; no?: string; amount?: string; site?: string; lines: string[]; seal?: { screen: string; print: string }; aim?: Aim }

// ---- A press on my own screen ----
// Its runner named in a command (by any path that ends in bin/screen, or the program itself), with a press: click, key, type, js, an
// item of an app's menus, an app it opens, and a page it opens only where that is a file of this Mac's (a web page costs no `aim`)
export type ScreenCall = { name: string; verb: string; args: string[] }
const PRESS_VERBS = ['click', 'key', 'type', 'js', 'menu', 'app']
const isPress = (verb: string, args: string[]) => PRESS_VERBS.includes(verb) || (verb === 'browser' && args.some(one => /^file:/i.test(one)))
// The command with the shell's own redirections taken out, outside quotes, as they are no words of a press (9 Dec: `click 'Quick buy
// $25.00 credits' 2>&1 | tail` was aimed at "… credits 2>", found nothing, and no card asked), a quoted '>' kept
const unredirected = (command: string) => {
  let quote = ''
  let out = ''
  for (let i = 0; i < command.length; i++) {
    const c = command[i] ?? ''
    if (quote) quote = c === quote ? '' : quote
    else if (c === "'" || c === '"') quote = c
    else if (/\s/.test(command[i - 1] ?? ' ')) {
      const m = /^\d*(?:>>?|<|&>>?)(?:&\d+|\s*[^\s;&|<>'"]+)?/.exec(command.slice(i))
      if (m && m[0]) {
        i += m[0].length - 1
        continue
      }
    }
    out += c
  }
  return out
}
// The words with the shell's plain variables put in, as set earlier in the same command (`S=/plug/codopus/bin/screen; N=t; $S $N
// click e5`): 10 Dec, Clipify's Approve was pressed that way, read as no press, and asked "Can I click "Got it" and another button?"
const withVariables = (list: string[][]) => {
  const set = new Map<string, string>()
  return list.map(words => {
    if (words.every(one => /^[A-Za-z_]\w*=/.test(one))) for (const one of words) set.set(one.slice(0, one.indexOf('=')), one.slice(one.indexOf('=') + 1))
    return words.map(one => {
      const name = /^\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)\})$/.exec(one)
      return name ? (set.get(name[1] ?? name[2] ?? '') ?? one) : one
    })
  })
}
export const screenCalls = (command: string): ScreenCall[] =>
  withVariables(shellWords(unredirected(command))).flatMap(words => {
    const i = commandAt(words)
    const head = progName(words[i] ?? '')
    if (['bash', 'sh', 'zsh'].includes(head) && words[i + 1] === '-c') return screenCalls(words[i + 2] ?? '')
    const at = ['bash', 'sh', 'zsh'].includes(head) ? i + 1 : i
    const [runner = '', name = '', verb = '', ...args] = words.slice(at)
    if (!/(?:^|[\\/])(?:bin|screen)[\\/]screen$/.test(runner) || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) || !isPress(verb, args)) return []
    // (a password typed from the keychain presses nothing)
    if (verb === 'type' && args[0] === '--key') return []
    return [{ name, verb, args }]
  })
// What the screen says a press would hit (`screen NAME aim VERB ...`): nothing to confirm, or the press, the page and what it reads.
// `app`: the press is in a Mac app's window, `site` the app's name; `allow`: an app, a folder or a single file not on the person's
// list of those a task's screen may use, which a press adds for good (`site` its name, the home shown as ~; `url` its full path;
// `file` the file it opens and `using` the app that opens it)
export type Aim = { need?: boolean; app?: boolean; allow?: string; site?: string; url?: string; title?: string; button?: string; how?: string; why?: string; amounts?: string[]; lines?: string[]; print?: string; box?: number[]; file?: string; using?: string }
export const aimOf = (stdout: string): Aim | undefined => {
  try {
    const one = JSON.parse(stdout.trim().split('\n').pop() ?? '') as Aim
    return one && typeof one === 'object' ? one : undefined
  } catch {
    return undefined
  }
}

// What a page says beside its labels, as the screen reads it (`look`'s words: `text "From"`, `field "Amount", holding "100.00"`,
// `list of choices "Pay from", showing "Main ••5694"`): the payment's own facts, by their usual labels
const FACTS: [string, RegExp][] = [
  ['Amount', /^(?:amount|total|you send|you pay|amount to send|payment amount|transfer amount)$/],
  ['From', /^(?:from|pay from|send from|source|from account|funding account|withdraw from)$/],
  ['To', /^(?:to|pay to|send to|recipient|payee|beneficiary|destination|to account)$/],
  ['Method', /^(?:method|payment method|send by|via|payment type|delivery method)$/],
  ['Subject', /^subject$/],
  ['Message', /^(?:message|your message|write a (?:reply|message)|reply|how can we help(?: you)?\??|describe (?:your|the) (?:issue|problem)|details|comment|your question|question|body|additional (?:details|information))$/],
  ['Memo', /^(?:memo|note|reference|description)$/],
]
const AMOUNT = /[$€£]\s?\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*(?:\.\d{1,2})?\s?(?:USD|EUR|GBP|CAD|AUD)\b/
const partOf = (line: string) => {
  const m = /^([a-z][a-z ]*?) "((?:[^"\\]|\\.)*)"(.*)$/.exec(line)
  if (!m) return { kind: '', name: line.trim(), value: '' }
  const value = /, (?:holding|showing) "((?:[^"\\]|\\.)*)"/.exec(m[3] ?? '')?.[1] ?? ''
  return { kind: m[1] ?? '', name: (m[2] ?? '').trim(), value: value.trim() }
}
export const pageFacts = (lines: string[]): Record<string, string> => {
  const parts = lines.map(partOf)
  const facts: Record<string, string> = {}
  parts.forEach((part, n) => {
    const said = part.name.replace(/\s*(?:[:*]|…|\.\.\.)\s*$/, '').toLowerCase()
    // (a message is only what a box to type in holds, never the words after a heading that reads like its label: 8 Dec, "How can we
    // help?" over Stripe's search said "- Message: Search for")
    const isBox = /field|text area|text box|editor/.test(part.kind)
    const inline = /^([A-Za-z ]{2,24}):\s*(.+)$/.exec(part.name)
    for (const [fact, label] of FACTS) {
      if (facts[fact] || (fact === 'Message' && (!isBox || !part.value))) continue
      if (label.test(said)) {
        // its own value (a field, a list), else the next words that say something
        const next = part.value || parts.slice(n + 1, n + 4).map(one => one.value || one.name).find(one => one && !FACTS.some(([, other]) => other.test(one.replace(/\s*[:*]\s*$/, '').toLowerCase())))
        if (next) facts[fact] = cut(oneLine(next), fact === 'Message' ? 300 : 80)
      } else if (inline && label.test((inline[1] ?? '').trim().toLowerCase())) facts[fact] = cut(oneLine(inline[2] ?? ''), fact === 'Message' ? 300 : 80)
    }
  })
  return facts
}
const MONEY_VERBS = ['send', 'pay', 'transfer', 'withdraw', 'wire', 'buy', 'purchase']
const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`
// What a press does, by the words of the button it presses, never by the site alone (8 Dec: "Send message" to Stripe's support said
// "once it goes, the money has left the account", as every page on stripe.com counted as a money site). Money moves only where the
// button says so, or where it sends, confirms or approves on a page that shows the sum it sends
const PRESS_MESSAGE = /\b(?:message|messages|reply|comment|post|chat|ticket|request|feedback|question|enquiry|inquiry|answer|review|form)\b/
const PRESS_MONEY = /\b(?:pay|payment|transfer|withdraw|wire|buy|purchase|order|check ?out|money|funds|payout|top ?up)\b/
const PRESS_DELETE = /\b(?:delete|remove|empty (?:the )?(?:trash|bin)|close (?:my |the |this )?account|deactivate|revoke|erase|cancel (?:my |the |this )?(?:subscription|plan|account|membership))\b/
const PRESS_PUBLISH = /\b(?:publish|deploy|go live)\b/
// (a press that agrees to terms or creates an account, as the screen holds it: 10 Dec, Stripe's "Agree and continue")
const PRESS_AGREE = /^(?:i )?agree\b|\bagree (?:and|&|to)\b|\baccept (?:and |& )?(?:the |these |our |all )?(?:terms|agreement|conditions)\b|^accept (?:and|&) continue\b|\bcreate (?:my |an |your )?account\b/
const PRESS_SENDS = /^(?:send|submit|post|confirm|approve|authori[sz]e|complete|subscribe|upgrade)\b/
// What it does, said on its card: the question, its yes, what it does in a line, and why it can't be undone
// (in an app: Don't Save throws away unsaved changes, Replace overwrites what is there)
type PressDoes = { kind: Act['kind']; does: 'money' | 'email' | 'message' | 'delete' | 'discard' | 'overwrite' | 'publish' | 'sends' | 'agree' | 'press' }
export const pressDoes = (aim: Pick<Aim, 'button' | 'why' | 'how' | 'app'>, amount: string): PressDoes => {
  const label = (aim.button ?? '').toLowerCase().replace(/’/g, "'")
  const first = label.split(/\s+/)[0] ?? ''
  if (/email (?:site|app)/.test(aim.why ?? '') && (first === 'send' || !label)) return { kind: 'email', does: 'email' }
  if (/messaging app/.test(aim.why ?? '') && (first === 'send' || !label || aim.how === 'enter')) return { kind: 'press', does: 'message' }
  if (aim.app && /^don'?t save\b/.test(label)) return { kind: 'delete', does: 'discard' }
  if (aim.app && /^replace\b/.test(label)) return { kind: 'delete', does: 'overwrite' }
  if (PRESS_DELETE.test(label)) return { kind: 'delete', does: 'delete' }
  if (PRESS_PUBLISH.test(label)) return { kind: 'press', does: 'publish' }
  if (PRESS_MESSAGE.test(label) && !PRESS_MONEY.test(label)) return { kind: 'press', does: 'message' }
  if (PRESS_MONEY.test(label) || (amount && (PRESS_SENDS.test(label) || !label))) return { kind: 'money', does: 'money' }
  if (PRESS_AGREE.test(label)) return { kind: 'press', does: 'agree' }
  if (PRESS_SENDS.test(label)) return { kind: 'press', does: 'sends' }
  return { kind: 'press', does: 'press' }
}
const PRESS_UNDO: Record<PressDoes['does'], string> = {
  money: "It can't be undone: once it goes, the money has left the account.",
  email: "It can't be undone: a sent email can't be taken back.",
  message: "It can't be undone: a sent message can't be taken back.",
  delete: "It can't be undone: what it deletes is gone.",
  discard: "It can't be undone: the changes it throws away are gone.",
  overwrite: "It can't be undone: what it overwrites is gone.",
  publish: "It can't simply be undone: once it is out, others can see it.",
  sends: "It can't be undone: once sent, it can't be taken back.",
  agree: '',
  press: "It can't be undone.",
}
// The card for a press the screen holds: its question says what happens with the figures the page shows, never the task's words.
// `pictured`: a picture of the task's screen goes with it, the press marked (gate.tsx)
export const pressAct = (aim: Aim, screen: string, pictured = false): Act | undefined => {
  if (!aim.need || !aim.print) return undefined
  if (aim.allow === 'app' || aim.allow === 'folder' || aim.allow === 'file') return allowAct(aim, screen)
  const facts = pageFacts(aim.lines ?? [])
  const amounts = aim.amounts ?? []
  // (the sum the button itself names first: fal.ai's "Quick buy $25.00 credits" stands among a dozen sums, 9 Dec)
  const found = AMOUNT.exec(aim.button ?? '')?.[0] ?? AMOUNT.exec(facts.Amount ?? '')?.[0] ?? (amounts.length === 1 ? amounts[0] : '')
  // (a press in a Mac app's window is "in Mail", one on a page "on example.com")
  const isApp = aim.app === true
  const button = aim.button ? `“${aim.button}”` : isApp ? 'a button' : 'a script that presses or submits'
  const site = aim.site || (isApp ? 'an app' : 'a page')
  const at = isApp ? 'in' : 'on'
  const first = (aim.button ?? '').toLowerCase().split(/\s+/)[0] ?? ''
  const { kind, does } = pressDoes(aim, found ?? '')
  // (a sum is said as what it sends only when money moves)
  const amount = does === 'money' ? (found ?? '') : ''
  const verb = BUYS.test((aim.button ?? '').toLowerCase()) ? 'Buy' : MONEY_VERBS.includes(first) ? capital(first) : 'Pay'
  const short = aim.button ? cut(aim.button, 30) : ''
  // A purchase (a sum and no one it goes to) names the sum, the site and what pays, on its button too (9 Dec, the person: "Buy
  // $25.00 on fal.ai with your saved card")
  const method = facts.Method || paidWith(aim.lines ?? [])
  const buys = does === 'money' && amount && !facts.To ? `${verb} ${amount} on ${site} with ${method}` : ''
  const ask =
    does === 'email' ? `Send this email${facts.To ? ` to ${facts.To}` : ''}?`
    : buys ? `${buys}?`
    : does === 'money' && amount ? `${verb} ${amount}${facts.From ? ` from ${facts.From}` : ''}${facts.To ? ` to ${facts.To}` : ''}?`
    : does === 'money' ? `Pay with ${button} ${at} ${site}?`
    : does === 'message' ? `Send this message${facts.To ? ` to ${facts.To}` : ''} ${at} ${site}?`
    : does === 'delete' ? `Delete with ${button} ${at} ${site}?`
    : does === 'discard' ? `Throw away the unsaved changes in ${site}?`
    : does === 'overwrite' ? `Overwrite what is there with ${button} in ${site}?`
    : does === 'publish' ? `Publish with ${button} ${at} ${site}?`
    : does === 'sends' ? `Send what is filled in ${at} ${site}?`
    : `Press ${button} ${at} ${site}?`
  const yes =
    does === 'email' ? 'Send it'
    : does === 'message' ? `Send this message${facts.To ? ` to ${cut(facts.To, 30)}` : ` ${at === 'in' ? 'in' : 'to'} ${site}`}`
    : buys || (does === 'money' && amount) ? buys || `${verb} ${amount}`
    : does === 'delete' ? 'Delete it'
    : does === 'discard' ? 'Throw them away'
    : does === 'overwrite' ? 'Replace it'
    : does === 'publish' ? 'Publish it'
    : does === 'sends' ? `Send it to ${site}`
    : short ? `Press “${short}”` : isApp ? 'Press it' : 'Run the script'
  const item = aim.button ? button : 'an item'
  const how =
    aim.how === 'enter' ? (aim.button || !isApp ? `presses Enter, which presses ${button},` : 'presses Enter')
    : aim.how === 'menu' ? `chooses ${item} from its menus`
    : aim.how === 'key' ? `presses a key that chooses ${item}`
    : aim.how === 'script' ? `runs a script that presses ${aim.button ? button : 'or submits'}`
    : `presses ${button}`
  const what =
    does === 'money' ? 'It moves money.'
    : does === 'email' ? 'It sends the email.'
    : does === 'message' ? (isApp ? `It sends the message typed in ${site}.` : `It sends the message typed on the page to ${site}.`)
    : does === 'delete' ? 'It deletes something.'
    : does === 'discard' ? 'It throws away the unsaved changes.'
    : does === 'overwrite' ? 'It overwrites what is there.'
    : does === 'publish' ? 'It puts something out where others see it.'
    : does === 'sends' ? (isApp ? 'It sends what is filled in there.' : `It sends what is filled in on the page to ${site}.`)
    : ''
  // A press that agrees is asked in the fewest words: what pressing it accepts, and the picture (10 Dec, the person: "I don't
  // care if it can be undone or not ... I need to see: should I click the button to accept the terms?")
  if (does === 'agree')
    return { kind, ask: `Can I ${ask.charAt(0).toLowerCase()}${ask.slice(1)}`, yes, lines: [`Pressing it accepts what ${site} asks you to agree to${aim.title ? ` (“${cut(oneLine(aim.title), 60)}”)` : ''}. I press it for you, once.`, pictured ? `The picture is my screen as it is now, with ${button} marked in red.` : ''].filter(Boolean), seal: { screen, print: aim.print }, aim }
  const shown = Object.entries(facts).filter(([fact]) => (fact !== 'Amount' || !amount) && (does === 'money' || fact !== 'Method')).map(([fact, value]) => `- ${fact}: ${value}`)
  // (a press in an app is outlined only where the screen found where it lands: a menu's item or a key has no place to outline)
  const isMarked = !isApp || (Array.isArray(aim.box) && aim.box.length === 4)
  const lines = [
    does === 'money' ? `Pressing it ${amount ? `charges ${amount}` : 'pays'} ${at} ${site} now${buys ? `, with ${method}` : ''}: my own screen ${how}${aim.title ? ` (“${cut(oneLine(aim.title), 60)}”)` : ''}.` :
    `My next step ${how} ${at} ${site}${aim.title ? ` (“${cut(oneLine(aim.title), 60)}”)` : ''}, on my own screen. ${what}`.trim(),
    [...(amount ? [`- Amount: ${amount}`] : does === 'money' && amounts.length > 1 ? [`- Amounts on the page: ${amounts.slice(0, 6).join(', ')}`] : []), ...shown].join('\n'),
    pictured ? (isMarked ? `The picture is my screen as it is now, ${aim.button ? `with ${button}` : 'with what it presses'} marked in red.` : PICTURED) : '',
    PRESS_UNDO[does],
    does === 'money' ? `After your press this card says what ${site} answers: ${buys ? 'Charging…, then Bought, or Not charged' : verb === 'Send' ? 'Sending…, then Sent, or Not sent' : 'Paying…, then Paid, or Not paid'} and why.` : '',
    `Only your press on ${yes} lets this one press through, once.`,
  ].filter(Boolean)
  return { kind, ask, yes, ...(does === 'money' ? { no: `Don't ${verb.toLowerCase()}`, amount, site } : {}), lines, seal: { screen, print: aim.print }, aim }
}
const PICTURED = "The picture is my screen as it is now."
// An app, a folder or one file not on the person's list of those a task's screen may use without asking: a plain "Can I ...?" that
// names the file and the app that opens it, what the press allows and for how long. Their press adds it for good, for every
// task, and a press in it that sends, pays or deletes still asks on its own card. No picture: the screen as it is says nothing of
// a folder (15 Dec, the person: "that image has nothing to do with using a folder")
const allowAct = (aim: Aim, screen: string): Act => {
  const kind = aim.allow === 'app' ? 'app' : aim.allow === 'file' ? 'file' : 'folder'
  const what = cut(oneLine(aim.site || (kind === 'app' ? 'an app' : kind === 'file' ? 'a file' : 'a folder')), 80)
  const file = aim.file ? cut(oneLine(aim.file), 80) : ''
  const name = file ? (file.split('/').pop() ?? file) : ''
  const using = aim.using ? cut(oneLine(aim.using), 40) : ''
  const yes = kind === 'app' ? `Allow ${cut(what, 30)}` : kind === 'file' ? 'Allow this file' : 'Allow this folder'
  const ask =
    kind === 'app' ? `Can I open ${what} on my own screen?`
    : kind === 'file' ? `Can I open ${what} on my own screen?`
    : `Can I open files in ${what} on my own screen?`
  const wants =
    kind === 'app' ? `I want to open ${what} on my own screen, where you can watch it with View screen.`
    : `I want to open ${kind === 'folder' ? (name ? `“${name}”` : 'a file from this folder') : 'it'}${using ? ` in ${using}` : ''} on my own screen.`
  const lines = [
    wants,
    aim.url ? `- ${kind === 'app' ? 'App' : kind === 'file' ? 'File' : 'Folder'}: ${aim.url}` : '',
    kind === 'app' ? `What you allow: from now on, any task may open and use ${what} on its own screen without asking you again.`
    : kind === 'file' ? 'What you allow: from now on, any task may open this one file on its own screen without asking you again. Nothing else in its folder.'
    : 'What you allow: from now on, any task may open files in this folder and the folders in it on its own screen without asking you again.',
    `Sending, paying or deleting ${kind === 'app' ? 'in it' : 'from there'} still asks you each time.`,
    `Only your press on ${yes} adds it to your list.`,
  ].filter(Boolean)
  return { kind: 'press', ask, yes, lines, seal: { screen, print: aim.print ?? '' }, aim }
}
const BUYS = /\b(?:buy|purchase|top ?up|add (?:credits?|funds?)|order|subscribe|upgrade|check ?out)\b/
// What pays for a purchase, as the page shows it: a card it names (Visa ••4242), else a saved card or payment method
const paidWith = (lines: string[]) => {
  const names = lines.map(line => partOf(line).name)
  const card = names.find(one => /(?:•{2,}|\*{4}|ending(?: in)?)\s*\d{4}\b/i.test(one))
  return card ? cut(oneLine(card), 40) : names.some(one => /\bcard\b/i.test(one)) || !names.some(one => /\b(?:paypal|bank|account)\b/i.test(one)) ? 'your saved card' : 'your saved payment method'
}

// ---- What the page said after a payment press: the card follows it to Bought or Not charged (gate.tsx) ----
// The words of each part `screen NAME look --whole` reads, the page's console left out
const namesOf = (look: string) =>
  look.split('\n').flatMap(line => {
    const m = /^\s*(?:[a-z][a-z ]*? )?"((?:[^"\\]|\\.)*)"/.exec(line)
    return m && !/\(\S+\.m?[jt]s:\d+\)\s*$/.test(line) ? [oneLine(m[1] ?? '')] : []
  })
const SUM = /[$€£]\s?\d[\d,]*(?:\.\d+)?/
const sumOf = (text: string) => Number(text.replace(/[^\d.]/g, ''))
// The balance a page shows: "Credits: $6.26", or a "Current balance" with its sum under it
const balanceOf = (names: string[]) => {
  for (const [n, name] of names.entries()) {
    if (!/\bbalance\b|\bcredits?\s*:/i.test(name) || BUYS.test(name.toLowerCase())) continue
    const own = SUM.exec(name)?.[0] ?? names.slice(n + 1, n + 3).find(one => new RegExp(`^${SUM.source}$`).test(one))
    if (own) return own
  }
  return ''
}
const PAID = /\b(?:success(?:ful(?:ly)?)?|succeeded|thank you|payment (?:received|complete|completed|confirmed)|purchase (?:complete|completed|confirmed)|credits? (?:added|purchased)|added to your (?:balance|account))\b/i
const UNPAID = /\b(?:declined|payment failed|failed to (?:process|charge|complete)|insufficient funds|could(?: not|n't) be (?:processed|charged|completed)|unable to (?:process|charge|complete)|not charged|payment error)\b/i
const THEIRS = /\b(?:3d ?secure|authenticate|authentication|verify (?:your|the) (?:payment|card|identity)|confirm (?:the|your) payment|one-time (?:code|password))\b/i
export type BuyEnd = { kind: 'bought' | 'unpaid' | 'theirs'; line: string }
// (`done`: Bought, where a balance bought rises; Sent or Paid, where the one it is paid from falls)
export const buyEnd = (before: string, after: string, amount: string, site: string, done = 'Bought'): BuyEnd | undefined => {
  const was = namesOf(before)
  const now = namesOf(after)
  const fresh = now.filter(one => !was.includes(one))
  const [b0, b1] = [balanceOf(was), balanceOf(now)]
  const bought = { kind: 'bought' as const, line: `${done} ${amount ? `${amount} ` : ''}on ${site}${b1 ? `, balance ${b1}` : ''}` }
  if (b0 && b1 && (done === 'Bought' ? sumOf(b1) - sumOf(b0) : sumOf(b0) - sumOf(b1)) > 0.005) return bought
  const unpaid = fresh.find(one => UNPAID.test(one))
  if (unpaid) return { kind: 'unpaid', line: `${done === 'Bought' ? 'Not charged' : `Not ${done.toLowerCase()}`}: ${site} says “${cut(unpaid, 120)}”` }
  const theirs = fresh.find(one => THEIRS.test(one))
  if (theirs) return { kind: 'theirs', line: `Not ${done === 'Bought' ? 'charged' : done.toLowerCase()} yet: ${site} asks you to confirm it (“${cut(theirs, 80)}”), on View screen` }
  return fresh.some(one => PAID.test(one)) ? bought : undefined
}
// Looks at the page after the press until it says how the payment went, BUY_LOOKS times BUY_EVERY apart
export const BUY_LOOKS = 30
export const BUY_EVERY = 3000
export const followBuy = async (look: () => Promise<string>, wait: (ms: number) => Promise<void>, before: string, amount: string, site: string, done = 'Bought') => {
  for (let n = 0; n < BUY_LOOKS; n++) {
    await wait(BUY_EVERY)
    const now = await look()
    const end = now ? buyEnd(before, now, amount, site, done) : undefined
    if (end) return end
  }
  return undefined
}
const BUY_CHARGING = (ing: string, amount: string, site: string) => `${ing} ${amount || 'the payment'} on ${site}…`
const BUY_UNSAID = (amount: string, site: string) => `${site} hasn't said whether ${amount || 'it'} was charged: look on View screen`
const BUY_TOLD = (end: BuyEnd | undefined, line: string) =>
  `{Name} pressed the payment card's button, the press went through, and Codopus read the page after it: ${line}. ${end?.kind === 'bought' ? "Carry on; don't press it again." : end?.kind === 'theirs' ? 'Ask {name} for that step alone, with `screen: true` and no buttons.' : "Don't press it again: read the page yourself and say in your report what it shows."}`
// The card says Charging… at once and the page is read before the press; then, not waited for, it is followed to its end, said on
// the card and told the task (`tell` takes {Name} and {name})
export type BuyIo = { look: () => Promise<string>; wait: (ms: number) => Promise<void>; show: (said: string, isDone?: boolean) => void; tell: (text: string) => Promise<unknown> }
export const buyStarts = async (io: BuyIo, act: Act) => {
  const [amount, site] = [act.amount ?? '', act.site ?? '']
  const [ing, done] = /^Buy\b/.test(act.yes) ? ['Charging', 'Bought'] : /^Send\b/.test(act.yes) ? ['Sending', 'Sent'] : ['Paying', 'Paid']
  io.show(BUY_CHARGING(ing, amount, site))
  const before = await io.look()
  const ended = followBuy(io.look, io.wait, before, amount, site, done).then(async end => {
    const line = end?.line ?? BUY_UNSAID(amount, site)
    io.show(line, end?.kind === 'bought')
    await io.tell(BUY_TOLD(end, line))
    return line
  })
  return { ended }
}
// ---- A dollar sign the shell would take ----
// `$` and a digit outside single quotes is the shell's own (an empty argument), so "Quick buy $25.00 credits" runs as "Quick buy
// 5.00 credits" (9 Dec: an Allow pressed nothing on fal.ai). Not judged where the command makes arguments of its own (a function,
// set --) or holds a heredoc
export const lostDollar = (command: string) => {
  if (/<<|\bset\s+--|\w+\s*\(\)\s*\{|\bfunction\s+\w/.test(command)) return ''
  let quote = ''
  let start = 0
  for (let i = 0; i < command.length; i++) {
    const c = command[i]
    if (quote === "'") quote = c === "'" ? '' : quote
    else if (c === '\\') i++
    else if (c === "'" && !quote) quote = c
    else if (c === '"') (quote = quote ? '' : c), (start = i)
    else if (c === '$' && /[1-9]/.test(command[i + 1] ?? '')) {
      const at = quote ? start + 1 : command.lastIndexOf(' ', i) + 1
      const end = quote ? command.indexOf('"', i) : command.slice(i).search(/[\s;&|)]|$/) + i
      const word = command.slice(at, end < 0 ? undefined : end)
      return `Not run: the shell reads "$${command[i + 1]}" in "${cut(word, 80)}" as an empty value, so it would run as "${cut(word.replace(/\$[1-9]/g, ''), 80)}". Put those words in single quotes ('${cut(word, 80)}') and run it again.`
    }
  }
  return ''
}
// A question that hands the person a press on my own screen to run: the task makes it itself (gate.tsx asks the one card)
export const askCommandBack = (command: string) =>
  screenCalls(command).length
    ? "Not shown: a press on your own screen is yours to make: run that command yourself. If it pays, sends or deletes, Codopus puts one card up for {name} that says exactly what it does, and their one press there does it, even when Claude Code stopped your command. Never ask them to run it or to say whether it went through: the card tells you."
    : lostDollar(command)
// Where the picture of a task's screen for a card goes, kept with its question in the memory folder, and the screen's words that
// take it with the press outlined (`box`, as the screen read it)
export const screenShot = (memory: string, id: string, box?: number[]) => {
  const path = `${memory}/questions/screen-${id.replace(/[^A-Za-z0-9_-]/g, '-').slice(-80)}.png`
  return { path, args: ['shot', path, ...(Array.isArray(box) && box.length === 4 && box.every(one => Number.isFinite(one)) ? ['--box', ...box.map(one => String(Math.round(one)))] : [])] }
}

// ---- A command or a script that moves money, sends an email, deletes or deploys ----
const MONEY_HOSTS: [RegExp, string][] = [
  [/(?:^|\.)stripe\.com$/, 'Stripe'],
  [/(?:^|\.)slash\.com$/, 'Slash'],
  [/(?:^|\.)mercury\.com$/, 'Mercury'],
  [/(?:^|\.)(?:wise|transferwise)\.com$/, 'Wise'],
  [/(?:^|\.)paypal\.com$/, 'PayPal'],
  [/(?:^|\.)brexapis\.com$|(?:^|\.)brex\.com$/, 'Brex'],
  [/(?:^|\.)ramp\.com$/, 'Ramp'],
  [/(?:^|\.)coinbase\.com$/, 'Coinbase'],
  [/(?:^|\.)plaid\.com$/, 'Plaid'],
  [/(?:^|\.)squareup\.com$/, 'Square'],
  [/(?:^|\.)revolut\.com$/, 'Revolut'],
]
const MONEY_PATH = /\/(?:transfers?|payouts?|payments?|charges?|refunds?|send-?money|withdraw(?:als)?|wires?|ach|topups?|payment_intents\/[^/?]+\/(?:confirm|capture)|invoices\/[^/?]+\/pay)(?:[/?]|$)/i
const MAIL_URL = /api\.sendgrid\.com\/v3\/mail\/send|api\.resend\.com\/emails|api\.postmarkapp\.com\/email|api\.mailgun\.net\/\S*\/messages|gmail\.googleapis\.com\/\S*\/messages\/send|graph\.microsoft\.com\/\S*\/sendMail|api\.brevo\.com\/v3\/smtp\/email|api\.mailjet\.com\/v3(?:\.1)?\/send/i
// A request that writes: a method other than GET, or data sent with it
const WRITES = /(?:-X|--request)\s*['"]?(?:POST|PUT|PATCH|DELETE)\b|\s(?:-d|--data(?:-raw|-binary|-urlencode)?|--json|-F|--form)[\s=]|\bmethod\s*[:=]\s*['"](?:POST|PUT|PATCH|DELETE)|\b(?:requests|httpx|session|client|axios)\.(?:post|put|patch|delete)\s*\(|\bhttp\s+(?:POST|PUT|PATCH|DELETE)\s/i
const DELETES = /(?:-X|--request)\s*['"]?DELETE\b|\bmethod\s*[:=]\s*['"]DELETE|\b(?:requests|httpx|session|client|axios)\.delete\s*\(|\bhttp\s+DELETE\s/i
const URLS = /https?:\/\/[^\s'"`<>)\\]+/g
const hostOf = (url: string) => /^https?:\/\/([^/?#:]+)/.exec(url)?.[1]?.toLowerCase() ?? ''
const pathOf = (url: string) => /^https?:\/\/[^/?#]+(\/[^?#]*)?/.exec(url)?.[1] ?? '/'
// A figure a request sends: Stripe's in cents, every other as written
const amountIn = (text: string, isCents: boolean) => {
  const n = /["']?amount["']?\s*[=:]\s*["']?(\d+(?:\.\d+)?)/i.exec(text)?.[1]
  if (!n) return ''
  const currency = (/["']?currency["']?\s*[=:]\s*["']?([a-z]{3})/i.exec(text)?.[1] ?? 'usd').toUpperCase()
  const value = isCents ? Number(n) / 100 : Number(n)
  const shown = value.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(value) && !isCents ? 0 : 2, maximumFractionDigits: 2 })
  return currency === 'USD' ? `$${shown}` : currency === 'EUR' ? `€${shown}` : currency === 'GBP' ? `£${shown}` : `${shown} ${currency}`
}
// Where money comes from and goes to, read from the request itself (9 Dec, the person, of "Send $100.00 through Stripe?" with only
// the amount and "It asks Stripe to move money: /v1/payouts.": "It doesn't tell me to whom, it doesn't tell me why"): Stripe's money
// calls by their endpoint, any other service by the fields it sends
const fieldIn = (text: string, key: string) => new RegExp(`["']?\\b${key}["']?\\s*[=:]\\s*["']?([\\w.@-]{3,80})`, 'i').exec(text)?.[1] ?? ''
const noteIn = (text: string) => oneLine(/["']?\bdescription["']?\s*[=:]\s*["']?([^"'&\n]{1,120}?)(?=["'&\n]| --?[a-zA-Z]|$)/i.exec(text)?.[1] ?? '')
// (whole, as the card's copy button beside an id copies what is shown)
const idShort = (id: string) => cut(id, 80)
const STRIPE_HELD: [RegExp, string][] = [
  [/^fa_/, 'the Stripe financial account'],
  [/^ba_/, 'the bank account'],
  [/^card_/, 'the debit card'],
  [/^acct_/, 'the connected account'],
  [/^cus_/, 'the customer'],
  [/^(?:ch|py)_/, 'the payment'],
  [/^pi_/, 'the payment'],
  [/^(?:src|pm)_/, 'the card or account'],
]
const stripeHeld = (id: string) => `${STRIPE_HELD.find(([test]) => test.test(id))?.[1] ?? 'the account'} ${idShort(id)}`
// (the key a command is run with, by the secret runner, names whose account it is: `secret CLIPIFY_STRIPE_KEY here '...'`)
const keyIn = (text: string, service: string) => {
  const names = /\bsecret\s+([A-Z][A-Z0-9_]*(?:,[A-Z][A-Z0-9_]*)*)\s/.exec(text)?.[1]?.split(',') ?? []
  return names.find(one => one.includes(service.toUpperCase())) ?? names[0] ?? ''
}
type Money = { says: string; from: string; to: string; toShort: string }
// Which way the money goes, by the request's address: paid out or sent on, taken in from a payer, given back, or added from a bank
type Way = 'out' | 'in' | 'back' | 'top'
const wayOf = (service: string, path: string): Way => {
  if (/\/refunds\/?$/.test(path)) return 'back'
  const endpoint = service === 'Stripe' ? (/^\/?v1\/(\w+)/.exec(path)?.[1] ?? '') : ''
  return ['charges', 'payment_intents', 'invoices'].includes(endpoint) ? 'in' : endpoint === 'topups' ? 'top' : 'out'
}
// Stripe's requests that move money, each by its exact address: one that lists, reads or only updates a payment (its note, its
// metadata) moves none, though its address names charges or payouts (10 Dec: a GET list of today's charges, its search terms sent
// with curl's -G, asked "Make a payment through Stripe?" and said "the money has left the account")
const STRIPE_MONEY = [
  /^v1\/(?:payouts|transfers|refunds|charges|topups)$/,
  /^v1\/transfers\/[^/]+\/reversals$/,
  /^v1\/(?:charges|payment_intents)\/[^/]+\/(?:capture|confirm|refunds?)$/,
  /^v1\/application_fees\/[^/]+\/refunds$/,
  /^v1\/invoices\/[^/]+\/pay$/,
  /^v1\/treasury\/(?:outbound_payments|outbound_transfers)$/,
]
// (a payment intent made with confirm=true takes the payment as it is made)
const isStripeMoney = (path: string, text: string) => {
  const at = path.replace(/^\/+|\/+$/g, '')
  return STRIPE_MONEY.some(test => test.test(at)) || (at === 'v1/payment_intents' && /\bconfirm["']?\s*[=:]\s*["']?true\b/i.test(text))
}
// Whether a request that writes to an address moves money: Stripe's by its exact endpoints, any other money service's or address by
// the words of its path
const movesMoney = (service: string, url: string, text: string) =>
  service === 'Stripe' ? isStripeMoney(pathOf(url), text) : MONEY_PATH.test(pathOf(url)) || (MONEY_HOSTS.some(([test]) => test.test(hostOf(url))) && MONEY_PATH.test(url))
const moneyOf = (text: string, service: string, path: string): Money => {
  const key = keyIn(text, service)
  const of = /\bStripe-Account:\s*(acct_\w+)/i.exec(text)?.[1]
  const whose = of ? ` of the connected account ${idShort(of)}` : key ? ` of the account your key ${key} opens` : ''
  if (service === 'Stripe') {
    const balance = `the Stripe balance${whose}`
    const endpoint = wayOf(service, path) === 'back' ? 'refunds' : (/^\/?v1\/(\w+)/.exec(path)?.[1] ?? '')
    if (endpoint === 'payouts') {
      const to = fieldIn(text, 'payout_method') || fieldIn(text, 'destination')
      return { says: 'It pays money out of a Stripe balance.', from: balance, to: to ? stripeHeld(to) : 'the bank account set as the default for payouts in that Stripe account', toShort: to ? idShort(to) : '' }
    }
    if (endpoint === 'transfers') {
      const to = fieldIn(text, 'destination')
      return { says: 'It moves money from a Stripe balance to another Stripe account.', from: balance, to: to ? stripeHeld(to) : '', toShort: to ? idShort(to) : '' }
    }
    if (endpoint === 'refunds') {
      const paid = fieldIn(text, 'payment_intent') || fieldIn(text, 'charge') || (/\/(?:charges|payment_intents)\/([^/]+)\/refunds/.exec(path)?.[1] ?? '')
      return { says: 'It gives money back for a payment, through Stripe.', from: balance, to: paid ? `whoever paid ${stripeHeld(paid)}` : '', toShort: '' }
    }
    if (endpoint === 'charges' || endpoint === 'payment_intents' || endpoint === 'invoices') {
      const payer = fieldIn(text, 'customer') || fieldIn(text, 'source') || fieldIn(text, 'payment_method')
      return { says: 'It takes a payment through Stripe.', from: payer ? stripeHeld(payer) : '', to: balance, toShort: '' }
    }
    if (endpoint === 'topups') return { says: 'It adds money to a Stripe balance from a bank account.', from: 'the bank account linked to that Stripe account', to: balance, toShort: '' }
  }
  const to = fieldIn(text, '(?:destination|recipient(?:_id)?|counterparty(?:_id)?|beneficiary|payee|to)')
  const from = fieldIn(text, '(?:source(?:_account)?(?:_id)?|from(?:_account)?(?:_id)?|account_id|funding_account)')
  return { says: `It asks ${service} to move money (${cut(path, 100)}).`, from: from ? `${from}${key ? `, with your key ${key}` : ''}` : key ? `the ${service} account your key ${key} opens` : '', to, toShort: to ? idShort(to) : '' }
}
// The card of a request that moves money: what it does, the way the money goes, how much, from where and to whom, as the request
// says them. `isSure`: the request itself is read; a script whose request to that address can't be told from its other requests
// asks to run the script, saying plainly that it can't tell, and never that money leaves (10 Dec, the person, of a payment card for
// a read-only list: "this looks like a false positive and is confusing", then "the permission should just say what the permission is")
const WAY_SAID: Record<Way, { verb: string; yes: string; ask: string; undo: string }> = {
  out: { verb: 'Send', yes: 'Send it', ask: 'Send money through {service}?', undo: "It can't be undone: once it goes, the money has left the account." },
  in: { verb: 'Charge', yes: 'Charge it', ask: 'Charge a payment through {service}?', undo: "It can't be undone: the payer is charged at once, and only a refund gives the money back." },
  back: { verb: 'Refund', yes: 'Refund it', ask: 'Refund a payment through {service}?', undo: "It can't be undone: money refunded can't be taken back." },
  top: { verb: 'Add', yes: 'Add it', ask: 'Add money to the {service} balance from the bank?', undo: "It can't be undone: once it goes, the money has left the bank account." },
}
const moneyAct = (text: string, service: string, path: string, amount: string, isSure = true): CardAct => {
  const money = moneyOf(text, service, path)
  const note = noteIn(text)
  const way = wayOf(service, path)
  const said = WAY_SAID[way]
  const facts = [`- Amount: ${amount || 'not in the command'}`, `- From: ${money.from || 'not in the command'}`, `- To: ${money.to || 'not in the command'}`, note ? `- Its note: “${cut(note, 120)}”` : ''].filter(Boolean).join('\n')
  if (!isSure)
    return {
      kind: 'money',
      ask: `Run a script that can move money through ${service}?`,
      yes: 'Run it',
      lines: [`It runs a script that writes to ${service} and names ${cut(path, 100)}, an address that moves money. Whether the script sends money there can't be told from it.`, facts, "It can't be undone if it moves money."],
    }
  return {
    kind: 'money',
    // (a Stripe id is no name to put in the question: its To line says what it is)
    ask: amount ? `${said.verb} ${amount} ${way === 'top' ? `to the ${service} balance` : `through ${service}`}${way === 'out' && money.toShort && !/^[a-z]{2,5}_\w{6,}/.test(money.toShort) ? ` to ${money.toShort}` : ''}?` : said.ask.replace('{service}', service),
    yes: amount ? `${said.verb} ${amount}` : said.yes,
    lines: [money.says, facts, said.undo],
  }
}
// What a request moves, sends or asks, read from its own method and address: a GET or HEAD reads, whatever its address names
const emailAct = (piece: string, host: string): CardAct => {
  const to = emailTo(piece)
  const subject = subjectIn(piece)
  return { kind: 'email', ask: `Send an email${to ? ` to ${to}` : ''}?`, yes: 'Send it', lines: [`It sends an email through ${host}.`, [to ? `- To: ${to}` : '', subject ? `- Subject: ${subject}` : ''].filter(Boolean).join('\n'), "It can't be undone: a sent email can't be taken back."].filter(Boolean) }
}
const LOCAL_HOST = /^(?:localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)$|\.local$|\.test$/
const requestAct = (r: Request, piece: string): CardAct | undefined => {
  if (['GET', 'HEAD', 'DELETE', 'OPTIONS'].includes(r.method) || LOCAL_HOST.test(r.host)) return undefined
  const url = `https://${r.host}/${r.path}`
  if (MAIL_URL.test(url)) return emailAct(piece, r.host)
  // (what it sends first, so its own amount, payee and note are read before any other request's in the same command)
  const text = `${r.fields.map(([k, v]) => `${k}=${v}`).join('&')}\n${piece}`
  if (!movesMoney(r.service, url, text)) return undefined
  return moneyAct(text, r.service, `/${r.path}`, amountIn(r.fields.map(([k, v]) => `${k}=${v}`).join('&'), r.service === 'Stripe'))
}
// (a script's own request that writes, with that very address in it: `requests.post("https://…/payouts", …)`, fetch with POST)
const writesTo = (piece: string, url: string) => {
  const at = url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b(?:requests|httpx|session|client|axios)\\.(?:post|put|patch)\\s*\\(\\s*f?["'\`]${at}|\\bfetch\\s*\\(\\s*["'\`]${at}["'\`][^)]{0,400}?method\\s*:\\s*["'](?:POST|PUT|PATCH)|\\bhttp\\s+(?:POST|PUT|PATCH)\\s+["']?${at}`, 'i').test(piece)
}
const emailTo = (text: string) => /["']?to["']?\s*[=:]\s*\[?\s*(?:\{\s*["']?email["']?\s*:\s*)?["']?([^\s"',;<>\]]+@[^\s"',;<>\]]+)/i.exec(text)?.[1] ?? /[\w.+-]+@[\w-]+\.[\w.-]+/.exec(text.replace(/-f\s+\S+|from\s*[=:]\s*\S+/gi, ''))?.[0] ?? ''
const subjectIn = (text: string) => /["']?subject["']?\s*[=:]\s*["']([^"']{1,120})["']/i.exec(text)?.[1] ?? /\s-s\s+["']([^"']{1,120})["']/.exec(text)?.[1] ?? ''
// Words that say it is not the live one: a trial, staging or a preview is no deploy to production
const NOT_LIVE = /\b(?:staging|preview|sandbox)\b|--dry-?run\b|\bdry_run\b|--(?:env|environment|target|stage)[=\s]+["']?(?:dev|development|test)\b/i
// Vercel puts something live only by a deploy to production (`vercel --prod`, `vercel deploy --prod`, `vercel ./site --prod`), a
// promote, a rollback or a redeploy to production: its other commands list, read, sign in or set up, `--prod` or not. (8 Dec: each
// `vercel ls <project> --prod`, which lists the live deploys, asked "Put it live on Vercel?" five times in one task)
const VERCEL_OTHER = new Set(['ls', 'list', 'inspect', 'logs', 'env', 'whoami', 'teams', 'team', 'switch', 'project', 'projects', 'domains', 'domain', 'dns', 'certs', 'cert', 'login', 'logout', 'link', 'pull', 'help', 'git', 'integration', 'integrations', 'telemetry', 'bisect', 'build', 'dev', 'init', 'open', 'curl', 'httpstat', 'target', 'targets', 'blob', 'cache', 'microfrontends', 'mcp', 'api', 'alias', 'aliases', 'rm', 'remove', 'secrets', 'webhooks', 'redirects', 'flags', 'upgrade', 'install', 'guidance'])
// Its flags that take a value, so the value is not taken for a command or a folder
const VERCEL_VALUED = new Set(['--scope', '-S', '--token', '-t', '--cwd', '--team', '-T', '-A', '--local-config', '-Q', '--global-config', '-e', '--env', '-b', '--build-env', '-m', '--meta', '--regions', '--archive', '--target', '--name', '-n'])
const vercelGoesLive = (text: string) => {
  for (const m of text.matchAll(/(?<![.\w-])vercel(?![.\w-])([^\n;&|]*)/g)) {
    const words = (m[1] ?? '').split(/[\s"'`,[\]()]+/).filter(Boolean)
    const plain: string[] = []
    let isProd = false
    for (let i = 0; i < words.length; i++) {
      const word = words[i] ?? ''
      if (word === '--prod' || word === '--target=production' || (word === '--target' && words[i + 1] === 'production')) isProd = true
      if (!word.startsWith('-')) plain.push(word)
      else if (VERCEL_VALUED.has(word)) i++
    }
    const sub = plain[0] ?? ''
    if (sub === 'promote' || sub === 'rollback' || (isProd && !VERCEL_OTHER.has(sub))) return true
  }
  return false
}
// Programs that only read or print: a part of a command run by one of them moves, sends, deletes and deploys nothing, whatever words
// it holds (`grep "vercel --prod" deploy.log`), unless the command hands what is printed to a shell
const ONLY_READ = ['cat', 'head', 'tail', 'grep', 'egrep', 'fgrep', 'rg', 'ls', 'wc', 'less', 'more', 'echo', 'printf', 'sed', 'jq', 'sort', 'uniq', 'cut', 'tr', 'diff', 'file', 'stat', 'tree', 'du', 'which', 'test', '[', 'column', 'nl']
const RUN_GIVEN = ['bash', 'sh', 'zsh', 'dash', 'ksh', 'fish', 'eval', 'source', '.']
// (and osascript with no script of its own, which runs what it is handed: `echo '...' | osascript`)
const runsInput = (words: string[]) => {
  const i = commandAt(words)
  return progName(words[i] ?? '') === 'osascript' && !words.slice(i + 1).some((one, n, all) => one === '-e' || (!one.startsWith('-') && all[n - 1] !== '-l'))
}
// AppleScript or JavaScript for Automation that tells a mail or messages app to send, or Finder to empty the Trash, by the app's
// name or its id (`tell application "Mail"`, `tell app id "com.apple.MobileSMS"`, `Application("Mail")`)
const TELL = (names: string) => new RegExp(`\\btell\\s+(?:application|app)\\s+(?:id\\s+)?["']?(?:${names})(?![\\w.])|\\bApplication\\(\\s*["'](?:${names})["']\\s*\\)`, 'i')
const SCRIPT_SENDS: [RegExp, string, 'email' | 'message'][] = [
  [TELL('mail|com\\.apple\\.mail'), 'Mail', 'email'],
  [TELL('microsoft outlook|outlook|com\\.microsoft\\.outlook'), 'Microsoft Outlook', 'email'],
  [TELL('messages|ichat|com\\.apple\\.(?:mobilesms|messages|ichat)'), 'Messages', 'message'],
]
const FINDER = TELL('finder|com\\.apple\\.finder')
const scriptActs = (text: string): Act[] => {
  const acts: Act[] = []
  for (const [tells, app, kind] of SCRIPT_SENDS) {
    const m = tells.exec(text)
    if (!m || !/\bsend\b/i.test(text.slice(m.index))) continue
    const to = /\baddress\s*:\s*["']?([^\s"',}]{3,80})/i.exec(text)?.[1] ?? /\b(?:buddy|participant)\s+(?:id\s+)?["']([^"']{3,80})["']/i.exec(text)?.[1] ?? ''
    const subject = /\bsubject\s*:\s*["']([^"']{1,120})["']/i.exec(text)?.[1] ?? ''
    const said = /\bsend\s+["']([^"']{1,300})["']/i.exec(text)?.[1] ?? ''
    acts.push(
      kind === 'email'
        ? { kind: 'email', ask: `Send an email${to ? ` to ${to}` : ''}?`, yes: 'Send it', lines: [`It tells ${app} on this Mac to send an email.`, [to ? `- To: ${to}` : '', subject ? `- Subject: ${subject}` : ''].filter(Boolean).join('\n'), "It can't be undone: a sent email can't be taken back."].filter(Boolean) }
        : { kind: 'press', ask: `Send a message${to ? ` to ${to}` : ''} in ${app}?`, yes: 'Send it', lines: [`It tells ${app} on this Mac to send a message.`, [to ? `- To: ${to}` : '', said ? `- Message: ${cut(oneLine(said), 300)}` : ''].filter(Boolean).join('\n'), "It can't be undone: a sent message can't be taken back."].filter(Boolean) },
    )
  }
  const finder = FINDER.exec(text)
  if (finder && /\bempty\s+(?:the\s+)?trash\b|\.empty\(\s*\)/i.test(text.slice(finder.index))) acts.push({ kind: 'delete', ask: 'Empty the Trash?', yes: 'Empty it', lines: ['It tells Finder to empty the Trash, which deletes every file in it.', "It can't be undone: what is in the Trash is gone."] })
  return acts
}
// Deploys to production and publishing, by the tool's own words
const DEPLOYS: [RegExp | ((text: string) => boolean), string][] = [
  [text => vercelGoesLive(text), 'Vercel'],
  [/\bnetlify\s+deploy\b[^\n;&|]*--prod\b/, 'Netlify'],
  [/\bfirebase\s+deploy\b/, 'Firebase'],
  [/\bfly(?:ctl)?\s+deploy\b/, 'Fly'],
  [/\bwrangler\s+(?:deploy|publish)\b/, 'Cloudflare'],
  [/\brailway\s+up\b/, 'Railway'],
  [/\bsupabase\s+(?:db\s+push|functions\s+deploy)\b/, 'Supabase'],
  [/\bgit\s+push\s+(?:\S+\s+)*(?:heroku|production|prod)\b/, 'Git'],
  [/\b(?:npm|pnpm|yarn(?:\s+npm)?)\s+publish\b/, 'npm'],
  [/\bcargo\s+publish\b/, 'crates.io'],
  [/\btwine\s+upload\b/, 'PyPI'],
  [/\bgem\s+push\b/, 'RubyGems'],
  [/\beas\s+submit\b/, 'the App Store'],
  [/\bterraform\s+apply\b/, 'Terraform'],
  [/\bgh\s+release\s+create\b/, 'GitHub'],
]
// ---- What a command removes or changes in a service, in plain words ----
// (9 Dec, the person, on a card that asked "Delete with “gh api -X DELETE user/social_accounts -f account_urls[]=htt…”?" and said
// "It can't be undone", for a command that only swapped the claudopus.ai link on their GitHub profile for codopus.ai: "I'm not
// understanding what it is deleting, where it is deleting, and why it is deleting.") Each request is read from the command's own
// words: what it does, where, and whether it can be put back. `known`: read from the command; where it is not, only the task's own
// words can say what it does (plainCard). `links`: links a profile lists, taken off or put on, so both in one command read as a swap
type Undo = 'yes' | 'partly' | 'no' | 'unknown'
export type Change = { isDelete: boolean; does: string; says: string; where: string; undo: Undo; undoWhy: string; known: boolean; links?: { off: string[]; on: string[]; list: string } }
type Request = { service: string; host: string; method: string; path: string; fields: [string, string][] }
// The service a request goes to, by its address
const SERVICE_HOSTS: [RegExp, string][] = [
  [/(?:^|\.)github\.com$/, 'GitHub'],
  [/(?:^|\.)vercel\.com$/, 'Vercel'],
  [/(?:^|\.)cloudflare\.com$/, 'Cloudflare'],
  [/(?:^|\.)supabase\.(?:co|com)$/, 'Supabase'],
  [/(?:^|\.)netlify\.com$/, 'Netlify'],
  [/(?:^|\.)heroku\.com$/, 'Heroku'],
  [/(?:^|\.)digitalocean\.com$/, 'DigitalOcean'],
  [/(?:^|\.)notion\.com$/, 'Notion'],
  [/(?:^|\.)slack\.com$/, 'Slack'],
  [/(?:^|\.)linkedin\.com$/, 'LinkedIn'],
  [/(?:^|\.)(?:x|twitter)\.com$/, 'X'],
  [/(?:^|\.)linear\.app$/, 'Linear'],
  [/(?:^|\.)sentry\.io$/, 'Sentry'],
  [/(?:^|\.)googleapis\.com$/, 'Google'],
  ...MONEY_HOSTS,
]
const serviceOf = (host: string) => SERVICE_HOSTS.find(([test]) => test.test(host))?.[1] ?? host
// A field a request sends, "key=value" (gh's -f, a form's data), each key with its value
const fieldsOf = (data: string[]): [string, string][] =>
  data.flatMap(one => {
    try {
      const json = JSON.parse(one) as unknown
      if (json && typeof json === 'object' && !Array.isArray(json)) return Object.entries(json as Record<string, unknown>).flatMap(([k, v]) => (Array.isArray(v) ? v.map(x => [k, String(x)] as [string, string]) : [[k, typeof v === 'object' ? JSON.stringify(v) : String(v)] as [string, string]]))
    } catch {}
    return one.split('&').map(pair => [pair.split('=')[0] ?? '', pair.split('=').slice(1).join('=')] as [string, string])
  })
// The value a flag takes, as the next word or after "=" (`--method=DELETE`); undefined when the word is no such flag
const flagValue = (words: string[], n: number, flags: Set<string>): { value: string; skip: number } | undefined => {
  const word = words[n] ?? ''
  const eq = /^(--[A-Za-z-]+)=([\s\S]*)$/.exec(word)
  if (eq && flags.has(eq[1] ?? '')) return { value: eq[2] ?? '', skip: 0 }
  if (flags.has(word)) return { value: words[n + 1] ?? '', skip: 1 }
  const short = /^(-[A-Za-z])(.+)$/.exec(word)
  if (short && flags.has(short[1] ?? '')) return { value: short[2] ?? '', skip: 0 }
  return undefined
}
const GH_METHOD = new Set(['-X', '--method'])
const GH_FIELD = new Set(['-f', '-F', '--field', '--raw-field'])
const GH_VALUED = new Set(['-H', '--header', '-q', '--jq', '-t', '--template', '--hostname', '--input', '-p', '--preview', '--cache'])
// `gh api ENDPOINT`: its method (POST where it sends fields), its endpoint and its fields
const ghApiOf = (words: string[], at: number): Request | undefined => {
  let [method, path] = ['', '']
  const fields: [string, string][] = []
  let isInput = false
  for (let n = at; n < words.length; n++) {
    const m = flagValue(words, n, GH_METHOD)
    const f = m ? undefined : flagValue(words, n, GH_FIELD)
    const v = m || f ? undefined : flagValue(words, n, GH_VALUED)
    if (m) method = m.value.toUpperCase()
    else if (f) fields.push(...fieldsOf([f.value]))
    else if (v) isInput ||= /^--input/.test(words[n] ?? '')
    else if (!(words[n] ?? '').startsWith('-') && !path) path = words[n] ?? ''
    n += (m ?? f ?? v)?.skip ?? 0
  }
  if (!path) return undefined
  return { service: 'GitHub', host: 'api.github.com', method: method || (fields.length || isInput ? 'POST' : 'GET'), path: path.replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '').replace(/[?#].*$/, ''), fields }
}
const CURL_METHOD = new Set(['-X', '--request'])
const CURL_DATA = new Set(['-d', '--data', '--data-raw', '--data-binary', '--data-urlencode', '--json', '-F', '--form', '--form-string', '-T', '--upload-file'])
const CURL_VALUED = new Set(['-H', '--header', '-u', '--user', '-o', '--output', '-w', '--write-out', '-m', '--max-time', '-A', '--user-agent', '-e', '--referer', '-b', '--cookie', '-c', '--cookie-jar', '--connect-timeout', '--retry', '-K', '--config', '--url-query', '-x', '--proxy', '--cacert', '--cert', '--key', '-r', '--range', '--resolve', '--url'])
// (-G or --get sends the data in the address of a GET, as a search's terms; -I or --head asks for the headers alone; either may
// stand among other one-letter flags, `-sG`)
const CURL_GET = /^(?:--get|-[a-zA-Z]*G[a-zA-Z]*)$/
const CURL_HEAD = /^(?:--head|-[a-zA-Z]*I[a-zA-Z]*)$/
// `curl URL`: its method (POST where it sends data, GET where -G sends it in the address), the address it goes to (never one inside
// the data it sends) and its fields
const curlOf = (words: string[], at: number): Request | undefined => {
  let [method, url, way] = ['', '', '']
  const data: string[] = []
  for (let n = at; n < words.length; n++) {
    const m = flagValue(words, n, CURL_METHOD)
    const d = m ? undefined : flagValue(words, n, CURL_DATA)
    const v = m || d ? undefined : flagValue(words, n, CURL_VALUED)
    if (m) method = m.value.toUpperCase()
    else if (d) data.push(d.value)
    else if (v && /^--url\b/.test(words[n] ?? '')) url ||= v.value
    else if (!v && CURL_GET.test(words[n] ?? '')) way = 'GET'
    else if (!v && CURL_HEAD.test(words[n] ?? '')) way = 'HEAD'
    else if (!v && /^https?:\/\//i.test(words[n] ?? '') && !url) url = words[n] ?? ''
    n += (m ?? d ?? v)?.skip ?? 0
  }
  // (a part the shell fills in as it runs, `$(...)` or `$ID`, is no part of the address that can be read)
  url = url.replace(/[$'"`\\].*$/, '')
  if (!url) return undefined
  const host = hostOf(url)
  return { service: serviceOf(host), host, method: method || way || (data.length ? 'POST' : 'GET'), path: pathOf(url).replace(/^\/+/, ''), fields: fieldsOf(data) }
}
// The requests one part of a command makes with curl or `gh api`, and those of a command it hands on to run (`secret KEY here
// 'curl …'`, `bash -c '…'`, `echo '…' | sh`), each part of that read the same way
const HANDS_ON = [...RUN_GIVEN, 'echo', 'printf', 'secret', 'admin', 'turn']
const requestsIn = (words: string[], depth = 0): Request[] => {
  const i = commandAt(words)
  const head = progName(words[i] ?? '')
  if (head === 'curl') return [curlOf(words, i + 1)].flatMap(one => (one ? [one] : []))
  if (head === 'gh' && words[i + 1] === 'api') return [ghApiOf(words, i + 2)].flatMap(one => (one ? [one] : []))
  if (depth > 3 || !HANDS_ON.includes(head)) return []
  return words.slice(i + 1).filter(one => /\s/.test(one)).flatMap(one => shellWords(one).flatMap(inner => requestsIn(inner, depth + 1)))
}
// A link as it is spoken of: its site alone where it is a site's front page
const linkShort = (url: string) => (/^https?:\/\/[^/]+\/?$/i.test(url) ? hostOf(url).replace(/^www\./, '') : url.replace(/^https?:\/\//i, ''))
const andList = (items: string[]) => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)
const lower = (text: string) => (/^[A-Z][a-z]/.test(text) ? `${text.charAt(0).toLowerCase()}${text.slice(1)}` : text)
// What a request to GitHub's API does, by its endpoint: the common ones by name, any other by its address alone (not known)
const githubChange = (r: Request): Change | undefined => {
  const isDelete = r.method === 'DELETE'
  if (r.method === 'GET' || r.method === 'HEAD') return undefined
  const s = r.path.split('/').map(one => decodeURIComponent(one))
  const repo = s[0] === 'repos' && s[1] && s[2] ? `${s[1]}/${s[2]}` : ''
  const inRepo = repo ? `the GitHub repository ${repo}` : ''
  const values = (key: RegExp) => r.fields.filter(([k]) => key.test(k)).map(([, v]) => v).filter(Boolean)
  const make = (does: string, says: string, where: string, undo: Undo, undoWhy: string): Change => ({ isDelete, does, says, where, undo, undoWhy, known: true })
  const profile = 'your GitHub profile'
  if (r.path === 'user/social_accounts') {
    const links = values(/^account_urls/)
    const named = andList(links.map(linkShort))
    const off = isDelete ? links : []
    const on = isDelete ? [] : links
    return {
      ...make(isDelete ? `Remove the link${links.length > 1 ? 's' : ''} ${named} from ${profile}` : `Add the link${links.length > 1 ? 's' : ''} ${named} to ${profile}`, isDelete ? `It takes ${andList(links)} off the list of links on ${profile}. Nothing on ${andList(links.map(one => hostOf(one).replace(/^www\./, '')))} itself is touched.` : `It adds ${andList(links)} to the list of links on ${profile}.`, profile, 'yes', isDelete ? 'the link can be put back on your profile at any time.' : 'the link can be taken off your profile at any time.'),
      links: { off, on, list: profile },
    }
  }
  if (r.path === 'user' && r.method === 'PATCH') {
    const set = r.fields.map(([k, v]) => `its ${k.replace(/_/g, ' ')} to “${cut(v, 60)}”`)
    return make(`Change ${profile}`, `It sets ${andList(set) || 'details on it'}.`, profile, 'yes', 'each detail can be set back on your profile at any time.')
  }
  if (r.path === 'user/emails') return make(`${isDelete ? 'Remove' : 'Add'} the email ${andList(values(/^emails?/))} ${isDelete ? 'from' : 'to'} your GitHub account`, `It ${isDelete ? 'takes' : 'puts'} ${andList(values(/^emails?/)) || 'an email address'} ${isDelete ? 'off' : 'on'} your GitHub account.`, 'your GitHub account', 'yes', 'an email can be added again and confirmed by the mail GitHub sends.')
  if (/^user\/(?:keys|ssh_signing_keys|gpg_keys)\/\w+$/.test(r.path)) return make('Remove a key from your GitHub account', `It takes a ${s[1] === 'gpg_keys' ? 'GPG' : 'SSH'} key off your GitHub account, so that key no longer signs in or signs work there.`, 'your GitHub account', 'partly', 'the key can be added again from the copy on your computer, if you still have it.')
  if (s[0] === 'user' && (s[1] === 'following' || s[1] === 'starred') && s[2]) return make(s[1] === 'following' ? `${isDelete ? 'Unfollow' : 'Follow'} ${s[2]} on GitHub` : `${isDelete ? 'Unstar' : 'Star'} ${s.slice(2).join('/')} on GitHub`, s[1] === 'following' ? `Your GitHub account ${isDelete ? 'stops following' : 'follows'} ${s[2]}.` : `Your GitHub account ${isDelete ? 'takes its star off' : 'stars'} ${s.slice(2).join('/')}.`, 'your GitHub account', 'yes', 'it can be done again at any time.')
  if (s[0] === 'gists' && s[1] && s.length === 2 && isDelete) return make('Delete a gist on GitHub', `It deletes the gist ${s[1]} and every file in it.`, 'your GitHub account', 'no', 'GitHub keeps no copy of a deleted gist.')
  if (s[0] === 'orgs' && s[1] && (s[2] === 'members' || s[2] === 'memberships') && s[3] && isDelete) return make(`Remove ${s[3]} from ${s[1]} on GitHub`, `It takes ${s[3]} out of the GitHub organisation ${s[1]}.`, `the GitHub organisation ${s[1]}`, 'partly', 'they can be invited again, though forks of private repositories they had are deleted.')
  if (s[0] === 'orgs' && s[1] && s[2] === 'actions' && s[3] === 'secrets' && s[4] && isDelete) return make(`Delete the secret ${s[4]} of ${s[1]} on GitHub`, `It deletes the secret ${s[4]} that ${s[1]}'s workflows use.`, `the GitHub organisation ${s[1]}`, 'partly', 'only by saving it again, which needs its value from somewhere else.')
  if (!repo) return undefined
  const rest = s.slice(3)
  const at = (...parts: string[]) => parts.every((one, n) => one === '*' ? Boolean(rest[n]) : rest[n] === one) && rest.length === parts.length
  if (!rest.length && isDelete) return make(`Delete the GitHub repository ${repo}`, `It deletes ${repo} on GitHub with its code, issues, pull requests, releases and wiki.`, inRepo, 'partly', `GitHub lets you restore a deleted repository from your settings for 90 days, but not every one (a fork or one in a network of forks often can't be).`)
  if (!rest.length && r.method === 'PATCH') return make(`Change the settings of ${repo} on GitHub`, `It sets ${andList(r.fields.map(([k, v]) => `its ${k.replace(/_/g, ' ')} to “${cut(v, 60)}”`)) || 'its settings'}.`, inRepo, 'yes', 'each setting can be set back.')
  if ((rest[0] === 'git' && rest[1] === 'refs' && (rest[2] === 'heads' || rest[2] === 'tags') && rest[3]) || (rest[0] === 'branches' && rest[1])) {
    const isTag = rest[2] === 'tags'
    const name = rest[0] === 'branches' ? rest.slice(1).join('/') : rest.slice(3).join('/')
    return make(`${isDelete ? 'Delete' : 'Change'} the ${isTag ? 'tag' : 'branch'} ${name} of ${repo} on GitHub`, `It ${isDelete ? 'deletes' : 'moves'} the ${isTag ? 'tag' : 'branch'} ${name} of ${repo}${isDelete ? ', not the work already merged from it' : ''}.`, inRepo, 'partly', `it can be pushed again from a copy that still has it, such as this Mac's.`)
  }
  if (at('releases', '*') && isDelete) return make(`Delete a release of ${repo} on GitHub`, `It deletes the release ${rest[1]} of ${repo}: its notes and the files attached to it. Its tag stays.`, inRepo, 'no', 'the notes and files are gone, and the release has to be made again.')
  if (at('releases', 'assets', '*') && isDelete) return make(`Delete a file of a release of ${repo} on GitHub`, `It deletes one file attached to a release of ${repo}.`, inRepo, 'partly', 'the file can be attached again from a copy of it.')
  if ((at('issues', 'comments', '*') || at('pulls', 'comments', '*') || at('comments', '*')) && isDelete) return make(`Delete a comment on ${repo} on GitHub`, `It deletes one comment on ${repo}.`, inRepo, 'no', 'a deleted comment is gone for good.')
  if (at('issues', '*', 'labels', '*') && isDelete) return make(`Take the label ${rest[3]} off issue ${rest[1]} of ${repo}`, `It takes the label ${rest[3]} off issue ${rest[1]} of ${repo}.`, inRepo, 'yes', 'the label can be put back on.')
  if (at('labels', '*') && isDelete) return make(`Delete the label ${rest[1]} of ${repo} on GitHub`, `It deletes the label ${rest[1]} of ${repo} and takes it off every issue and pull request that has it.`, inRepo, 'partly', 'the label can be made again, but it has to be put back on each issue by hand.')
  if (at('collaborators', '*')) return make(`${isDelete ? 'Remove' : 'Give'} ${rest[1]}${isDelete ? `'s access to` : ' access to'} ${repo} on GitHub`, `${rest[1]} ${isDelete ? 'can no longer' : 'can then'} see and change ${repo}.`, inRepo, 'yes', `${rest[1]} can be ${isDelete ? 'invited again' : 'removed again'}.`)
  if (at('hooks', '*') && isDelete) return make(`Delete a webhook of ${repo} on GitHub`, `It deletes a webhook of ${repo}, so GitHub stops telling that address about changes.`, inRepo, 'partly', 'it can be set up again with its address and secret.')
  if (at('actions', 'secrets', '*') && isDelete) return make(`Delete the secret ${rest[2]} of ${repo} on GitHub`, `It deletes the secret ${rest[2]} that ${repo}'s workflows use.`, inRepo, 'partly', 'only by saving it again, which needs its value from somewhere else.')
  if (at('actions', 'variables', '*') && isDelete) return make(`Delete the variable ${rest[2]} of ${repo} on GitHub`, `It deletes the variable ${rest[2]} that ${repo}'s workflows use.`, inRepo, 'partly', 'it can be set again, if its value is known.')
  if (at('actions', 'runs', '*') && isDelete) return make(`Delete a workflow run of ${repo} on GitHub`, `It deletes one workflow run of ${repo} and its logs.`, inRepo, 'no', 'its logs are gone.')
  if (rest[0] === 'actions' && rest[1] === 'caches' && isDelete) return make(`Clear workflow caches of ${repo} on GitHub`, `It deletes saved workflow caches of ${repo}.`, inRepo, 'yes', 'the next workflow run makes them again.')
  if (rest[0] === 'contents' && rest[1]) return make(`${isDelete ? 'Delete' : 'Write'} the file ${rest.slice(1).join('/')} ${isDelete ? 'from' : 'in'} ${repo} on GitHub`, `It ${isDelete ? 'deletes' : 'writes'} ${rest.slice(1).join('/')} in ${repo} as a new commit.`, inRepo, 'yes', 'the earlier version stays in its history and can be brought back.')
  if (at('pages') && isDelete) return make(`Take the GitHub Pages site of ${repo} offline`, `It turns off the GitHub Pages site of ${repo}, so its pages stop being shown.`, inRepo, 'yes', 'Pages can be turned on again.')
  if ((at('environments', '*') || at('deployments', '*')) && isDelete) return make(`Delete ${rest[0] === 'environments' ? `the environment ${rest[1]}` : 'a deployment'} of ${repo} on GitHub`, `It deletes ${rest[0] === 'environments' ? `the environment ${rest[1]} with its secrets and rules` : 'one deployment record'} of ${repo}.`, inRepo, 'partly', 'it can be made again, but not its secrets without their values.')
  if (at('issues', '*') && r.method === 'PATCH') return make(`Change issue ${rest[1]} of ${repo}`, `It sets ${andList(r.fields.map(([k, v]) => `its ${k} to “${cut(v, 60)}”`))}.`, inRepo, 'yes', 'it can be set back.')
  return undefined
}
// What a request to Stripe's API deletes, by its endpoint (`isTest`: made with a test key, so nothing real is touched)
const STRIPE_THINGS: [RegExp, string, string][] = [
  [/^v1\/accounts(?:\/([^/]+))?$/, 'the connected account', "Stripe can't bring back a deleted account."],
  [/^v1\/customers\/([^/]+)$/, 'the customer', "Stripe can't bring back a deleted customer; their payments stay in your records."],
  [/^v1\/subscriptions\/([^/]+)$/, 'the subscription', 'a cancelled subscription has to be started again from the start.'],
  [/^v1\/products\/([^/]+)$/, 'the product', 'it has to be made again.'],
  [/^v1\/coupons\/([^/]+)$/, 'the coupon', 'it has to be made again, and codes given out stop working.'],
  [/^v1\/webhook_endpoints\/([^/]+)$/, 'the webhook', 'it can be set up again, with a new signing secret.'],
  [/^v1\/invoices\/([^/]+)$/, 'the draft invoice', 'it has to be drafted again.'],
]
const stripeChange = (r: Request, isTest: boolean): Change | undefined => {
  if (r.method !== 'DELETE') return undefined
  const path = r.path.replace(/\/+$/, '')
  const hit = STRIPE_THINGS.map(([test, what, why]) => ({ m: test.exec(path), what, why })).find(one => one.m)
  if (!hit?.m) return undefined
  const id = hit.m[1] ?? ''
  const thing = `${hit.what}${id ? ` ${id}` : ''}`
  const where = isTest ? 'your Stripe account, in test mode' : 'your Stripe account'
  const verb = hit.what === 'the subscription' ? 'Cancel' : 'Delete'
  return { isDelete: true, does: `${verb} ${hit.what}${id ? ` ${cut(id, 30)}` : ''} on Stripe${isTest ? ' (test mode)' : ''}`, says: `It ${verb === 'Cancel' ? 'cancels' : 'deletes'} ${id ? thing : `a ${hit.what.replace(/^the /, '')} (the one the command looks up as it runs)`} in ${where}.${isTest ? ' Test mode holds only made-up data: no real customer or money is touched.' : ''}`, where, undo: 'no', undoWhy: isTest ? 'but it is only test data, so nothing real is lost.' : hit.why, known: true }
}
// Any other request: only its method and address are read, so only the task's words can say what it does
const requestChange = (r: Request, isTest = false): Change | undefined => {
  if (r.method === 'GET' || r.method === 'HEAD' || /^(?:localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)$|\.local$|\.test$/.test(r.host)) return undefined
  const known = r.service === 'GitHub' ? githubChange(r) : r.service === 'Stripe' ? stripeChange(r, isTest) : undefined
  if (known) return known
  const isDelete = r.method === 'DELETE'
  const where = r.service === r.host ? r.host : `your ${r.service} account`
  return { isDelete, does: `${isDelete ? 'Delete' : 'Change'} something on ${r.service}`, says: `It ${isDelete ? 'deletes' : 'changes'} “/${cut(r.path, 80)}” on ${r.host}.`, where, undo: 'unknown', undoWhy: '', known: false }
}
// Deletes by a service's own command line, the tool's own words
const CLI_DELETES: [RegExp, string, string][] = [
  [/\baws\s+(\S+)\s+(?:delete-\S+|rm|rb|terminate-instances)\b/, 'AWS', 'your AWS account'],
  [/\bgcloud\b[^\n;&|]*\sdelete\b/, 'Google Cloud', 'your Google Cloud project'],
  [/\baz\b[^\n;&|]*\sdelete\b/, 'Azure', 'your Azure account'],
  [/\bkubectl\s+delete\b/, 'Kubernetes', 'your Kubernetes cluster'],
  [/\bterraform\s+destroy\b/, 'Terraform', 'every service this Terraform setup made'],
  [/\bfly(?:ctl)?\s+(?:apps\s+)?destroy\b/, 'Fly', 'your Fly account'],
  [/\bvercel\s+(?:rm|remove)\b/, 'Vercel', 'your Vercel account'],
  [/\bheroku\s+apps:destroy\b/, 'Heroku', 'your Heroku account'],
  [/\bdoctl\b[^\n;&|]*\sdelete\b/, 'DigitalOcean', 'your DigitalOcean account'],
  [/\bsupabase\b[^\n;&|]*\s(?:delete|db\s+reset\s+--linked)\b/, 'Supabase', 'your Supabase project'],
  [/\bstripe\s+\S+\s+delete\b/, 'Stripe', 'your Stripe account'],
]
const DELETE_VERBS = /^(?:delete(?:-\S+)?|rm|rb|remove|destroy|terminate-instances|apps:destroy|reset)$/
const cliChange = (piece: string, words: string[]): Change | undefined => {
  const hit = CLI_DELETES.find(([test]) => test.test(piece))
  // (a dry run only says what it would delete)
  if (!hit || /\s--dry-?run\b/.test(piece)) return undefined
  const [, service, where] = hit
  const at = words.findIndex(one => DELETE_VERBS.test(one))
  const target = at < 0 ? [] : words.slice(at + 1).filter(one => !one.startsWith('-') && !/^(?:--?)?(?:yes|force)$/.test(one))
  const kind = at > 1 ? words.slice(commandAt(words) + 1, at).filter(one => !one.startsWith('-')).join(' ') : ''
  const thing = cut([service === 'Terraform' ? 'everything it made' : kind, ...target].filter(Boolean).join(' '), 80)
  return { isDelete: true, does: `Delete ${thing || 'something'} on ${service}`, says: `It deletes ${thing || 'what the command names'} in ${where}.`, where, undo: 'unknown', undoWhy: '', known: Boolean(thing) }
}
// `gh <thing> delete`: what it deletes, by gh's own nouns
const GH_THINGS: Record<string, [string, Undo, string]> = {
  repo: ['the GitHub repository', 'partly', 'GitHub lets you restore a deleted repository from your settings for 90 days, but not every one.'],
  release: ['the release', 'no', 'its notes and attached files are gone, and it has to be made again.'],
  issue: ['issue', 'no', 'a deleted issue and its comments are gone for good.'],
  label: ['the label', 'partly', 'it can be made again, but has to be put back on each issue by hand.'],
  secret: ['the secret', 'partly', 'only by saving it again, which needs its value from somewhere else.'],
  variable: ['the variable', 'partly', 'it can be set again, if its value is known.'],
  gist: ['the gist', 'no', 'GitHub keeps no copy of a deleted gist.'],
  run: ['the workflow run', 'no', 'its logs are gone.'],
  cache: ['the workflow cache', 'yes', 'the next workflow run makes it again.'],
  'ssh-key': ['the SSH key', 'partly', 'it can be added again from the copy on your computer.'],
  'gpg-key': ['the GPG key', 'partly', 'it can be added again from the copy on your computer.'],
  codespace: ['the codespace', 'no', 'anything in it not pushed is gone.'],
  project: ['the project', 'no', 'its items and fields are gone.'],
}
const ghDeleteChange = (words: string[], at: number): Change | undefined => {
  const [noun = '', verb = ''] = [words[at], words[at + 1]]
  if (verb !== 'delete') return undefined
  const args: string[] = []
  let repo = ''
  for (let n = at + 2; n < words.length; n++) {
    const word = words[n] ?? ''
    const r = flagValue(words, n, new Set(['-R', '--repo']))
    if (r) (repo = r.value), (n += r.skip)
    else if (!word.startsWith('-')) args.push(word)
  }
  const [what, undo, undoWhy] = GH_THINGS[noun] ?? [noun, 'unknown' as Undo, '']
  const name = args[0] ?? ''
  if (noun === 'repo') {
    const r = name || 'of this folder'
    return { isDelete: true, does: `Delete the GitHub repository ${r}`, says: `It deletes ${name ? `${name} on GitHub` : "this folder's repository on GitHub"} with its code, issues, pull requests, releases and wiki.`, where: name ? `the GitHub repository ${name}` : 'GitHub', undo, undoWhy, known: true }
  }
  const of = repo ? ` of ${repo}` : ''
  const thing = `${what}${name ? ` ${name}` : ''}${of}`
  const cleanup = noun === 'release' && words.includes('--cleanup-tag') ? ' and its tag' : ''
  return { isDelete: true, does: `Delete ${thing}${cleanup} on GitHub`, says: `It deletes ${thing}${cleanup} on GitHub.`, where: repo ? `the GitHub repository ${repo}` : 'GitHub', undo, undoWhy, known: Boolean(GH_THINGS[noun]) }
}
// SQL that drops a table, a database or a schema, empties a table or deletes rows, run by a database's own command line
const SQL_DROPS = /\b(?:psql|mysql|sqlite3|supabase\s+db)\b[\s\S]*\b(?:drop\s+(?:table|database|schema)|truncate\s+(?:table\s+)?\w|delete\s+from)\b/i
// (`whole`: the command as written, whose SQL the shell's splitting at brackets would cut short)
const sqlChange = (piece: string, whole = piece): Change | undefined => {
  if (!SQL_DROPS.test(piece)) return undefined
  const db = /\b(?:psql|mysql|sqlite3)\s+(?:-\S+\s+)*["']?((?:postgres(?:ql)?|mysql):\/\/[^\s"']+|\$\{?\w+\}?|[\w./-]+\.(?:db|sqlite3?))/.exec(piece)?.[1] ?? ''
  const shownDb = /^\w+:\/\//.test(db) ? `the database at ${hostOf(db.replace(/^\w+:\/\/(?:[^@/]*@)?/, 'http://'))}` : /^\$/.test(db) ? `the database the setting ${db.replace(/[${}]/g, '')} points to` : db ? `the database file ${db}` : 'a database'
  const sql = whole.includes(piece.split(' ').slice(-3).join(' ')) ? whole : piece
  const drop = /\bdrop\s+(table|database|schema)\s+(?:if\s+exists\s+)?([\w."]+)/i.exec(sql)
  const empty = /\btruncate\s+(?:table\s+)?([\w."]+)/i.exec(sql)
  const rows = /\bdelete\s+from\s+([\w."]+)(\s+where\s+([^;"]{1,80}))?/i.exec(sql)
  const kind = drop?.[1]?.toLowerCase()
  // (a name as SQL quotes it, or with the command's own closing quote after it, said bare)
  for (const m of [drop, empty, rows]) if (m) m[m === drop ? 2 : 1] = (m[m === drop ? 2 : 1] ?? '').replace(/"/g, '')
  const does = drop
    ? kind === 'table' ? `Delete the table ${drop[2]} and all its rows from ${shownDb}` : `Delete the ${kind} ${drop[2]} and everything in it, in ${shownDb}`
    : empty ? `Delete every row of the table ${empty[1]} in ${shownDb}`
    : rows?.[2] ? `Delete the rows of the table ${rows[1]} where ${oneLine(rows[3] ?? '')}, in ${shownDb}`
    : `Delete every row of the table ${rows?.[1] ?? ''} in ${shownDb}`
  return { isDelete: true, does, says: `It ${does.replace(/^Delete/, 'deletes')}.`, where: shownDb, undo: 'no', undoWhy: 'only a backup of the database can bring it back.', known: true }
}
// The request, or delete, each part of a command makes
const changesIn = (piece: string, words: string[] | undefined, whole = piece): Change[] => {
  // (a request made with a test key touches only made-up data)
  const isTest = /sk_test_|[A-Z]_TEST_[A-Z]|\bSTRIPE_TEST\b/.test(piece)
  if (words) {
    // (each request of the tool itself, or of one handed to a shell: `bash -c "gh api ..."`, `secret KEY here 'curl …; curl …'`)
    const requests = requestsIn(words)
    if (requests.length) return requests.flatMap(r => (MAIL_URL.test(`https://${r.host}/${r.path}`) ? [] : [requestChange(r, isTest)].flatMap(one => (one ? [one] : []))))
    // (`gh <thing> delete`, itself or handed on: `echo "gh repo delete x" | sh`)
    const first = progName(words[commandAt(words)] ?? '')
    const isHanded = HANDS_ON.includes(first)
    if (isHanded) words = piece.split(/\s+/).filter(Boolean)
    const i = isHanded ? words.findIndex(one => progName(one) === 'gh') : commandAt(words)
    if (i >= 0 && progName(words[i] ?? '') === 'gh' && words[i + 1] !== 'api') return [ghDeleteChange(words, i + 1)].flatMap(one => (one ? [one] : []))
  }
  const sql = sqlChange(piece, whole)
  if (sql) return [sql]
  const cli = words ? cliChange(piece, words.slice(commandAt(words))) : undefined
  if (cli) return [cli]
  // a script's own request (Python's requests.delete, fetch with method DELETE): its address is the first in it
  const url = DELETES.test(piece) ? (piece.match(URLS) ?? [])[0]?.replace(/[$'"`\\].*$/, '') : undefined
  if (url) {
    const host = hostOf(url)
    const change = requestChange({ service: serviceOf(host), host, method: 'DELETE', path: pathOf(url).replace(/^\/+/, ''), fields: [] }, isTest)
    return change ? [change] : []
  }
  return []
}
const UNDO_SAID: Record<Undo, string> = { yes: 'Yes', partly: 'Only partly', no: 'No', unknown: '' }
const UNDO_ORDER: Undo[] = ['unknown', 'no', 'partly', 'yes']
const undoLine = (undo: Undo, why: string) => `**Can it be undone:** ${undo === 'unknown' ? 'Take it as no.' : `${UNDO_SAID[undo]}${why.startsWith('but ') ? ', ' : ': '}${why}`}`
// The card for what a command removes and changes in services: one card for the whole command, a removal and an addition of the
// same profile's links one swap, every other change of the command said with it
// (`unread`: what Codopus could read of a command whose meaning it could not, which only the task's own words say on its card)
export type CardAct = Act & { unread?: string[] }
const changeAct = (all: Change[]): CardAct => {
  const swaps = all.filter(one => one.links)
  const list = swaps[0]?.links?.list ?? ''
  const off = swaps.flatMap(one => one.links?.off ?? [])
  const on = swaps.flatMap(one => one.links?.on ?? [])
  const swap: Change | undefined = off.length && on.length
    ? { isDelete: true, does: `Replace the link ${andList(off.map(linkShort))} on ${list} with ${andList(on.map(linkShort))}`, says: `It takes ${andList(off)} off the list of links on ${list} and puts ${andList(on)} there in its place. Nothing on ${andList(off.map(one => hostOf(one).replace(/^www\./, '')))} itself is touched.`, where: list, undo: 'yes', undoWhy: 'the old link can be put back on your profile at any time.', known: true }
    : undefined
  const changes = swap ? [swap, ...all.filter(one => !one.links)] : all
  const [first] = changes
  const isOne = changes.length === 1 && first
  const wheres = [...new Set(changes.map(one => one.where))]
  const ask = isOne ? `${first.does}?` : changes.length === 2 ? `${changes[0]?.does} and ${lower(changes[1]?.does ?? '')}?` : `Make ${changes.length} changes${wheres.length === 1 ? ` in ${wheres[0]}` : ''}?`
  const worst = UNDO_ORDER.map(undo => changes.find(one => one.undo === undo)).find(Boolean) ?? first
  const verb = /^(\w+)/.exec(first?.does ?? '')?.[1] ?? 'Do'
  return {
    kind: 'delete',
    ask,
    yes: isOne ? `${verb} it` : changes.length === 2 ? 'Do both' : `Do all ${changes.length}`,
    lines: [
      `**What happens:** ${isOne ? first.says : `\n${changes.map(one => `- ${one.says}`).join('\n')}`}`,
      `**Where:** ${andList(wheres)}.`,
      undoLine(worst?.undo ?? 'unknown', worst?.undoWhy ?? ''),
    ],
    ...(changes.some(one => !one.known) ? { unread: changes.filter(one => !one.known).map(one => one.says) } : {}),
  }
}
const MAIL_COMMANDS = /(?:^|[\s;&|(])(?:sendmail|mail\s+-s|mailx\s+-s|mutt\s|msmtp\s|swaks\s)|\baws\s+(?:ses|sesv2)\s+send-(?:raw-)?email\b|\bsmtplib\b[\s\S]*\.(?:sendmail|send_message)\s*\(|\bnodemailer\b[\s\S]*\.sendMail\s*\(/
// rm of a whole folder of the home, the home itself or the disk's own top: no Bin, nothing to put back
const rmWhole = (words: string[], home: string) => {
  const i = commandAt(words)
  if (progName(words[i] ?? '') !== 'rm' || !words.slice(i + 1).some(one => /^-[a-zA-Z]*[rR]/.test(one) || one === '--recursive')) return ''
  const tops = words.slice(i + 1).filter(one => !one.startsWith('-')).map(one => one.replace(/^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, home).replace(/\/+$/, '') || '/')
  return tops.find(one => one === '/' || one === home || /^\/[^/]+$/.test(one) || /^\/Users\/[^/]+$/.test(one) || (one.startsWith(`${home}/`) && !one.slice(home.length + 1).includes('/') && !one.slice(home.length + 1).startsWith('.'))) ?? ''
}
const NO_UNDO = "It can't be undone."
// A here-document is read as what takes it: text written into a file (`cat > notes.sql <<EOF`) runs nothing; a database's own
// tool runs it with that line; Python, Node and the like run it as a script of theirs; a shell or osascript runs it line by line.
// (9 Dec: a task writing a SQL file that held "DROP TABLE", and one writing code that named `gem push`, each asked a card)
const HERE_DB = ['psql', 'mysql', 'sqlite3', 'supabase']
const HERE_SCRIPT = ['python', 'python3', 'node', 'ruby', 'perl', 'php', 'deno', 'bun', 'swift', 'tsx', 'npx']
export const hereDocs = (command: string): { command: string; scripts: string[] } => {
  const lines = command.split('\n')
  const kept: string[] = []
  const scripts: string[] = []
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n] ?? ''
    const m = /<<(-?)\s*(['"]?)([A-Za-z_][\w-]*)\2/.exec(line)
    if (!m) {
      kept.push(line)
      continue
    }
    const end = lines.findIndex((one, k) => k > n && (m[1] ? one.trim() : one) === m[3])
    const body = lines.slice(n + 1, end < 0 ? undefined : end)
    const words = shellWords(line.slice(0, m.index).split(/[;&|(]/).pop() ?? '')[0] ?? []
    const head = progName(words[commandAt(words)] ?? '')
    if (RUN_GIVEN.includes(head) || head === 'osascript') kept.push(line, ...body)
    else if (HERE_DB.includes(head)) kept.push(`${line} ${body.join(' ')}`)
    else (HERE_SCRIPT.includes(head) && scripts.push(body.join('\n')), kept.push(line))
    n = end < 0 ? lines.length : end
  }
  return { command: kept.join('\n'), scripts }
}
// A script handed to Python, Node and the like in a here-document that can run a program, reach the network or remove a file: one
// with none of these only works on text and files of its own, so the commands and addresses written in its strings run nothing (9 Dec: a Python script that wrote a test file holding a
// $100 Stripe payout and a Vercel delete as sample text asked the person to send the money and delete the project)
const CAN_ACT = /\b(?:subprocess|os\.(?:system|popen|exec\w*|spawn\w*|remove|unlink|rmdir|removedirs)|shutil\.(?:rmtree|move)|pty\.spawn|child_process|exec(?:Sync|File(?:Sync)?)?\s*\(|spawn(?:Sync)?\s*\(|requests\.|import requests|httpx|urllib\d?|aiohttp|http\.client|socket\.|smtplib|fetch\s*\(|axios|https?\.(?:request|get)\s*\(|XMLHttpRequest|WebSocket|(?:import|from)\s+stripe\b|require\(\s*["']stripe|boto3|Net::HTTP|open-uri|system\s*\(|IO\.popen|Kernel\.|curl_exec|shell_exec|passthru|proc_open|Process\s*\(|NSTask|URLSession|Deno\.(?:run|Command)|Bun\.(?:spawn|\$)|unlink(?:Sync)?\s*\(|rm(?:Sync)?\s*\(|rmdir(?:Sync)?\s*\()|\$`/
export const commandActs = (whole: string, given: string[], home: string, folder: string): CardAct[] => {
  const { command, scripts: written } = hereDocs(whole)
  const scripts = [...given, ...written.filter(one => CAN_ACT.test(one))]
  const acts: CardAct[] = []
  const add = (act: CardAct) => void (acts.some(one => one.ask === act.ask) || acts.push(act))
  const shownFolder = folder.startsWith(`${home}/`) ? `~/${folder.slice(home.length + 1)}` : folder
  const changes: Change[] = []
  for (const text of [command, ...scripts]) {
    const parts = text === command ? shellWords(command) : []
    const isRunGiven = parts.some(words => RUN_GIVEN.includes(progName(words[commandAt(words)] ?? '')) || runsInput(words))
    const kept = parts.filter(words => isRunGiven || !ONLY_READ.includes(progName(words[commandAt(words)] ?? '')))
    const pieces = text === command ? kept.map(words => words.join(' ')) : [text]
    // (read across its parts: a script fed in lines, as a here-document gives it, tells the app in one and sends in another)
    for (const act of scriptActs(pieces.join('\n'))) add(act)
    for (const [n, piece] of pieces.entries()) {
      // A request read whole, by curl or `gh api`, asks by its own method and address; any other (a script's) by its words
      const requests = text === command && kept[n] ? requestsIn(kept[n]) : []
      for (const r of requests) {
        const act = requestAct(r, piece)
        if (act) add(act)
      }
      for (const url of requests.length ? [] : (piece.match(URLS) ?? [])) {
        const host = hostOf(url)
        const service = MONEY_HOSTS.find(([test]) => test.test(host))?.[1]
        // (a server of this Mac's own, as a project's tests run one, moves nothing)
        if (LOCAL_HOST.test(host)) continue
        if (MAIL_URL.test(url) && WRITES.test(piece)) add(emailAct(piece, host))
        else if (!DELETES.test(piece) && WRITES.test(piece) && movesMoney(service ?? host, url, piece)) {
          const name = service ?? host
          add(moneyAct(piece, name, pathOf(url), amountIn(piece, name === 'Stripe'), writesTo(piece, url)))
        }
      }
      // (Stripe's own command line: `stripe payouts create`, and a payment intent only where it is confirmed as it is made)
      const stripe = /\bstripe\s+(transfers|payouts|charges|refunds|payment_intents|topups)\s+(create|confirm|capture)\b/.exec(piece)
      if (stripe && !(stripe[1] === 'payment_intents' && stripe[2] === 'create' && !/--confirm(?:[=\s]+true)?\b/.test(piece))) {
        // (its flags read as the API's fields: `--amount 2500 --destination acct_1` as amount=2500, destination=acct_1)
        const fields = piece.replace(/--([a-z_]+)[=\s]/g, '$1=')
        add(moneyAct(fields, 'Stripe', `/v1/${stripe[1]}`, amountIn(fields, true)))
      }
      // (and its plain request, `stripe post /v1/payouts -d amount=2500`, by the same exact addresses as the API's)
      const posted = /\bstripe\s+post\s+\/?(v1\/[^\s'"]+)/.exec(piece)?.[1]
      if (posted && isStripeMoney(posted, piece)) add(moneyAct(piece, 'Stripe', `/${posted}`, amountIn(piece, true)))
      if (MAIL_COMMANDS.test(piece)) {
        const to = emailTo(piece)
        const subject = subjectIn(piece)
        add({ kind: 'email', ask: `Send an email${to ? ` to ${to}` : ''}?`, yes: 'Send it', lines: [`It sends an email from this Mac.`, [to ? `- To: ${to}` : '', subject ? `- Subject: ${subject}` : ''].filter(Boolean).join('\n'), "It can't be undone: a sent email can't be taken back."].filter(Boolean) })
      }
      changes.push(...changesIn(piece, text === command ? kept[n] : undefined, text))
      for (const [test, name] of DEPLOYS) {
        if (!(typeof test === 'function' ? test(piece) : test.test(piece)) || NOT_LIVE.test(piece)) continue
        const isPublish = /publish|upload|gem push|release create|eas submit/.test(piece)
        // (the folder it runs in, past the command's own cd's; deployFolder reads acts with no folder, so this asks nothing again)
        const runsIn = folder ? deployFolder(command, home, folder) : ''
        const at = runsIn.startsWith(`${home}/`) ? `~/${runsIn.slice(home.length + 1)}` : runsIn || shownFolder
        const what = at ? `what is in ${at}` : 'this project'
        const tag = /\bgh\s+release\s+create\s+([^\s-]\S*)/.exec(piece)?.[1]
        add({ kind: 'deploy', ask: isPublish ? `Publish to ${name}?` : `Put it live on ${name}?`, yes: isPublish ? 'Publish it' : 'Put it live', lines: [tag ? `**What happens:** It publishes the release ${tag} of the repository in ${at || 'this folder'} on GitHub, where others can see it.` : isPublish ? `**What happens:** It publishes ${what} to ${name}, where others can get it.` : `**What happens:** It puts ${what} live on ${name}, in place of what is live there now.`, isPublish ? '**Can it be undone:** No: what is published stays out, and a new version is the only way past it.' : '**Can it be undone:** Not simply: only another deploy puts the old one back.'] })
      }
    }
    if (text === command)
      for (const words of shellWords(command)) {
        const gone = rmWhole(words, home)
        if (gone) add({ kind: 'delete', ask: `Delete ${gone.startsWith(`${home}/`) ? `~/${gone.slice(home.length + 1)}` : gone === home ? 'your whole home folder' : gone} and everything in it?`, yes: 'Delete it', lines: [`**What happens:** It removes ${gone} and every file in it, on this Mac.`, "**Can it be undone:** No: nothing goes to the Bin."] })
      }
  }
  // (only a command that deletes asks; whatever else it changes in services is said on the same card)
  if (changes.some(one => one.isDelete)) add(changeAct(changes))
  return acts
}

// Where a command's deploy runs: the folder its cd's leave it in at the part that deploys, or the one Vercel's --cwd names; for a deploy
// inside a script it runs, the folder the command ends in (gate.tsx: the press on a task's go-ahead covers a deploy of that worktree)
export const deployFolder = (command: string, home: string, from: string) => {
  let folder = from
  for (const words of shellWords(command)) {
    const i = commandAt(words)
    const name = progName(words[i] ?? '')
    if ((name === 'cd' || name === 'pushd') && words[i + 1]) folder = fullPath(words[i + 1] ?? '', home, folder)
    else if (commandActs(words.join(' '), [], home, '').some(one => one.kind === 'deploy')) {
      const given = words[words.indexOf('--cwd') + 1] && words.includes('--cwd') ? words[words.indexOf('--cwd') + 1] : /^--cwd=(.+)$/.exec(words.find(one => one.startsWith('--cwd=')) ?? '')?.[1]
      return given ? fullPath(given, home, folder) : folder
    }
  }
  return folder
}

// A connector's tool that pays, sends an email, deletes or deploys, by its own name; reads and drafts are none
const TOOL_ACTS: [RegExp, Act['kind']][] = [
  [/(?:^|_)(?:create_(?:transfer|payout|payment|charge|refund|top_?up)(?!_links?(?:_|$))|send_(?:money|payment)|pay(?:_|$)|transfer_funds|confirm_payment)/, 'money'],
  [/(?:^|_)send_(?:e?mail|draft)(?:_|$)|(?:^|_)gmail_send/, 'email'],
  [/(?:^|_)(?:delete|remove|drop|destroy|purge|cancel_subscription)(?:_|$)/, 'delete'],
  [/(?:^|_)(?:deploy|publish|merge_pull_request|promote)(?:_|$)/, 'deploy'],
]
export const toolAct = (tool: string, input: Record<string, unknown>): Act | undefined => {
  const m = /^mcp__(.+?)__(.+)$/.exec(tool)
  if (!m || /^codopus$|^plugin_codopus/.test(m[1] ?? '')) return undefined
  const name = (m[2] ?? '').toLowerCase()
  if (/^(?:get|list|search|read|fetch|find|describe|show)_/.test(name)) return undefined
  const kind = TOOL_ACTS.find(([test]) => test.test(name))?.[1]
  if (!kind) return undefined
  const from = (m[1] ?? '').replace(/^plugin_[^_]+_|^claude_ai_/, '').replace(/[_-]/g, ' ')
  const what = name.replace(/_/g, ' ')
  const field = (key: string) => (typeof input[key] === 'string' || typeof input[key] === 'number' ? cut(oneLine(String(input[key])), 80) : '')
  const facts = ['amount', 'currency', 'to', 'recipient', 'destination', 'subject', 'id', 'name', 'project', 'branch'].flatMap(key => (field(key) ? [`- ${capital(key)}: ${field(key)}`] : []))
  const verb = { money: 'Make the payment', email: 'Send it', delete: 'Delete it', deploy: 'Go ahead' }[kind as 'money']
  return { kind, ask: `${capital(what)} with ${from}?`, yes: verb, lines: [`It uses “${what}” from ${from}.`, facts.join('\n'), kind === 'email' ? "It can't be undone: a sent email can't be taken back." : kind === 'money' ? "It can't be undone: once it goes, the money has left the account." : NO_UNDO].filter(Boolean) }
}

// ---- One card for the whole call, saying why ----
// What the task said of the call (the command's own description), the task it is part of and the step it is on; `isRequest`: a
// connector's tool, not a command
export type CardWhy = { said: string; task: string; step: string; isRequest?: boolean }
// Words of the task that say what a call does: a few plain words, never the command itself
export const isPlainSaid = (said: string) => oneLine(said).split(' ').length >= 4 && !/[`={}|<>\\]|\$(?!\d)|--|&&|\b(?:gh|curl|psql|mysql|aws|gcloud|kubectl|http|wget)\s+\S/.test(said)
// A command that moves money waits for the task's plain words for why, so its card says it in full the first time (9 Dec, the person,
// of a $100 payout whose card gave no why: "The permission needs to be explaining everything fully right away")
export const MONEY_BACK =
  "Not run yet: this command moves money, and {name}'s confirmation card must say why before they decide. Run the same command again with a `description` that says in plain words how much goes, from which account, to whom, and why, such as \"Move $100 of Clipify's Stripe balance into its own Treasury account, so creators can be paid from it\". The card shows that sentence as the why, beside the amount, the From and the To read from the command."
export const PLAIN_BACK =
  "Not run yet: Codopus can't tell from this command what it removes or changes, so {name}'s confirmation card couldn't say it. Run the same command again with a `description` that says in one plain sentence what it removes or changes, in which service or account, and why it needs doing, such as \"Remove the old claudopus.ai link from your GitHub profile, as the site moved to codopus.ai\". The card shows that sentence as what happens."
const KIND_ORDER: Act['kind'][] = ['money', 'email', 'delete', 'deploy', 'press']
const UNDO_LINE = /^\*\*Can it be undone:\*\*|^It can't/
// Every act of one call on one card (a press on the task's screen keeps a card of its own, as its grant is for that press): what it
// does, where and whether it can be undone as read from the call, and why, from the task. Where the call could not be read, the
// task's own words say what it does, and a task that gave none plainly is sent back to say it (`back`) before anything is asked
export const plainCard = (acts: CardAct[], why: CardWhy): { acts: CardAct[]; back?: string } => {
  const plain = acts.filter(one => !one.seal)
  if (!plain.length) return { acts }
  const said = oneLine(why.said).replace(/[.!]+$/, '')
  const isSaid = isPlainSaid(said)
  if (plain.some(one => one.unread?.length) && !isSaid) return { acts, back: PLAIN_BACK }
  if (plain.some(one => one.kind === 'money') && !why.isRequest && !isSaid) return { acts, back: MONEY_BACK }
  const told = plain.map(act =>
    act.unread?.length
      ? { ...act, ask: `${capital(said)}?`, lines: [`**What happens:** ${capital(said)}. ${act.unread.join(' ')}`, ...act.lines.filter(line => !line.startsWith('**What happens:**'))] }
      : act,
  )
  const [first] = told
  const card: CardAct =
    told.length === 1 && first
      ? first
      : {
          kind: KIND_ORDER.find(kind => told.some(one => one.kind === kind)) ?? 'delete',
          ask: `${told.map((one, n) => (n ? lower(one.ask.replace(/\?$/, '')) : one.ask.replace(/\?$/, ''))).join(told.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1')}?`,
          yes: told.every(one => one.yes === first?.yes) ? (first?.yes ?? 'Do it') : told.length === 2 ? 'Do both' : `Do all ${told.length}`,
          lines: told.flatMap(one => [`**${one.ask}**`, ...one.lines]),
        }
  const isTold = told.some(one => one.unread?.length)
  const part = why.task ? ` It is part of the task “${cut(oneLine(why.task), 120)}”${why.step ? `, at its step “${cut(oneLine(why.step), 120)}”` : ''}.` : ''
  // (said plainly, never where the words came from: 9 Dec, the person: "It should just tell me what I am approving, and it should
  // explain to me exactly why this needs to be done")
  const whyLine = isSaid && !isTold ? `**Why:** ${capital(said)}.${part}` : part ? `**Why:**${part}` : ''
  // (before whether it can be undone on a card of one act; after all of them on a card of several)
  const at = told.length === 1 ? card.lines.findIndex(line => UNDO_LINE.test(line)) : -1
  const lines = whyLine ? (at < 0 ? [...card.lines, whyLine] : [...card.lines.slice(0, at), whyLine, ...card.lines.slice(at)]) : card.lines
  return { acts: [{ ...card, lines }, ...acts.filter(one => one.seal)] }
}

// What the task is told: the press it needs, and that typed words or another press never stand in for it
export const CONFIRM_DENIED = "Refused by {name}: {name} pressed Don't allow on the confirmation card. Don't do it another way, nor in steps. Carry on without it, and say in your report what was left out."
export const CONFIRM_RAN = (yes: string) => `{name} pressed "${yes}" on the confirmation card, then Claude Code's own check stopped your call, so Codopus ran that command once as theirs: its output comes to you as a message. Don't run it again.`
export const CONFIRM_SAID = "Codopus holds every payment, sent email, delete and deploy for the person's own press on a confirmation card. Don't ask them first: prepare everything up to the last press, then make it, and Codopus asks."

// ---- The plain words of a command Claude Code blocked ----
// The card asks one plain question that names the act, as a person would ask it: "Can I approve 78 cash-outs in Clipify's admin,
// $1,796.84 in total?", "Can I press “Agree and continue” on dashboard.stripe.com?" (10 Dec, the person, of "Claude Code blocked this
// command. Run it anyway?" over What it does, What it changes, Can it be undone and "Blocked as “Destructive or Unwanted Actions”":
// "I don't care if it can be undone or not. I don't care what it changes ... I need to see: should I click the button to accept the
// terms? Something way more simple"; and of "Can I click "Got it" and another button in the Clipify screen session?": "It should
// say, "May I do this?" and then I should see exactly what it wants"; then of "May I": "i think can i not may i is better"). The act is the task's own words for its call where they are
// plain words; a press on my own screen is read from the screen itself, never guessed, and pictured; any other command is put into
// a question by a small model, from the command, what the task said it is and the to-do it is on. Under the question: what it
// presses or is for, any money, and one line of why it asks. The command itself stays under them, folded
export const PLAIN_SYSTEM =
  'You turn one shell command into a question for a person who does not read code, who then decides whether to let it run. Answer with exactly three lines, each starting with its label. "Ask:" the question itself: at most 16 words, in the first person, starting with "Can I", ending in "?", naming exactly what it does, with the counts and sums the command or the task\'s words show, as in "Can I install the ffmpeg tool on this Mac?" or "Can I send the test email to sam@example.com?". "Does:" what it is for, in one plain sentence of at most 20 words, in the first person ("I ..."), never each step. "Money:" any amount, with from and to, or "None". Name sites, files and accounts plainly. Say only what the command and the task\'s words show: no code, flags or jargon, and never "apparently", "seems" or "likely".'
export const plainPrompt = (command: string, description: string, reason: string, step = '') =>
  `What the task called it: ${description || '(nothing)'}\nThe to-do the task is on: ${step || '(none)'}\nWhy Claude Code stopped it: ${reason || '(no reason given)'}\nThe command:\n${cut(command, 3000)}`
export type Plain = { ask: string; lines: string[] }
export const plainLines = (answer: string): Plain | undefined => {
  const said = (label: string) => oneLine(new RegExp(`^\\s*\\**${label}\\**\\s*:\\s*(.+)$`, 'im').exec(answer)?.[1] ?? '').replace(/\*+/g, '').trim()
  const [ask, does, money] = ['Ask', 'Does', 'Money'].map(said)
  // (a guess is no question to put to the person: 10 Dec, "apparently clicking some button. What does that even mean?")
  if (!ask || !does || /\b(?:apparent(?:ly)?|seems?|seemingly)\b/i.test(`${ask} ${does}`)) return undefined
  return { ask: `${cut(ask.replace(/[?.!\s]+$/, ''), 120)}?`, lines: [cut(does, 180), ...(money && !/^none\b/i.test(money) ? [`**Money:** ${cut(money, 200)}`] : [])] }
}
export const BLOCKED_PLAIN_ASK = 'Can I run this command?'
export const plainFallback = (description: string): Plain => ({ ask: BLOCKED_PLAIN_ASK, lines: [description ? `What it is for: ${cut(oneLine(description), 180)}` : "I didn't say what it is for: read it under Show the command before you allow it."] })
export const BLOCKED_WHY = "Claude Code's safety check stops me from doing this by myself, so I ask you. Allow does exactly this, once, and I carry on from there."
// The task's own words for its call as the act a question names, where they are plain words a person reads (a verb first, no code,
// flags, paths or shell variables; a sum in dollars is fine): "Approve 78 cash-outs in Clipify's admin, $1,796.84 in total" is
// "approve 78 cash-outs in Clipify's admin, $1,796.84 in total"; '' for none
export const plainAct = (said = '') => {
  const what = oneLine(said).replace(/[\s.!?:;,]+$/, '')
  if (!/^[A-Z][a-z]+ \S/.test(what) || what.length > 160 || /[`|;&<>{}\\]|\$[A-Za-z_{(]|\s--?\w|(?:^|\s)[~.]?\/\w|\b[a-z]+_[a-z_]+\b/.test(what)) return ''
  return `${what.charAt(0).toLowerCase()}${what.slice(1)}`
}
export const canAsk = (act: string) => `Can I ${act}?`
// A press on my own screen that Claude Code stopped: the presses by their buttons and the site as the screen reads them (`aim`, which
// says them for any press), the last one pictured with that button marked. The question is the task's own act where it gave one,
// else the press itself
export const blockedPress = (aims: Aim[], pictured: boolean, act = ''): Plain | undefined => {
  const named = aims.filter(aim => oneLine(aim.button ?? ''))
  const last = named.at(-1)
  if (!last) return undefined
  const buttons = named.map(aim => `“${cut(oneLine(aim.button ?? ''), 60)}”`)
  const presses = buttons.length === 1 ? (buttons[0] ?? '') : `${buttons.slice(0, -1).join(', ')}, then ${buttons.at(-1) ?? ''}`
  const where = last.site ? ` ${last.app === true ? 'in' : 'on'} ${last.site}` : ''
  const shown = pictured ? `The picture is my screen as it is now, with ${buttons.at(-1) ?? ''} marked in red.` : ''
  if (act) return { ask: canAsk(act), lines: [`To do it I press ${presses}${where}, on my own screen.${shown ? ` ${shown}` : ''}`] }
  return { ask: `Can I press ${presses}${where}?`, lines: [shown || `I want to press ${presses}${where}, on my own screen.`] }
}
// An admin command is asked in the first person by what it is for, in the task's own words for the call, with the command under
// Show the command (10 Dec, the person, of a card that showed six lines of shell: "something like this needs to be in english. I
// need to run an admin account to ... or something super simple ... and an option to see the command")
export const adminAsk = (where: string, said = ''): string => {
  const what = oneLine(said).replace(/[\s.!?:;,]+$/, '')
  const isPlain = /^[A-Z][a-z]+ \S/.test(what) && what.length <= 140 && !/[`$|;&<>{}]|\s--?\w|\//.test(what)
  return isPlain ? `Can I run an admin command${where === 'this Mac' ? '' : ` on ${where}`} to ${what.charAt(0).toLowerCase()}${what.slice(1)}?` : `Can I run an admin command on ${where}?`
}
// (whether the task gave it plain words: then the command folds, else it stays in sight, being all there is to read)
export const adminPlain = (said = '') => adminAsk('this Mac', said) !== adminAsk('this Mac')
// (the words a call was given, kept for its question where the call is one admin command)
export const saidOf = (e: unknown, calls: number): { said?: string } => {
  const said = (e as { description?: unknown }).description
  return calls === 1 && typeof said === 'string' && said.trim() ? { said: cut(oneLine(said), 200) } : {}
}
export const SHOW_COMMAND = 'Show the command'
export const HIDE_COMMAND = 'Hide the command'

// ---- What Claude Code's own prompt asks, in plain words (prompts.tsx) ----
// One line that asks it, what it is for in the task's own words, and exactly what (the command, the message, the page), shown whole
export const promptWords = (tool: string, input: unknown, workNamed: (id: string) => string) => {
  const given = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const field = (key: string) => (typeof given[key] === 'string' ? oneLine(given[key] as string) : '')
  const whole = (key: string, max: number) => (typeof given[key] === 'string' ? cut((given[key] as string).trim(), max) : '')
  const file = (path: string) => path.split('/').filter(Boolean).pop() ?? ''
  const allow = (text: string, detail = '', about = '') => ({ text: `${text}?`, kind: 'allow' as const, ...(about ? { about } : {}), ...(detail ? { detail } : {}) })
  if (tool === 'Bash' || tool === 'PowerShell') return allow('Run this command', whole('command', 400), cut(field('description'), 160))
  if (tool === 'Write') return allow(`Write the file ${file(field('file_path')) || 'a file'}`, field('file_path'))
  if (tool === 'Edit' || tool === 'MultiEdit' || tool === 'NotebookEdit') return allow(`Change the file ${file(field('file_path') || field('notebook_path')) || 'a file'}`, field('file_path') || field('notebook_path'))
  if (tool === 'Read') return allow(`Read the file ${file(field('file_path')) || 'a file'}`, field('file_path'))
  if (tool === 'Glob' || tool === 'Grep') return allow(`Search files for ${cut(field('pattern'), 80) || 'a pattern'}`, field('path'))
  if (tool === 'WebFetch') return allow(`Open a web page on ${field('url').match(/^https?:\/\/([^/?#]+)/)?.[1] ?? 'the web'}`, field('url'))
  if (tool === 'WebSearch') return allow(`Search the web for “${cut(field('query'), 80)}”`)
  if (tool === 'SendMessage') {
    const to = workNamed(field('to'))
    return allow(to === 'its chat' ? 'Send this message to its chat' : `Send this message to ${to}`, whole('message', 400) || field('summary'))
  }
  if (tool === 'Agent' || tool === 'Task') return allow(`Start the task “${cut(field('description'), 90) || 'with no title'}”`, whole('prompt', 300))
  if (tool === 'TaskStop') return allow(`Stop ${workNamed(field('task_id') || field('id'))}`)
  if (tool === 'Skill') return allow(`Use the skill “${field('skill') || field('name')}”`)
  if (tool === 'AskUserQuestion') {
    const first = Array.isArray(given.questions) ? (given.questions[0] as { question?: unknown } | undefined)?.question : undefined
    return { text: typeof first === 'string' && first.trim() ? cut(oneLine(first), 160) : 'It has a question for you', kind: 'question' as const }
  }
  if (tool === 'ExitPlanMode') return { text: 'Approve this plan?', kind: 'plan' as const, detail: whole('plan', 400) }
  const mcp = tool.match(/^mcp__(.+?)__(.+)$/)
  const words = field('description') || field('text') || field('query') || field('title') || field('name') || field('url')
  if (mcp) return allow(`Use “${(mcp[2] ?? '').replace(/_/g, ' ')}” from ${(mcp[1] ?? '').replace(/^plugin_[^_]+_/, '').replace(/[_-]/g, ' ')}`, '', cut(words, 300))
  return allow('Use one of its tools', '', cut(words, 160))
}

// ---- Moved from the joined hooks file, which is at its size limit ----
// What a task is told of the person's answer on a card for a command Claude Code refused it (asking.tsx), with {Name} for named()
export const REFUSAL_ANSWERED = (command: string, said: string, isReply: boolean) =>
  `${isReply ? `{Name} replied in words when asked whether to run the command Claude Code refused you (${cut(oneLine(command), 200)}): ${said}` : `{Name} pressed "Don't allow" on the command Claude Code refused you (${cut(oneLine(command), 200)}).`} It stays refused: don't do it, nor reach its result another way. Carry on without it, and say in your report what was left out.`
export const RUN_GONE = (command: string) =>
  `{Name} pressed "Allow" for the command Claude Code refused you (${cut(oneLine(command), 200)}), but Codopus no longer keeps that command, so it did not run. If you still need it, run exactly the same command again: Claude Code refuses it, your card asks {name} afresh, and their press runs it. Don't reach its result another way.`
// What a task is told as Claude Code refuses it a command its card then asks for, so it waits for the answer instead of handing the
// job back (10 Dec: Clipify's approvals were blocked, the task stopped its screen and handed in "the approvals are left for you",
// and the person's Allow a moment later ran the press on a screen that was gone)
export const BLOCKED_ON_CARD =
  "Codopus puts this very command on {name}'s card as a plain question, \"Can I ...?\", in your description's words, with Allow and Don't allow. Don't run it or reach its result another way, and don't hand in or leave the job to {name} while it waits: carry on with what doesn't need it, then end your step, keeping all it needs (its screen) as it is. Their Allow runs this command once, as theirs, and its output comes to you as a message to carry on from; Don't allow comes to you too."
// The hand-back refused while one waits for that answer
export const NOT_HANDED_BLOCKED = (commands: string[]) =>
  `Not handed in: ${commands.length === 1 ? 'a command Claude Code refused you waits' : `${commands.length} commands Claude Code refused you wait`} for {name}'s answer on your card (${commands.map(one => `"${cut(oneLine(one), 120)}"`).join('; ')}). Don't hand the job back to them: end your step, keeping all it needs (its screen) as it is. Their Allow runs it once and its output comes to you as a message to carry on from; Don't allow comes to you too, and then you finish without it.`
export const REFUSAL_WORDS = (command: string, said: string) =>
  `{Name} wrote to you about the command Claude Code refused you (${cut(oneLine(command), 200)}), which waits on your card for their Allow: “${said}”\nAnswer them with the \`ask\` tool: \`text\` (one plain line) and \`details\` (what it does and why, in everyday words), no \`choices\`. Codopus shows it inside that permission: only their press on Allow runs the command. Don't run it, or another way to the same end, yourself. With nothing else to do, end your step.`
// The admin gate's seal: one HMAC per message under the gate's own key (gate.tsx)
export const sealScript = (GATE_SERVICE: string) => `set -u
PATH=/usr/bin:/bin
mode=$1
shift
# The kept copy of the person's settings and texts has a key of its own ("known"), so its being there says a copy was made here
acct=seal
case $mode in known-*) acct=known; mode=\${mode#known-} ;; esac
if [ -x /usr/bin/security ]; then
  key() { /usr/bin/security find-generic-password -s ${GATE_SERVICE} -a "$acct" -w 2>/dev/null; }
  keep() { printf 'add-generic-password -U -s "${GATE_SERVICE}" -a "%s" -l "Codopus admin gate" -w "%s"\\n' "$acct" "$1" | /usr/bin/security -i >/dev/null 2>&1; }
else
  # Linux and Windows: where bin/keyring keeps it, a file only this user reads, under the home folder (never XDG_DATA_HOME). On
  # Windows, in Git's bash, that is the person's profile, as bin/keyring finds it
  [ -x /usr/bin/cygpath ] && { p=$(/usr/bin/cygpath -F 40 2>/dev/null); HOME=$(/usr/bin/cygpath -u "\${p:-\${USERPROFILE:-}}" 2>/dev/null); [ -n "$HOME" ] || exit 1; }
  d=$HOME/.local/share
  f=$d/claudopus/keyring/${GATE_SERVICE}
  key() { [ -f "$f/$acct" ] && cat "$f/$acct" 2>/dev/null; }
  keep() { (umask 077; mkdir -p "$f" && chmod 700 "$d/claudopus" "$d/claudopus/keyring" "$f" && printf '%s' "$1" >"$f/.$acct.new" && mv -f "$f/.$acct.new" "$f/$acct"); }
fi
k=$(key)
if [ "$mode" = has ]; then [ -n "$k" ] && exit 0; exit 3; fi
if [ "$mode" = new ] || { [ -z "$k" ] && [ "$mode" = make ]; }; then
  k=$(/usr/bin/openssl rand -hex 32 2>/dev/null || od -An -tx1 -N32 /dev/urandom | tr -d ' \\n') || exit 1
  [ \${#k} = 64 ] || exit 1
  keep "$k"
  [ "$(key)" = "$k" ] || exit 1
fi
[ -n "$k" ] || exit 3
for m in "$@"; do
  printf '%s\\n%s' "$k" "$m" | /usr/bin/perl -MDigest::SHA=hmac_sha256_hex -e '$k = <STDIN>; chomp $k; local $/; $m = <STDIN>; print hmac_sha256_hex($m // "", $k), "\\n"' || exit 1
done`
// What a release puts on main, for its card (gate.tsx): the subjects of the branch's own commits that main lacks, the newest first,
// and how many files it changes, against the remote's main (else the local one)
const RELEASE_COMMITS_SHOWN = 8
export const releaseFacts = async (git: (args: string[]) => Promise<string>, branch: string): Promise<{ commits?: string[]; more?: number; files?: number }> => {
  const named = (await git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])) || ((await git(['rev-parse', '--verify', '-q', 'refs/remotes/origin/main'])) ? 'origin/main' : 'main')
  const subjects = (await git(['log', '--no-merges', '--format=%s', '-n', '200', `${named}..${branch}`])).split('\n').map(line => oneLine(line)).filter(Boolean)
  const changed = (await git(['diff', '--name-only', `${named}...${branch}`])).split('\n').filter(Boolean).length
  return {
    ...(subjects.length ? { commits: subjects.slice(0, RELEASE_COMMITS_SHOWN).map(one => cut(one, 200)), ...(subjects.length > RELEASE_COMMITS_SHOWN ? { more: subjects.length - RELEASE_COMMITS_SHOWN } : {}) } : {}),
    ...(changed ? { files: changed } : {}),
  }
}
// Whether a run under a go-ahead went out: one of the tips it ran with is on main as the remote has it (the runner fetches main after
// its push). A tip that could not be read counts as gone out, so nothing is let through on what was not seen
export const isReleased = async (git: (args: string[]) => Promise<string>, tips: string[]) => {
  if (!tips.length) return false
  if (tips.some(tip => !tip)) return true
  const main = (await git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])) || 'origin/main'
  for (const tip of tips) if ((await git(['merge-base', tip, main])) === tip) return true
  return false
}

