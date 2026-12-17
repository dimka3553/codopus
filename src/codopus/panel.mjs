#!/usr/bin/env node
// Pictures of the panel as the Claude desktop app draws it, from a scene: a task writes only what happens, never a renderer, a
// kit or a picture script again. Nothing here runs with the tests.
//
//   node src/codopus/panel.mjs SCENE.tsx OUTDIR [--width PX] [--light] [--before REF]
//
// SCENE.tsx is the body of a test of src/codopus/tests, with world.tsx's helpers (world, start, spawn, pressed, until, MEMORY,
// ...) and two more: `await panel()` puts the panel up on the desktop (panel(columns) at another width, the last one is what
// shot draws), and `await shot('name')` draws it as it is then into OUTDIR/name.png (shot('name', pane) another pane, and
// shot('name', pane, 'key') only its part with that key). For example:
//     const { files } = world(on)
//     await $.session.start(start)
//     await panel()
//     await $.agent.spawn({ ...spawn, description: 'Fix the sign-up email' } as never)
//     await until(async () => (await panel()).find({ type: 'Text', text: 'Fix the sign-up email' }))
//     await shot('one-task')
//
// The scene runs in the engine's test kit (ENGINE, else the app engine Claude Code runs in, else `claude`) on a copy of this
// checkout, with --before also on REF's (main, a branch, a commit), and each picture is drawn with the renderer and styles of the
// Claude app installed on this Mac, read from its own files, by bin/picture: OUTDIR/name.png, and with --before name-before.png and
// name-compare.png, the two side by side. Dark as the app is drawn by default; --light for its light look. The panel is 430 pixels
// wide unless --width says. The copies are made inside OUTDIR and removed as it ends.
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, readSync, rmSync, writeFileSync, readdirSync } from 'node:fs'
import http from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..')
const say = text => console.log(text)
const usage = () => readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1).filter((l, i, all) => all.slice(0, i + 1).every(k => k.startsWith('//'))).map(l => l.replace(/^\/\/ ?/, '')).join('\n')
const quit = (text, code = 1) => { console.error(`panel: ${text}`); process.exit(code) }

// ---- The words ----
const args = process.argv.slice(2)
let width = 430, isLight = false, before = '', rest = []
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (a === '--width') width = Number(args[++i])
  else if (a === '--light') isLight = true
  else if (a === '--before') before = args[++i] ?? ''
  else if (a === '--help' || a === '-h') { say(usage()); process.exit(0) }
  else if (a.startsWith('--')) quit(`no option ${a}\n\n${usage()}`, 2)
  else rest.push(a)
}
if (rest.length !== 2 || !(width >= 200 && width <= 2000) || (args.includes('--before') && !before)) quit(`give SCENE.tsx and OUTDIR\n\n${usage()}`, 2)
const scene = readFileSync(resolve(rest[0]), 'utf8')
const out = resolve(rest[1])
mkdirSync(out, { recursive: true })
const engine = process.env.ENGINE || process.env.CLAUDE_CODE_EXECPATH || 'claude'
const COLUMNS = Math.round(width / 7.8)

// ---- The app's own renderer and styles, read from the app's ion-dist.asar ----
const ASARS = [process.env.CLAUDE_ION_ASAR, '/Applications/Claude.app/Contents/Resources/ion-dist.asar', `${process.env.HOME}/Applications/Claude.app/Contents/Resources/ion-dist.asar`, `${process.env.LOCALAPPDATA}/AnthropicClaude/resources/ion-dist.asar`].filter(Boolean)
const asarPath = ASARS.find(p => existsSync(p))
if (!asarPath) quit('the Claude desktop app is not installed here (no ion-dist.asar; CLAUDE_ION_ASAR names one elsewhere)', 127)
const asar = (() => {
  const fd = openSync(asarPath, 'r'), b = Buffer.alloc(16)
  readSync(fd, b, 0, 16, 0)
  const head = Buffer.alloc(b.readUInt32LE(12)); readSync(fd, head, 0, head.length, 16)
  const base = 8 + b.readUInt32LE(4), files = new Map()
  const walk = (node, at) => { for (const [k, v] of Object.entries(node.files ?? {})) v.files ? walk(v, `${at}${k}/`) : files.set(`${at}${k}`, v) }
  walk(JSON.parse(head.toString()), '')
  return { files, read: path => { const f = files.get(path); if (!f || f.unpacked) return null; const d = Buffer.alloc(f.size); readSync(fd, d, 0, f.size, base + Number(f.offset)); return d } }
})()
// The renderer: the function that draws a tree into a host, (host, tree, { handlers, liftsHoverCards }), exported under a name of ours
const MARK = 'liftsHoverCards:n.liftsHoverCards===!0'
let rendererPath = '', rendererText = '', drawName = ''
for (const path of asar.files.keys()) {
  if (!/^assets\/v1\/[^/]+\.js$/.test(path)) continue
  const text = asar.read(path)?.toString() ?? ''
  const at = text.indexOf(MARK)
  if (at < 0) continue
  const fn = [...text.slice(0, at).matchAll(/function ([\w$]+)\(e,t,n\)\{/g)].pop()
  const end = text.trimEnd().lastIndexOf('};')
  if (!fn || end < 0) continue
  rendererPath = path; drawName = fn[1]
  rendererText = `${text.slice(0, end)},${drawName} as __codopusDraw${text.slice(end)}`
  break
}
if (!rendererPath) quit('the Claude app here draws panels in a way this does not know (its renderer was not found): update src/codopus/panel.mjs')
const styles = [...new Set([...(asar.read('index.html')?.toString().match(/href="\/(assets\/v1\/[^"]+\.css)"/g) ?? []).map(h => h.slice(7, -1)), ...(rendererText.match(/"assets\/v1\/[^"]+\.css"/g) ?? []).map(h => h.slice(1, -1))])]

// ---- The scene in the test kit, on a copy of a checkout ----
const tidy = []
const cleanUp = () => { for (const dir of tidy) rmSync(dir, { recursive: true, force: true }) }
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { cleanUp(); process.exit(1) })
const SCENE_TEST = text => `// The scene panel.mjs draws: its pictures are logged, @@PANEL@@<name>@@<the drawn tree>
// (a Markdown is drawn as its paragraphs, the way the app's own renderer is given it in a pane)
const panelNode = (node: unknown): unknown => {
  if (node === null || node === undefined || typeof node === 'boolean') return null
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  const one = node as { type?: string; key?: string; props?: Record<string, unknown>; children?: unknown[] }
  if (one.type === 'Markdown') {
    const text = String((one.props ?? {}).text ?? '')
    // (a line that is all bold is drawn bold, and a list's lines with their dots, as the app draws them)
    const line = (words: string) => (/^\\*\\*[^*]+\\*\\*:?$/.test(words.trim()) ? { type: 'Text', props: { bold: true, wrap: 'wrap' }, children: [words.replace(/\\*\\*/g, '')] } : { type: 'Text', props: { wrap: 'wrap' }, children: [words.replace(/^\\s*[-*] +/, '•  ').replace(/\\*\\*/g, '')] })
    return { type: 'Box', props: { flexDirection: 'column', gap: 1 }, children: text.split(/\\n\\n+/).map(part => (/^#+ /.test(part) ? { type: 'Text', props: { bold: true, wrap: 'wrap' }, children: [part.replace(/^#+ /, '')] } : { type: 'Box', props: { flexDirection: 'column' }, children: part.split('\\n').map(line) })) }
  }
  const props: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(one.props ?? {})) if (typeof v !== 'function' && k !== 'children' && v !== undefined) props[k] = v
  if (one.key) props.key = one.key
  return { type: one.type, props, children: (one.children ?? []).map(panelNode).filter(x => x !== null) }
}
const keyedPart = (node: unknown, key: string): unknown => {
  const one = node as { props?: { key?: string }; children?: unknown[] }
  if (!one || typeof one !== 'object') return undefined
  if (one.props?.key === key) return one
  for (const child of one.children ?? []) { const found = keyedPart(child, key); if (found) return found }
  return undefined
}
test('panel scene', { timeoutMs: 600_000 }, async ($, on) => {
  let shown: unknown
  const panel = async (columns = ${COLUMNS}) => (shown = await $.ui.mount({ ...LIST, props: { ...LIST.props, bodyColumns: columns }, surface: 'desktop' } as never))
  const shot = async (name: string, pane: unknown = shown, key?: string) => {
    if (!pane) throw new Error('shot before panel(): put the panel up first')
    const tree = panelNode(await (pane as { drawn: () => Promise<unknown> }).drawn())
    const part = key ? keyedPart(tree, key) : tree
    if (!part) throw new Error(\`shot \${name}: nothing has the key \${key}\`)
    console.log(\`@@PANEL@@\${name}@@\${JSON.stringify(part)}\`)
  }
${text.replace(/^/gm, '  ')}
})
`
const kitOf = (label, from) => {
  const dir = join(out, `.panel-kit-${process.pid}-${label}`)
  tidy.push(dir)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  // (a commit from before codopus.ai's pages left this repository still has them in site/, which its build writes into)
  const hasSite = from ? execFileSync('git', ['-C', repo, 'ls-tree', '--name-only', from, 'site'], { encoding: 'utf8' }).trim() !== '' : false
  if (from) execFileSync('sh', ['-c', `git -C "$1" archive "$2" src mods ${hasSite ? "site ':(exclude)site/*.mp4'" : ''} | tar -x -C "$3"`, 'sh', repo, from, dir])
  else for (const part of ['src', 'mods']) cpSync(join(repo, part), join(dir, part), { recursive: true, filter: p => !/\/node_modules(\/|$)|\.mp4$/.test(p) })
  // A git folder of its own, as the build hashes the mod's files with git for the version page
  execFileSync('git', ['init', '-q'], { cwd: dir })
  const build = join(dir, 'src/codopus/build.mjs')
  const listed = "'colours.test.tsx',"
  const text = readFileSync(build, 'utf8')
  if (!text.includes(listed)) quit(`build.mjs at ${from || 'this checkout'} lists its test parts in a way this does not know: update src/codopus/panel.mjs`)
  writeFileSync(build, text.replace(listed, `${listed} 'panel-scene.test.tsx',`))
  writeFileSync(join(dir, 'src/codopus/tests/panel-scene.test.tsx'), SCENE_TEST(scene))
  try { execFileSync('node', [build], { cwd: dir, stdio: ['ignore', 'ignore', 'pipe'] }) } catch (e) { quit(`the build ${from ? `at ${from} ` : ''}failed: ${String(e.stderr).trim().split('\n').slice(-5).join('\n')}`) }
  // Only the scene runs: every other test file of the mod goes from the copy
  for (const name of readdirSync(join(dir, 'mods'), { recursive: true })) if (/\.test\.tsx?$/.test(name) && !name.endsWith('/panel-scene.test.tsx')) rmSync(join(dir, 'mods', name))
  return dir
}
const runScene = (dir, label) => new Promise((done, fail) => {
  const child = spawn(engine, ['plugin', 'test', 'mods/codopus'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
  let text = ''
  const every = setInterval(() => say(`progress: ${(text.match(/@@PANEL@@/g) ?? []).length} drawn · the scene ${label}`), 10_000)
  child.stdout.on('data', d => (text += d)); child.stderr.on('data', d => (text += d))
  child.on('error', e => (clearInterval(every), fail(e)))
  child.on('close', () => {
    clearInterval(every)
    const shots = new Map()
    for (const m of text.matchAll(/@@PANEL@@([^@]+)@@(.*)$/gm)) shots.set(m[1], m[2])
    if (!/^\(pass\) panel scene/m.test(text)) {
      const why = text.split('\n').filter(l => /error|expect|throw|fail|not found|cannot/i.test(l) && !l.includes('@@PANEL@@')).slice(0, 12).join('\n')
      return fail(new Error(`the scene ${label} did not end well${shots.size ? ` after ${shots.size} pictures` : ''}:\n${why || text.slice(-2000)}`))
    }
    done(shots)
  })
})

// ---- Drawing: the app's files and the trees served here, pictured by bin/picture ----
const PANE = name => `<!doctype html><html data-theme="claude" data-mode="${isLight ? 'light' : 'dark'}" data-color-version="v2" data-cds-fizzy-lake="color panels type" data-density="comfortable" class="cds-root ${isLight ? 'light' : 'dark'} antialiased"><head><meta charset="utf-8">
${styles.map(s => `<link rel="stylesheet" href="/${s}">`).join('')}
<style>html,body{margin:0;background:${isLight ? '#faf9f5' : '#262624'}}#frame{width:${width}px;padding:16px;display:inline-block}</style></head>
<body><div id="frame"><div id="host"></div></div>
<script type="module">import { __codopusDraw } from '/${rendererPath}'
const add = n => { if (typeof n === 'string') return n; const o = { ...n, children: (n.children ?? []).map(add) }; if (!o.children.length) delete o.children; if (['Button', 'Input', 'Select'].includes(o.type)) o.press = { plugin: 'codopus', handle: 1 }; return o }
const tree = await (await fetch('/tree/${encodeURIComponent(name)}.json')).json()
__codopusDraw(document.getElementById('host'), add(tree), { handlers: new Proxy({}, { get: () => () => {} }), liftsHoverCards: true })
// The picture ends where the drawing does, not at the pane's own height, measured once its pictures have loaded
const root0 = document.getElementById('host').shadowRoot ?? document.getElementById('host')
await Promise.all([...root0.querySelectorAll('img')].map(img => (img.complete ? 0 : new Promise(done => ((img.onload = done), (img.onerror = done))))))
await new Promise(done => requestAnimationFrame(() => done(0)))
const frame = document.getElementById('frame'), host = document.getElementById('host'), root = host.shadowRoot ?? host
let bottom = 0
// (what shows: text and pictures, and boxes with a colour or a border of their own)
const shows = e => !e.children.length || getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(getComputedStyle(e).borderBottomWidth) > 0
for (const e of root.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.width && r.height && shows(e)) bottom = Math.max(bottom, r.bottom) }
Object.assign(frame.style, { boxSizing: 'border-box', overflow: 'hidden', height: Math.ceil(bottom - frame.getBoundingClientRect().top + 16) + 'px' })
document.body.appendChild(Object.assign(document.createElement('i'), { id: 'drawn' }))</script></body></html>`
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' }
const trees = new Map()
const server = http.createServer((q, r) => {
  const url = new URL(q.url, 'http://here')
  if (url.pathname === '/pane.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PANE(url.searchParams.get('t') ?? '')) }
  if (url.pathname.startsWith('/tree/')) { const t = trees.get(decodeURIComponent(url.pathname.slice(6, -5))); r.writeHead(t ? 200 : 404, { 'content-type': 'application/json' }); return r.end(t ?? '') }
  const path = decodeURIComponent(url.pathname.slice(1))
  const body = path === rendererPath ? Buffer.from(rendererText) : asar.read(path)
  if (!body) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'content-type': TYPES[path.slice(path.lastIndexOf('.'))] ?? 'application/octet-stream' })
  r.end(body)
})
const picture = list => new Promise((done, fail) => {
  const child = spawn(join(repo, 'mods/codopus/bin/picture'), ['--list', '-'], { stdio: ['pipe', 'inherit', 'inherit'] })
  child.stdin.end(list)
  child.on('error', fail)
  child.on('close', code => (code === 0 ? done() : fail(new Error('not every picture was drawn'))))
})

try {
  say(`Starting: the scene in the test kit${before ? `, here and at ${before}` : ''}`)
  const runs = [['now', null], ...(before ? [['before', before]] : [])]
  const results = await Promise.all(runs.map(async ([label, from]) => [label, await runScene(kitOf(label, from), label === 'now' ? 'on this checkout' : `at ${from}`)]))
  const now = results[0][1], was = results[1]?.[1]
  if (!now.size) quit('the scene drew nothing: call shot(\'name\') where a picture is wanted')
  for (const [name, tree] of now) trees.set(name, tree)
  if (was) for (const [name, tree] of was) trees.set(`${name}-before`, tree)
  say(`Starting: ${trees.size} pictures with the app's own renderer`)
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const port = server.address().port
  const q = s => `'${s.replace(/'/g, `'\\''`)}'`
  const lines = [...trees.keys()].map(name => `${q(join(out, `${name}.png`))} ${q(`http://127.0.0.1:${port}/pane.html?t=${encodeURIComponent(name)}`)} --element '#frame' --width ${width + 64} --height 2400 --wait '#drawn'${isLight ? '' : ' --dark'}`)
  if (was) for (const name of now.keys()) if (was.has(name)) lines.push(`--beside ${q(join(out, `${name}-compare.png`))} ${q(join(out, `${name}-before.png`))} ${q(join(out, `${name}.png`))} --labels 'Before|After'${isLight ? '' : ' --dark'}`)
  await picture(lines.join('\n'))
  say(`Made ${lines.length} pictures in ${out}`)
} catch (e) {
  console.error(`panel: ${e.message}`)
  process.exitCode = 1
} finally {
  server.close()
  cleanUp()
}
