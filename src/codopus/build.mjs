#!/usr/bin/env node
// Joins the parts in this folder into the one hooks module the mod loads, mods/codopus/hooks/register.tsx, and each part in
// tests/, after tests/world.tsx, into mods/codopus/hooks/tests/<part>. Anthropic's plugin directory lets the engine ($) and `on` pass only to
// functions in the same file, so the mod ships one file; the parts are kept apart by job for reading and editing. Each part is a
// script with no imports or exports: all of them are one scope, as in the joined file, and globals.d.ts (made here from
// imports.tsx) gives them what the joined file imports. `node src/codopus/build.mjs` writes the files; `--check` only says
// whether they are up to date, and fails when they are not
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const hooks = join(here, '../../mods/codopus/hooks')
// Where each area's joined tests go
const TESTS_OUT = join(hooks, 'tests')

// The parts in the order they are joined: a part that uses another's value while the module loads comes after it
const PARTS = [
  'common.tsx', 'recorder.tsx', 'rules.tsx', 'settings.tsx', 'subjects.tsx', 'progress.tsx', 'cards.tsx', 'state.tsx', 'talk.tsx', 'servers.tsx', 'reports.tsx', 'opening.tsx', 'welcome.tsx',
  'results-tab.tsx', 'colours.tsx', 'memory.tsx', 'stats-tab.tsx', 'about.tsx', 'art.tsx', 'term-art.tsx', 'pictures.tsx', 'files.tsx', 'workflows.tsx', 'notify.tsx',
  'updating.tsx', 'changelog.tsx', 'asking.tsx', 'sharing.tsx', 'macs.tsx', 'afar.tsx', 'boxes.tsx', 'gate.tsx', 'prompts.tsx', 'runit.tsx', 'lean.tsx', 'needs.tsx', 'screens.tsx', 'typed.tsx', 'chat.tsx', 'stuck.tsx', 'jobs.tsx', 'naming.tsx', 'heavy.tsx', 'tidy.tsx', 'steps.tsx', 'keep.tsx', 'keys.tsx', 'crossing.tsx', 'work.tsx', 'commands.tsx', 'tools.tsx', 'usage.tsx', 'pace.tsx', 'talking.tsx', 'band.tsx',
  'progress-tab.tsx', 'plans-tab.tsx', 'feedback.tsx', 'panel.tsx', 'tabs.tsx', 'pages.tsx', 'register.tsx',
]
const TEST_PARTS = [
  'world.tsx', 'chat.test.tsx', 'cards.test.tsx', 'left.test.tsx', 'finish.test.tsx', 'notify.test.tsx', 'commands.test.tsx', 'servers.test.tsx',
  'reports.test.tsx', 'pictures.test.tsx', 'memory.test.tsx', 'workflows.test.tsx', 'tabs.test.tsx', 'settings.test.tsx',
  'asking.test.tsx', 'welcome.test.tsx', 'sharing.test.tsx', 'prompts.test.tsx', 'macs.test.tsx', 'stuck.test.tsx', 'term-art.test.tsx', 'terminal-look.test.tsx', 'gate.test.tsx', 'security.test.tsx', 'steps.test.tsx', 'keep.test.tsx', 'keys.test.tsx', 'usage.test.tsx', 'updating.test.tsx', 'stop.test.tsx', 'hold.test.tsx', 'colours.test.tsx', 'screens.test.tsx',
]

// The areas whose tests take longest, each split into this many pieces: a piece is a process of its own, so the pieces run side by
// side, here and on GitHub, where a long area's tests one after another were most of the whole run's time. Each piece runs its
// share of the area's tests (world.tsx's PIECE), from a file of its own that loads the area's whole joined file, <area>.tests.tsx
const PIECES = { 'cards.test.tsx': 8, 'asking.test.tsx': 6, 'finish.test.tsx': 5, 'tabs.test.tsx': 2, 'updating.test.tsx': 2, 'gate.test.tsx': 2, 'chat.test.tsx': 2, 'stuck.test.tsx': 2 }
// How long each test took on GitHub's Mac, by name (node src/codopus/share.mjs seconds <a check's log>): the longest first, each
// test goes to the piece with the least so far; a test not listed counts as a second
const SECONDS = existsSync(join(here, 'tests/seconds.json')) ? JSON.parse(readFileSync(join(here, 'tests/seconds.json'), 'utf8')) : {}
const namesIn = text => [...text.matchAll(/^test\(\s*(['"])((?:\\.|(?!\1).)*)\1/gm)].map(m => m[2].replace(/\\(['"\\])/g, '$1'))
const secondsOf = name => SECONDS[name] ?? 1
const piecesOf = (names, count) => {
  const load = Array(count).fill(0)
  const of = {}
  for (const name of [...names].sort((a, b) => secondsOf(b) - secondsOf(a) || a.localeCompare(b))) {
    const to = load.indexOf(Math.min(...load))
    of[name] = to
    load[to] += secondsOf(name)
  }
  return { of, load }
}
// and about how long each joined test file takes, for share.mjs to spread them over GitHub's machines
const fileSeconds = {}

const read = path => readFileSync(path, 'utf8')
// The import lines of imports.tsx, each whole, its comments left out
const importsOf = path =>
  read(path)
    .split('\n')
    .filter(line => !line.startsWith('//'))
    .join('\n')
    .split(/\n(?=import )/)
    .map(one => one.trim())
    .filter(Boolean)
const HEAD = (from, out) =>
  `// Made by src/codopus/build.mjs from the parts in ${from}: change them there and build again, never this file. ${out}\n`

// What the joined file imports, as globals for the parts: each module once, each name aliased from it
const globalsOf = (lines, toPart) => {
  const modules = []
  const names = []
  for (const line of lines) {
    const m = /^import (type )?\{([^}]*)\} from '([^']+)'$/s.exec(line)
    if (!m) throw new Error(`imports.tsx: a line this build cannot read: ${line}`)
    const module = toPart(m[3])
    if (!modules.includes(module)) modules.push(module)
    for (const spec of m[2].split(',').map(one => one.trim()).filter(Boolean)) {
      const [imported, local = imported] = spec.replace(/^type /, '').split(/\s+as\s+/)
      names.push(`  export import ${local} = M${modules.indexOf(module)}.${imported}`)
    }
  }
  return [
    '// Made by build.mjs from imports.tsx: what the joined file imports, as globals for the parts, which share one scope as they do there',
    ...modules.map((module, i) => `import * as M${i} from '${module}'`),
    '',
    'declare global {',
    ...names,
    '}',
    '',
  ].join('\n')
}

// The engine reads no hooks file over 1 MB (1,048,576 bytes), so the shipped file leaves out the parts' whole-line comments, which
// stay in the parts: a line goes only when it starts with // in plain code, never inside a string, a template or a block comment.
// So does a whole line that is one comment in JSX, {/* like this */}, an empty child. A line that starts in plain code goes
// without its indent too, which no code reads; one inside a template keeps it whole. An empty line in plain code goes, and so
// does a comment after code on its line.
// Regular expressions are told from division by what comes before them, so a // inside one is never taken for a comment
const HOOKS_MOST = 1_048_576
const commentLinesOut = text => {
  const out = []
  // The state at each line's start: 'code', or inside a template (with ${} depth kept), a block comment, a string
  const stack = [] // template literals and the ${ depth that returns to each
  let inBlock = false
  let last = '' // the last meaningful character of code, to tell a regex from division
  let i = 0
  const lines = text.split('\n')
  for (const line of lines) {
    const isCode = !inBlock && !stack.length
    if (isCode && (/^\s*\/\/(\s|$)/.test(line) || /^\s*\{\/\*((?!\*\/).)*\*\/\}\s*$/.test(line))) continue
    if (isCode && !line.trim()) continue
    out.push(isCode ? line.trimStart() : line)
    // Walk the line to carry the state to the next
    for (i = 0; i < line.length; i++) {
      const c = line[i]
      const top = stack.at(-1)
      if (inBlock) {
        if (c === '*' && line[i + 1] === '/') ((inBlock = false), i++)
        continue
      }
      if (top && top.depth === 0) {
        // inside a template's text
        if (c === '\\') i++
        else if (c === '`') ((stack.pop()), (last = ')'))
        else if (c === '$' && line[i + 1] === '{') ((top.depth = 1), i++, (last = '('))
        continue
      }
      if (c === '/' && line[i + 1] === '/') {
        // A comment after code on a line that began in plain code and is in plain code here goes too, with the space before it
        if (isCode && !stack.length && /\s/.test(line[i - 1] ?? '')) out[out.length - 1] = line.slice(0, i).trim()
        break
      }
      if (c === '/' && line[i + 1] === '*') ((inBlock = true), i++)
      else if (c === '"' || c === "'") {
        for (i++; i < line.length && line[i] !== c; i++) if (line[i] === '\\') i++
        last = 'a'
      } else if (c === '`') ((stack.push({ depth: 0 })), (last = 'a'))
      else if (c === '/' && (last === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || /\b(return|typeof|in|of|case|void|delete|throw|new|else|do|yield|await)\s*$/.test(line.slice(0, i)))) {
        let inClass = false
        for (i++; i < line.length; i++) {
          if (line[i] === '\\') i++
          else if (line[i] === '[') inClass = true
          else if (line[i] === ']') inClass = false
          else if (line[i] === '/' && !inClass) break
        }
        last = 'a'
      } else if (c === '{' && top) ((top.depth++), (last = c))
      else if (c === '}' && top) ((top.depth--), (last = top.depth === 0 ? 'a' : c))
      else if (!/\s/.test(c)) last = c
    }
  }
  if (inBlock || stack.length) throw new Error('build.mjs: the joined file ends inside a comment or a template, so its comments were not left out right')
  return out.join('\n')
}

const shippable = text => {
  const size = Buffer.byteLength(text)
  if (size > HOOKS_MOST) throw new Error(`build.mjs: the joined hooks file is ${size} bytes, over the ${HOOKS_MOST} the engine reads: make the parts shorter`)
  return text
}

const joined = (dir, parts, out, listed = parts) => {
  // A part left off the list would be left out of the joined file
  const unlisted = readdirSync(dir).filter(name => name.endsWith('.tsx') && name !== 'imports.tsx' && !listed.includes(name))
  if (unlisted.length) throw new Error(`build.mjs: add ${unlisted.join(', ')} to the list of parts, in its place`)
  const lines = importsOf(join(dir, 'imports.tsx'))
  const bodies = parts.map(name => read(join(dir, name)).replace(/\n+$/, ''))
  const text = `${HEAD(dir === here ? 'src/codopus' : 'src/codopus/tests', out)}${lines.join('\n')}\n\n${bodies.join('\n\n')}\n`
  // A test's '<shipped: path>' string becomes the text of that file as the mod ships it, so a test can hold the shipped file itself
  return dir === here ? text : text.replace(/'<shipped: ([\w./-]+)>'/g, (_, path) => JSON.stringify(read(join(hooks, '..', path))))
}


// ---- The changelog ----
// mods/codopus/CHANGELOG.md holds what changed for the person in each version; the mod's About opens it, its update screen shows
// the versions a person did not have, and the site's changelog page is made from it here. Work never writes a version's heading:
// it says what it changed in a file of its own in mods/codopus/changes/ (a "- " line each), and the build that finds the version
// newer than the changelog's newest, as in release's own checkout once it numbered the version, makes it that version's entry and
// removes the files. A newer version with no such file fails the build, so no release goes out without its entry
const CHANGELOG = join(hooks, '../CHANGELOG.md')
const CHANGES = join(hooks, '../changes')
const isNewer = (a, b) => {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)
  return false
}
const versionsIn = text => {
  const out = []
  for (const line of text.split('\n')) {
    const head = /^## (\d+\.\d+\.\d+)(?:\s+·\s+(.+))?\s*$/.exec(line)
    if (head) out.push({ version: head[1], date: (head[2] || '').trim(), changes: [] })
    else if (out.length && /^- \S/.test(line)) out.at(-1).changes.push(line.slice(2).trim())
  }
  return out
}
const pending = () =>
  (existsSync(CHANGES) ? readdirSync(CHANGES) : []).filter(name => name.endsWith('.md') && name !== 'README.md').sort().map(name => {
    const lines = read(join(CHANGES, name)).split('\n').map(line => line.trimEnd()).filter(Boolean)
    const odd = lines.find(line => !/^- \S/.test(line))
    if (!lines.length || odd) throw new Error(`mods/codopus/changes/${name}: write each change for the person as a "- " line${odd ? `, not "${odd.slice(0, 60)}"` : ''}`)
    return { name, lines }
  })
const version = JSON.parse(read(join(hooks, '../.claude-plugin/plugin.json'))).version
let changelog = read(CHANGELOG)
const newest = versionsIn(changelog)[0]?.version ?? '0.0.0'
const waiting = pending()
// A release whose work wrote no changes file says what it changes in its own title, which the runner hands on
const given = (process.env.RELEASE_TITLE || '').replace(/\s+/g, ' ').trim()
if (isNewer(version, newest) && !waiting.length && given) waiting.push({ name: '', lines: [`- ${given}`] })
if (isNewer(version, newest)) {
  if (!waiting.length) {
    console.error(`Version ${version} has no changelog entry: say what it changed for the person, in plain words, a "- " line each, in mods/codopus/changes/<your branch>.md, commit it and release again.`)
    process.exit(1)
  }
  if (!process.argv.includes('--check') && !process.argv.includes('--notes')) {
    const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    const entry = `## ${version} · ${date}\n${waiting.flatMap(one => one.lines).join('\n')}\n\n`
    const at = changelog.search(/^## /m)
    changelog = at < 0 ? `${changelog.trimEnd()}\n\n${entry}` : `${changelog.slice(0, at)}${entry}${changelog.slice(at)}`
    writeFileSync(CHANGELOG, changelog)
    for (const one of waiting) if (one.name) rmSync(join(CHANGES, one.name))
    console.log(`Changelog: ${version} from ${waiting.map(one => one.name || 'the release title').join(', ')}`)
  }
}
// `--notes` prints the GitHub release's text for plugin.json's version, from its changelog entry, and writes nothing: release
// makes the version's GitHub release with it, so the repo page's latest release and its badge are always the version installs get
if (process.argv.includes('--notes')) {
  if (process.env.RELEASE_VERSION && process.env.RELEASE_VERSION !== version) {
    console.error(`Release is making ${process.env.RELEASE_VERSION}, but plugin.json says ${version}.`)
    process.exit(1)
  }
  const entry = versionsIn(changelog).find(v => v.version === version)
  if (!entry?.changes.length) {
    console.error(`Version ${version} has no changelog entry to make its GitHub release from.`)
    process.exit(1)
  }
  console.log(
    [
      '**Claude Code, with eight arms.** One chat runs many jobs at once, on your own computer, with a panel beside it that shows each one.',
      '',
      `## What changed in ${version}`,
      '',
      ...entry.changes.map(one => `- ${one}`),
      '',
      'Every version and what it changed: [the changelog](https://www.codopus.ai/changelog.html).',
      '',
      'Install it with one line in Terminal on a Mac or Linux:',
      '',
      '```',
      'curl -fsSL https://www.codopus.ai/install.sh | sh',
      '```',
      '',
      'or in PowerShell on Windows:',
      '',
      '```',
      'irm https://www.codopus.ai/install.ps1 | iex',
      '```',
      '',
      'A newer version shows in the panel: press Download, then Install, then type /reload-plugins. See the [README](https://github.com/dimka3553/codopus#readme) and the [full guide](https://github.com/dimka3553/codopus/blob/main/mods/codopus/docs/guide.md).',
    ].join('\n'),
  )
  process.exit(0)
}
const escaped = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// The site's page: the site's own look, each version a section
const changelogPage = () => {
  const page = read(join(here, 'changelog-page.html'))
  const body = versionsIn(changelog)
    .map(v => `<section id="v${v.version}"><h2>v${v.version}</h2><p class="note">${escaped(v.date)}</p><ul>${v.changes.map(one => `<li>${escaped(one)}</li>`).join('')}</ul></section>`)
    .join('\n')
  return page.replace('<!-- versions -->', body)
}

// The version page every install reads: the version, and what a download of it must be to be installed. `tree` is git's own
// fingerprint of the mod's folder as this build leaves it, the very tree the release commits (the release adds every file the build
// made and refuses files it does not track), so a copy downloaded from GitHub or installed by Claude Code is checked against it
// file for file before Codopus offers to install it; `size` its bytes; `versions` the newest few with the first line of each's
// changes, which the panel shows as what is new. Made last, from the folder after everything else here is written
const PAGE_VERSIONS = 30
const lineOf = text => {
  const plain = text.replace(/`/g, '').replace(/\s+/g, ' ').trim()
  const first = /^(.{20,}?[.;:])(\s|$)/.exec(plain)?.[1] ?? plain
  if (first.length <= 110) return first.replace(/[.;:]$/, '')
  const comma = first.slice(0, 110).lastIndexOf(',')
  return comma > 40 ? first.slice(0, comma) : `${first.slice(0, 107).replace(/\s+\S*$/, '')}…`
}
const treeOf = (folder = 'mods/codopus') => {
  const root = join(here, '../..')
  const scratch = mkdtempSync(join(tmpdir(), 'codopus-tree-'))
  try {
    const git = args => execFileSync('git', ['-C', root, ...args], { env: { ...process.env, GIT_INDEX_FILE: join(scratch, 'index') }, encoding: 'utf8' }).trim()
    // From the commit's own modes: a Windows checkout has no executable bit, and git there keeps the index's mode of a file it adds
    try {
      git(['read-tree', 'HEAD'])
    } catch {
      git(['read-tree', '--empty'])
    }
    git(['add', '-A', '--', folder])
    const tree = git(['write-tree', `--prefix=${folder}/`])
    const rows = git(['ls-tree', '-r', '-l', tree]).split('\n')
    const size = rows.reduce((n, line) => n + (Number(line.split(/\s+/)[3]) || 0), 0)
    // The files the tree marks executable, so a copy on Windows, whose files carry no such mark, makes the same tree (update.ts)
    const exec = rows.filter(line => line.startsWith('100755 ')).map(line => line.split('\t')[1]).filter(Boolean)
    return { tree, size, exec }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
const versionPage = (folder = 'mods/codopus') => {
  const { tree, size, exec } = treeOf(folder)
  const versions = versionsIn(changelog).slice(0, PAGE_VERSIONS).map(v => ({ version: v.version, line: v.changes[0] ? lineOf(v.changes[0]) : '', more: Math.max(0, v.changes.length - 1) }))
  return `${JSON.stringify({ version: JSON.parse(read(join(hooks, '../.claude-plugin/plugin.json'))).version, tree, size, versions, exec })}\n`
}

// Codopus was called Claudopus. A copy of Claudopus reads its version page at www.claudopus.ai/version.json, and installs the folder
// mods/claudopus of a release as the plugin claudopus: that folder is a small add-on of its own (its register.tsx written by hand,
// the rest made here), numbered as each release, which installs Codopus in its place (mods/claudopus/hooks/register.tsx). Its
// runners each run Codopus's own of the same name, so a task told the old path still reaches them
const BRIDGE = join(here, '../../mods/claudopus')
const RUNNERS = readdirSync(join(hooks, '../bin')).filter(name => !name.includes('.')).sort()
const bridgeFiles = [
  [join(BRIDGE, '.claude-plugin/plugin.json'), `${JSON.stringify({ name: 'claudopus', displayName: 'Claudopus, now Codopus', version, description: 'Claudopus is now called Codopus. This installs Codopus in its place, with your memory, plans, results and settings, and then takes itself away.', author: { name: 'dimka3553', url: 'https://github.com/dimka3553' }, homepage: 'https://www.codopus.ai', repository: 'https://github.com/dimka3553/codopus', license: 'MIT' }, null, 2)}\n`],
  [join(BRIDGE, 'hooks/hooks.json'), '{ "modules": ["./register.tsx"] }\n'],
  ...RUNNERS.map(name => [
    join(BRIDGE, 'bin', name),
    `#!/bin/sh\n# Claudopus is now Codopus: this runs Codopus's own ${name}, from the same checkout, else from the newest Codopus Claude Code installed.\n# Made by src/codopus/build.mjs.\nhere=$(cd "$(dirname "$0")" && pwd)\nfor t in "$here/../../codopus/bin/${name}" $(ls -d "\${CLAUDE_CONFIG_DIR:-$HOME/.claude}"/plugins/cache/*/codopus/*/bin/${name} 2>/dev/null | sort -V | tail -n 1); do\n  [ -x "$t" ] && exec "$t" "$@"\ndone\necho "Claudopus is now Codopus: type /reload-plugins, then run Codopus's ${name}." >&2\nexit 127\n`,
  ]),
]

const files = [
  [join(hooks, 'register.tsx'), shippable(commentLinesOut(joined(here, PARTS, 'It is the hooks module hooks.json names. Whole-line comments are only in the parts.')))],
  [join(here, 'globals.d.ts'), globalsOf(importsOf(join(here, 'imports.tsx')), m => (m.startsWith('./') ? `../../mods/codopus/hooks/${m.slice(2)}` : m === '../types' ? '../../mods/codopus/types' : m))],
  // Each area's tests are a file of their own, world.tsx's set-up joined before them, so the engine's plugin test runs them side by side
  ...TEST_PARTS.filter(name => name !== 'world.tsx').flatMap(name => {
    const text = joined(join(here, 'tests'), ['world.tsx', name], "Its tests run with the engine's plugin test.", TEST_PARTS).replace(/^(import .* from )'\.\/([^']+)'$/gm, "$1'../$2'")
    const count = PIECES[name] ?? 1
    const names = namesIn(read(join(here, 'tests', name)))
    if (count === 1) return (fileSeconds[name] = Math.round(names.reduce((n, one) => n + secondsOf(one), 0))), [[join(TESTS_OUT, name), text]]
    const area = name.replace(/\.test\.tsx$/, '')
    const whole = `${area}.tests.tsx`
    const { of, load } = piecesOf(names, count)
    load.forEach((n, at) => (fileSeconds[at ? `${area}.${at + 1}.test.tsx` : name] = Math.round(n)))
    const marked = 'const PIECE_OF: { readonly [name: string]: number } = {}'
    if (!text.includes(marked)) throw new Error(`build.mjs: world.tsx has no ${marked}`)
    return [
      [join(TESTS_OUT, whole), text.replace("Its tests run with the engine's plugin test.", `Its tests run in ${count} pieces, ${area}.test.tsx and ${area}.<n>.test.tsx, with the engine's plugin test.`).replace(marked, () => `${marked.slice(0, -2)}${JSON.stringify(of)}`)],
      // (the engine's test kit takes no import() in a test file: the piece is said by a module imported first, pieces/<n>-of-<count>.tsx)
      ...Array.from({ length: count }, (_, n) => [
        join(TESTS_OUT, n ? `${area}.${n + 1}.test.tsx` : name),
        `${HEAD('src/codopus/tests', `Piece ${n + 1} of ${count} of the ${area} tests, from ${whole}, in a process of its own.`)}import './pieces/${n + 1}-of-${count}'\nimport './${whole.replace(/\.tsx$/, '')}'\n`,
      ]),
    ]
  }),
  ...[...new Set(Object.values(PIECES))].flatMap(count =>
    Array.from({ length: count }, (_, n) => [
      join(TESTS_OUT, 'pieces', `${n + 1}-of-${count}.tsx`),
      `${HEAD('src/codopus/tests', `It tells the area's joined tests imported after it that they run as piece ${n + 1} of ${count} (world.tsx's PIECE).`)};(globalThis as { codopusPiece?: readonly [number, number] }).codopusPiece = [${n}, ${count}]\nexport {}\n`,
    ]),
  ),
  // (made once every area above has said how long its files take)
  [join(TESTS_OUT, 'pieces/seconds.json'), () => `${JSON.stringify(fileSeconds, null, 1)}\n`],
  [join(here, 'tests/globals.d.ts'), globalsOf(importsOf(join(here, 'tests/imports.tsx')), m => (m.startsWith('./') ? `../../../mods/codopus/hooks/${m.slice(2)}` : m))],
  // The page codopus.ai serves with the current version, which every install reads to know when to update: made from plugin.json,
  // so it moves with each release pushed to main
  [join(here, '../../site/changelog.html'), changelogPage()],
  // The 3D octopus of the site's front page and tour is the one the meeting room's tile uses, kept in the mod, which ships alone
  [join(here, '../../site/octo3d.js'), `// Made by src/codopus/build.mjs from mods/codopus/meet/octo3d.js: change it there and build again, never this file.\n${read(join(hooks, '../meet/octo3d.js'))}`],
  ...bridgeFiles,
  // Last, and made only when its turn comes, once every file of the mod above is written: Codopus's page, and the page copies of
  // Claudopus still read, naming the add-on that moves them to Codopus
  [join(here, '../../site/latest.json'), () => versionPage('mods/codopus')],
  [join(here, '../../site/version.json'), () => versionPage('mods/claudopus')],
]

const isCheck = process.argv.includes('--check')
const stale = []
// The one joined test file of before, and an area's file whose part is gone, are stale: the build removes them
const leftover = [join(hooks, 'register.test.tsx'), ...(existsSync(TESTS_OUT) ? readdirSync(TESTS_OUT, { recursive: true }).filter(name => /\.(tsx|json)$/.test(name) && !files.some(([path]) => path === join(TESTS_OUT, name))).map(name => join(TESTS_OUT, name)) : [])].filter(path => existsSync(path))
for (const path of leftover) {
  stale.push(path)
  if (!isCheck) rmSync(path)
}
if (!isCheck) mkdirSync(join(TESTS_OUT, 'pieces'), { recursive: true })
for (const [path, made] of files) {
  const text = typeof made === 'function' ? made() : made
  let now = ''
  try {
    now = read(path)
  } catch {}
  if (now === text) continue
  stale.push(path)
  if (!isCheck) (mkdirSync(dirname(path), { recursive: true }), writeFileSync(path, text), path.startsWith(join(BRIDGE, 'bin')) && chmodSync(path, 0o755))
}
if (isCheck && stale.length) {
  console.error(`Not built from the parts: ${stale.join(', ')}. Run node src/codopus/build.mjs`)
  process.exit(1)
}
console.log(isCheck ? 'Up to date.' : stale.length ? `Wrote ${stale.join(', ')}` : 'Up to date.')
