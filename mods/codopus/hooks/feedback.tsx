// Feedback: the panel's Feedback button (9 Dec, the person: "people can say what they don't like about Codopus. It gathers the
// evidence of that issue and sends it so it can be fixed"). It opens the Feedback tab, a thing of its own, never the box above the
// chat (9 Dec, the person: "It should be almost like a separate thing"): the person types what they don't like and picks Anonymized
// or In full, then Gather evidence or Don't gather evidence. Gather evidence starts a task that reads their own use of Codopus in its
// memory folder and writes a report of the gaps it finds; the tab shows that task working, and the task hands the report to Codopus
// (the feedback tool), which shows it there word for word. Only the person's press of Submit (with evidence, or just their words)
// sends it, from the panel's own code, never the task's, with the versions, the system and where Codopus runs. Each one is a file,
// ~/.claude/codopus/feedback/<id>.json. It goes to the feedback edge function of Codopus's Supabase project
// (the feedback function, kept with the leaderboard's in Codopus's private services repository), which keeps it and opens it as an issue in a private repo: no key for either is in the plugin.
// Anonymized, Codopus takes out of the report and the person's words what it can find of names, emails, paths, links, project
// folders and keys before showing them (scrubbed), on top of the task being told to leave them out; in full, keys alone.
// Pure: the feedback part (src/codopus/feedback.tsx) reads and writes the files, starts the task and sends.
import type { ElementTable } from 'claude-code'

type Ui = ElementTable
type JSXEl = ReturnType<Ui['Box']>
type Part = (props: Record<string, unknown>) => JSXEl
type Parts = { Box: Part; Text: Part; Button: Part; Input?: Part }

export const FEEDBACK_PANE = 'feedback'
export const FEEDBACK_TITLE = 'Feedback'
export const FEEDBACK_DIR = 'feedback'
export const FEEDBACK_API = 'https://wezffxcyofkyhoowwjwi.supabase.co/functions/v1/feedback'
// The line the task's instructions end with, naming the feedback it writes for
export const FEEDBACK_LINE = 'Feedback to write:'
export const PROBLEM_MOST = 4000
export const REPORT_MOST = 90_000
export type FeedbackMode = 'anonymized' | 'full'
export type FeedbackState = 'gathering' | 'ready' | 'sending' | 'sent' | 'dropped'
export type Feedback = { id: string; at: number; mode: FeedbackMode; problem: string; state: FeedbackState; task?: string; report?: string; said?: string; sentAt?: number; withReport?: boolean }
// The tab's own state while the panel runs: the choice, what is typed and not yet started, what went wrong with it, and New feedback pressed
export const feedbackView = { mode: 'anonymized' as FeedbackMode, typed: '', said: '', isNew: false, n: 0 }

export const feedbackId = (at: number) => `fb-${at.toString(36)}`
export const isFeedbackId = (id: string) => /^fb-[a-z0-9]{4,16}$/.test(id)
export const feedbackOf = (text: string): Feedback | null => {
  try {
    const one = JSON.parse(text) as Feedback
    return one && typeof one.id === 'string' && isFeedbackId(one.id) && typeof one.problem === 'string' && (one.mode === 'anonymized' || one.mode === 'full') ? one : null
  } catch {
    return null
  }
}
export const feedbackText = (one: Feedback) => `${JSON.stringify(one, null, 1)}\n`

// ---- What is taken out ----

// Keys, tokens and passwords, taken out in both modes
const SECRETS: RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(?:sk|pk|rk)[-_](?:live|test|ant|proj)?[-_]?[A-Za-z0-9_-]{16,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{16,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bxox[abpr]-[A-Za-z0-9-]{10,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g,
  /\b(password|passwd|pwd|secret|token|api[_-]?key)(\s*[:=]\s*)\S+/gi,
]
// (a long run of letters and digits with both in it, such as a key with no known shape)
const LONG = /\b[A-Za-z0-9_-]{32,}\b/g
export const withoutSecrets = (text: string) =>
  SECRETS.reduce((now, shape) => now.replace(shape, (_whole: string, word: unknown, sep: unknown) => (typeof word === 'string' && typeof sep === 'string' ? `${word}${sep}<secret>` : '<secret>')), text).replace(LONG, run => (/\d/.test(run) && /[A-Za-z]/.test(run) ? '<secret>' : run))
// Links Codopus's own team may see as they are
const OWN_LINK = /^https?:\/\/(?:www\.)?(?:codopus\.ai|claude\.ai|anthropic\.com|docs\.anthropic\.com|github\.com\/dimka3553\/codopus)(?:[/?#]|$)/i
// What is known of the person to take out, beyond what any text shows: their home folder, their name and the computer's user, and the
// folders of their topics (repos and projects)
export type Known = { home: string; names: string[] }
// Words never taken out as a name: Codopus's own and the common ones a folder may be called
const KEEP_WORDS = new Set(['codopus', 'claudopus', 'claude', 'code', 'documents', 'github', 'desktop', 'downloads', 'users', 'home', 'main', 'app', 'site', 'web', 'test', 'tests', 'src', 'playground'])
export const namesOf = (index: string, more: string[]) => {
  const folders = [...index.matchAll(/^- [^|\n]*\|\s*([^|\n]+?)\s*\|/gm)].map(m => (m[1] ?? '').split('/').filter(Boolean).pop() ?? '')
  return [...new Set([...more, ...folders].map(one => one.trim()).filter(one => one.length >= 3 && !KEEP_WORDS.has(one.toLowerCase()) && !/codopus|claudopus/i.test(one)))].sort((a, b) => b.length - a.length)
}
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const anonymized = (text: string, known: Known) => {
  let now = withoutSecrets(text)
  now = now.replace(/\bhttps?:\/\/[^\s)>\]"'`]+/gi, link => (OWN_LINK.test(link) ? link : '<link>'))
  now = now.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>')
  // Paths in Codopus's own memory folder keep which part of it they are in, and nothing after; every other path goes whole
  if (known.home) now = now.split(known.home).join('~')
  now = now.replace(/~\/\.claude\/(?:codopus|claudopus)\/([\w-]+)(?:\/[^\s)`'"]*)?/g, (_, part) => `~/.claude/codopus/${part}/…`)
  now = now.replace(/(?:~|\/(?:Users|home|private|var|tmp|Volumes|opt|mnt))(?:\/[^\s/)`'",;]+)+\/?/g, path => (path.startsWith('~/.claude/codopus/') ? path : '<path>'))
  now = now.replace(/\b[A-Z]:\\(?:[^\s\\]+\\?)+/g, '<path>')
  for (const name of known.names) now = now.replace(new RegExp(`(?<![\\w-])${escaped(name)}(?![\\w-])`, 'gi'), '<name>')
  return now
}
// The report and the person's words as they are shown and sent: anonymized, or with keys alone taken out
export const scrubbed = (text: string, mode: FeedbackMode, known: Known) => (mode === 'full' ? withoutSecrets(text) : anonymized(text, known))
export const feedbackReady = (one: Feedback, report: string, known: Known): Feedback => ({
  ...one,
  state: 'ready',
  said: '',
  problem: scrubbed(one.problem, one.mode, known).slice(0, PROBLEM_MOST),
  report: scrubbed(report.replace(/\r\n/g, '\n'), one.mode, known).trim().slice(0, REPORT_MOST),
})

// ---- Sending ----

// What goes with every feedback: the versions, the system and where Codopus runs
export const setupLine = (version: string, app: string, system: string, surface: string) => `Codopus ${version || 'unknown'} · Claude Code ${app || 'unknown'} · ${system} · ${surface === 'terminal' ? 'a terminal' : 'the Claude app'}`
// What is sent: exactly what the tab shows, the report only when the person chose to send it, and the setup
export const feedbackBody = (one: Feedback, withReport: boolean, version: string, setup: string) => ({ mode: one.mode, problem: one.problem, report: withReport ? (one.report ?? '') : '', version, setup })
// The feedback once the send ended: curl's exit and what it printed, its last line the answer's status
export const feedbackSent = (one: Feedback, exit: number, out: string, now: number, withReport = false): Feedback => {
  const cut = out.lastIndexOf('\n')
  const status = Number(out.slice(cut + 1)) || 0
  if (exit === 0 && status >= 200 && status < 300) return { ...one, state: 'sent', sentAt: now, said: '', withReport }
  const said = status === 429 ? "Couldn't send it: too many were sent from here today. Try again tomorrow." : exit !== 0 ? "Couldn't send it: no answer from the feedback server. Check your connection and submit again." : "Couldn't send it: the feedback server refused it. Submit again, or Don't send."
  return { ...one, state: one.report ? 'ready' : one.task ? 'gathering' : 'ready', said }
}

// ---- The task ----

export const feedbackTask = (id: string, problem: string, mode: FeedbackMode, who: string, folder: string, version: string) => ({
  fork: false,
  background: true,
  subagentType: 'codopus:task',
  description: 'Gather evidence for your feedback',
  prompt: [
    `${who} wrote in Codopus's Feedback tab what isn't working for them in Codopus, and pressed Gather evidence: "${problem.replace(/"/g, "'")}"`,
    `They chose to send it ${mode === 'full' ? 'in full' : 'anonymized'}. Your job: gather evidence from their own use of Codopus on this computer, find the gaps behind that problem, and write a report the Codopus team can fix it from. Change no repo and no file, and send nothing yourself: Codopus shows your report to them word for word in the Feedback tab, and sends it only on their own press of Submit there.`,
    '',
    `Where to look, all in ${folder} (only read; search rather than read whole files, and give long reading to helpers):`,
    '- index.md and streams/<topic>.md: what they use Codopus for, in which projects.',
    '- words/*.said.md: their own messages, newest last: what they asked of it, and where they said it went wrong ("doesn\'t", "still", "again", "why", "broken", "wrong", "stuck").',
    '- reports/*/report.md and meta.json: what tasks delivered; ledger/: each chat\'s tasks and how they ended (stopped, failed, interrupted).',
    '- log.md: Codopus\'s own log of what went wrong and what it refused; progress/areas/*.said.md: what they said of each area.',
    'Look hardest at what bears on the problem they wrote; add any other gap you find evidence of.',
    '',
    'Write the report in Markdown, as feedback.md in your own scratch folder, at most about 1,500 words, under these headings:',
    '# <the problem in one line>',
    '## What they said (their words)',
    '## How they use Codopus (what for, how often, how many chats and tasks, which parts: plans, screens, talk, releases, other Macs)',
    '## Evidence (dated, short quotes, each saying what kind of record it came from)',
    '## Gaps (each: what goes wrong, how often, the likely cause in Codopus, a fix to try)',
    `## Setup (Codopus ${version || 'version unknown'}, the system, the app or terminal)`,
    mode === 'full'
      ? 'In full: names of projects, folders and sites may stay where they help, but never a key, token, password, card or account number.'
      : 'Anonymized: leave out every name of a person, company, product, project, repo, folder, topic or site of theirs, every email, path, link to their own pages, account, number and key; say "a web app", "project A", "a client\'s site" instead, and quote their words only with those taken out. Codopus also takes out what it finds of them before showing it.',
    '',
    `Then load the feedback tool (ToolSearch "select:mcp__codopus__feedback") and call it with id "${id}" and file the full path of feedback.md: Codopus shows it in the Feedback tab with Submit with evidence. Then hand in your result: in a few lines what you found, and that the Feedback tab shows every word that would go, which goes only when they submit it there. Record no topic.`,
    `${FEEDBACK_LINE} ${id}`,
  ].join('\n'),
})

// ---- What the tool answers ----

export const FEEDBACK_SHOWN = "The Feedback tab shows it now, word for word, with Submit with evidence. Nothing is sent until {name} submits it. Hand in your result."
export const FEEDBACK_NONE = 'No feedback waits under that id: give the id your instructions end with.'
export const FEEDBACK_EMPTY = 'That file is empty or not there: write the report to it first, then call this again with its full path.'

// ---- The tab ----

// What the tab is told of each feedback's task, as its card stands now
export type TaskShown = { word: string; color?: string; note?: string }
export type FeedbackLook = { setup: string; taskOf: (id: string) => TaskShown | undefined; presses: number }
export type FeedbackActs = { typing: (text: string) => void; pick: (mode: FeedbackMode) => void; start: (isGathering: boolean) => void; send: (id: string, withReport: boolean) => void; drop: (id: string) => void; open: (task: string) => void; fresh: () => void }
const dateOf = (at: number) => {
  const d = new Date(at)
  return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
const isOpen = (one: Feedback) => one.state === 'gathering' || one.state === 'ready' || one.state === 'sending'
// 1. What you don't like, how it goes, and whether Claude gathers evidence
const newOne = (ui: Ui, look: FeedbackLook, acts: FeedbackActs) => {
  const { Box, Button, Text, Input } = ui as unknown as Parts
  const mode = feedbackView.mode
  return (
    <Box key="feedback-new" flexDirection="column" gap={1} flexShrink={0}>
      <Text bold>What don't you like in Codopus?</Text>
      {Input ? <Input key={`feedback-words-${feedbackView.n}`} value={feedbackView.typed} placeholder="Type what isn't working for you" rows={5} onInput={(value: string) => acts.typing(value)} onSubmit={(value: string) => acts.typing(value)} /> : null}
      <Box flexDirection="row" alignItems="center" flexWrap="wrap" gap={1}>
        <Text>Send it</Text>
        {(['anonymized', 'full'] as const).map(one => (
          <Button key={`feedback-mode-${one}-${look.presses}`} label={one === 'full' ? 'In full' : 'Anonymized'} {...(one === mode ? { variant: 'primary' } : { plain: true })} onPress={() => acts.pick(one)} />
        ))}
      </Box>
      <Text dimColor wrap="wrap">{mode === 'full' ? 'Your project names and paths stay in. Keys are always left out.' : 'Names, emails, paths, links, project names and keys are left out.'}</Text>
      <Box flexDirection="row" alignItems="center" flexWrap="wrap" gap={1}>
        <Button key={`feedback-gather-${look.presses}`} label="Gather evidence" variant="primary" onPress={() => acts.start(true)} />
        <Button key={`feedback-plain-${look.presses}`} label="Don't gather evidence" onPress={() => acts.start(false)} />
      </Box>
      {feedbackView.said ? <Text color="red" wrap="wrap">{feedbackView.said}</Text> : null}
      <Text dimColor wrap="wrap">Gather evidence starts a task that reads how you use Codopus and writes what it finds. Nothing is sent until you press Submit.</Text>
    </Box>
  )
}
const words = (ui: Ui, one: Feedback, withReport: boolean) => {
  const { Box, Text } = ui as unknown as Parts
  return (
    <Box key={`feedback-${one.id}-words`} flexDirection="column" borderStyle="round" paddingX={1} flexShrink={0}>
      <Text bold>Your words</Text>
      <Text wrap="wrap">{one.problem}</Text>
      {withReport ? [<Text key="gap"> </Text>, <Text key="head" bold>Evidence</Text>, <Text key="report" wrap="wrap">{one.report ?? ''}</Text>] : null}
    </Box>
  )
}
// 2. One feedback on its way: its task working, then what can be submitted
const oneShown = (ui: Ui, one: Feedback, look: FeedbackLook, acts: FeedbackActs) => {
  const { Box, Button, Text } = ui as unknown as Parts
  const how = one.mode === 'full' ? 'In full' : 'Anonymized'
  const p = look.presses
  if (one.state === 'sent')
    return (
      <Box key={`feedback-${one.id}`} flexDirection="column" flexShrink={0}>
        <Text color="green">✓ Sent {dateOf(one.sentAt ?? one.at)} · {one.withReport ? 'with evidence' : 'your words only'} · {how}</Text>
        <Text dimColor wrap="wrap">“{one.problem}”</Text>
      </Box>
    )
  const task = one.task ? look.taskOf(one.task) : undefined
  const isReport = Boolean(one.report)
  const drop = <Button key={`feedback-drop-${one.id}-${p}`} label="Don't send" plain dimColor onPress={() => acts.drop(one.id)} />
  return (
    <Box key={`feedback-${one.id}`} flexDirection="column" gap={1} flexShrink={0}>
      {one.state === 'gathering' ? (
        <Box flexDirection="column" flexShrink={0}>
          <Box flexDirection="row" alignItems="center" gap={1}>
            <Text bold>Gathering evidence</Text>
            <Text color={task?.color}>· {task?.word ?? 'Working'}</Text>
            {one.task ? <Button key={`feedback-task-${one.id}-${p}`} label="Details" plain onPress={() => acts.open(one.task ?? '')} /> : null}
          </Box>
          <Text dimColor wrap="wrap">{task?.note ?? 'Claude is reading how you use Codopus.'}</Text>
        </Box>
      ) : (
        <Text bold>{isReport ? `Evidence gathered · ${how}` : 'Ready to submit'}</Text>
      )}
      {words(ui, one, isReport)}
      <Text dimColor wrap="wrap">Goes with it: {look.setup}</Text>
      {one.said ? <Text color="red" wrap="wrap">{one.said}</Text> : null}
      <Box flexDirection="row" alignItems="center" flexWrap="wrap" gap={1} flexShrink={0}>
        {one.state === 'sending' ? (
          <Text dimColor>Sending…</Text>
        ) : isReport ? (
          [
            <Button key={`feedback-send-${one.id}-${p}`} label="Submit with evidence" variant="primary" onPress={() => acts.send(one.id, true)} />,
            <Button key={`feedback-words-${one.id}-${p}`} label="Submit just my words" onPress={() => acts.send(one.id, false)} />,
            drop,
          ]
        ) : (
          [<Button key={`feedback-words-${one.id}-${p}`} label={one.state === 'gathering' ? 'Submit just my words' : 'Submit feedback'} {...(one.state === 'gathering' ? {} : { variant: 'primary' })} onPress={() => acts.send(one.id, false)} />, drop]
        )}
      </Box>
    </Box>
  )
}
export const feedbackPage = (ui: Ui, list: Feedback[], look: FeedbackLook, acts: FeedbackActs) => {
  const { Box, Button, Text } = ui as unknown as Parts
  const shown = list.filter(one => one.state !== 'dropped').sort((a, b) => b.at - a.at)
  const open = shown.filter(isOpen)
  const sent = shown.filter(one => one.state === 'sent')
  const isNew = !open.length || feedbackView.isNew
  return (
    <Box key="feedback-page" flexDirection="column" gap={2} flexShrink={0} paddingX={2} paddingTop={1}>
      <Box flexDirection="row" alignItems="center" gap={2} flexShrink={0}>
        <Text bold>Feedback</Text>
        <Box flexGrow={1} />
        {isNew ? null : <Button key={`feedback-fresh-${look.presses}`} label="New feedback" plain onPress={() => acts.fresh()} />}
      </Box>
      {isNew ? newOne(ui, look, acts) : null}
      {open.map(one => oneShown(ui, one, look, acts))}
      {sent.length ? <Box key="feedback-sent" flexDirection="column" gap={1} flexShrink={0}>{sent.map(one => oneShown(ui, one, look, acts))}</Box> : null}
    </Box>
  )
}
