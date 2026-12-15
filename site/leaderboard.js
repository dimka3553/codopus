// codopus.ai/leaderboard: the board, and one person's page at /leaderboard/<name>. Plain script, no build step.
const LB_URL = 'https://wezffxcyofkyhoowwjwi.supabase.co'
const LB_KEY = 'sb_publishable_uUNtBu-IkFqW09L45yy4ig_Ap9KqT-U'

;(() => {
  const $ = s => document.querySelector(s)
  const q = new URLSearchParams(location.search)
  const RANGES = { today: 'Today', d7: '7 days', d30: '30 days', all: 'All time' }
  const SORTS = { work: 'AI time', clock: 'Real time', efficiency: 'Efficiency', tokens: 'Tokens', cost: 'API cost', tank: 'Tank' }
  const AI_TIP = 'How long the AI worked: every task and helper on all their Macs added up, as if they ran one after another'
  const REAL_TIP = 'How long anything was working, with work done side by side counted once'
  const EFF_TIP = 'AI time divided by real time: 4× means four hours of AI work in every real hour'
  const MODEL_TIP = 'Every model they used, most tokens first: point at one for its tokens and cost. Shown only when they share their stats'
  const COST_TIP = 'What the same use would cost at each model\'s list prices. Shown only when they share their stats'
  const EVERY = 30000
  const BOARD_TITLE = 'Codopus leaderboard'

  // the name comes from the path (/leaderboard/dima), or from ?u= where the page is opened as leaderboard.html
  const pretty = !/\.html$/.test(location.pathname)
  const fromPath = (location.pathname.match(/^\/leaderboard\/([^/]+)\/?$/) || [])[1]
  const who = (() => { try { return decodeURIComponent(fromPath || q.get('u') || '') } catch { return '' } })()
  let range = RANGES[q.get('range')] ? q.get('range') : 'd7'
  let sort = SORTS[q.get('sort')] ? q.get('sort') : 'work'
  const link = (path, u) => {
    const a = new URLSearchParams(u)
    if (range !== 'd7') a.set('range', range)
    if (q.get('mock')) a.set('mock', q.get('mock')) // the local fake set carries on from page to page
    const s = a.toString()
    return path + (s ? '?' + s : '')
  }
  const personLink = name => pretty ? link('/leaderboard/' + encodeURIComponent(name)) : link('/leaderboard.html', { u: name })
  const boardLink = () => link(pretty ? '/leaderboard' : '/leaderboard.html')

  // ---- how figures are written ----
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  // Days, hours and minutes: 9d 0h 18m, 5h 03m, 45m
  const hours = ms => {
    const m = Math.round((ms || 0) / 60000), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, '0')
    return d ? d + 'd ' + h + 'h ' + mm + 'm' : h ? h + 'h ' + mm + 'm' : m + 'm'
  }
  // the same in a row of the board, its minutes dropped on a phone from 10 hours on
  const cell = ms => {
    const m = Math.round((ms || 0) / 60000), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24
    return m < 600 ? hours(ms) : (d ? d + 'd ' : '') + h + 'h<span class="lb-mm"> ' + String(m % 60).padStart(2, '0') + 'm</span>'
  }
  const count = n => (n || 0).toLocaleString('en-US')
  // AI time over real time: 2.4×, 12×; a dash with no real time
  const times = f => {
    const x = (Number(f && f.work) || 0) / (Number(f && f.clock) || 0)
    return isFinite(x) && x > 0 ? (x >= 10 ? Math.round(x) : x.toFixed(1)) + '×' : '–'
  }
  // Tokens as 1.2k, 3.4M, 5.6B; a cost in dollars; a dash where nothing was sent (a private person, or an older Codopus)
  const has = v => typeof v === 'number' && isFinite(v) && v > 0
  const tokens = n => {
    if (!has(n)) return '–'
    for (const [v, u] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']]) if (n >= v) { const x = n / v; return (x < 100 ? +x.toFixed(1) : Math.round(x)) + u }
    return String(Math.round(n))
  }
  const money = d => !has(d) ? '–' : d >= 100 ? '$' + Math.round(d).toLocaleString('en-US') : '$' + d.toFixed(2)
  const pct = (a, b) => b > 0 ? Math.round(a / b * 100) + '%' : '–'
  const MAKERS = { gemini: 'Gemini', grok: 'Grok', deepseek: 'DeepSeek', kimi: 'Kimi', glm: 'GLM', qwen: 'Qwen', composer: 'Composer', muse: 'Muse', minimax: 'MiniMax', mistral: 'Mistral', devstral: 'Devstral', codestral: 'Codestral' }
  const worded = rest => rest.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  const modelName = id => {
    let low = String(id ?? '').trim().toLowerCase().split('/').pop() || ''
    if (!low) return '–'
    const turned = /^claude-(\d+)(?:[.-](\d{1,2}))?-(fable|mythos|opus|sonnet|haiku)(?![a-z])(.*)$/.exec(low)
    if (turned) low = 'claude-' + turned[3] + '-' + turned[1] + (turned[2] ? '-' + turned[2] : '') + turned[4]
    const gpt = /^gpt-(\d+(?:\.\d+)?[a-z]?)(?:-(.+))?$/.exec(low)
    if (gpt) return 'GPT-' + gpt[1] + (gpt[2] ? ' ' + worded(gpt[2]) : '')
    const other = /^([a-z]+)-(.+)$/.exec(low)
    if (other && MAKERS[other[1]]) return MAKERS[other[1]] + ' ' + worded(other[2])
    const m = /(fable|mythos|opus|sonnet|haiku)(?:-(\d+)(?:[-.](\d{1,2}))?(?!\d))?/.exec(low)
    return m ? m[1][0].toUpperCase() + m[1].slice(1) + (m[2] ? ' ' + m[2] + (m[3] ? '.' + m[3] : '') : '') : String(id)
  }
  // One colour for each family of models, the same as Stats in Codopus (apps/web/src/codopus/pages/more/modelColors.ts there)
  const COLORS = [[/opus/, '#8a63f0'], [/sonnet/, '#2fa39a'], [/haiku/, '#e0a43a'], [/fable|mythos/, '#d0479a'], [/gpt|codex|\bo[1-9]\b/, '#3e9e62'], [/gemini/, '#4c86e8'], [/grok/, '#e0663e']]
  const colorOf = id => (COLORS.find(([re]) => re.test(String(id ?? '').toLowerCase())) || [0, '#9a9aa3'])[1]
  const dot = id => `<i class="lb-dot" style="background:${colorOf(id)}"></i>`
  const ago = iso => {
    const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
    if (!isFinite(s)) return ''
    return s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'
  }
  const FISH = '<svg class="lb-fish" viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 12C4 7.8 7.6 6 11 6c3.2 0 5.6 1.9 7 4l3.6-3c.6-.5 1.4 0 1.4.7v8.6c0 .7-.8 1.2-1.4.7L18 14c-1.4 2.1-3.8 4-7 4-3.4 0-7-1.8-9.5-6z" fill="currentColor"/><circle cx="7" cy="11" r="1.4" fill="var(--ground)"/></svg>'

  // ---- the timeline: a row for each task and helper at work at once, quiet gaps over half an hour squeezed to a narrow break.
  // It never names a task: the board is sent stretches and their models only ----
  const MIN = 60000, BREAK = 30 * MIN
  const rangeFrom = (rg, now) => rg === 'today' ? new Date(new Date(now).setHours(0, 0, 0, 0)).getTime() : rg === 'd7' ? now - 7 * 864e5 : rg === 'd30' ? now - 30 * 864e5 : 0
  const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const timelineHtml = (line, rg) => {
    if (!line || !Array.isArray(line.pieces)) return ''
    const base = Number(line.base) || 0, from = rangeFrom(rg, Date.now()), models = Array.isArray(line.models) ? line.models : []
    // Each task's stretches in this range, as times
    const pieces = line.pieces.map(bars => (Array.isArray(bars) ? bars : []).map(b => {
      const a = base + (Number(b[0]) || 0) * MIN
      return { a: Math.max(a, from), z: a + Math.max(1, Number(b[1]) || 1) * MIN, m: String(models[Number(b[2])] ?? '') }
    }).filter(b => b.z > b.a)).filter(bars => bars.length)
    if (!pieces.length) return ''
    // Rows: each task or helper in the first row free by its start, so the rows count those at work at once
    const ends = [], lane = pieces.map(bars => {
      const a = bars[0].a, i = ends.findIndex(end => end <= a), at = i < 0 ? ends.length : i
      ends[at] = bars[bars.length - 1].z
      return at
    })
    // The axis: busy stretches joined across gaps under half an hour, each gap over it a narrow break
    const spans = pieces.flat().map(b => [b.a, b.z]).sort((x, y) => x[0] - y[0])
    const busy = []
    for (const [a, z] of spans) { const last = busy[busy.length - 1]; if (last && a <= last[1] + BREAK) last[1] = Math.max(last[1], z); else busy.push([a, z]) }
    const W = 1000, gap = busy.length > 1 ? Math.min(14, (W * 0.25) / (busy.length - 1)) : 0, room = W - gap * (busy.length - 1)
    const total = busy.reduce((n, [a, z]) => n + (z - a), 0) || 1
    let x = 0
    const parts = busy.map(([a, z]) => { const p = { a, z, x, w: (z - a) / total * room }; x += p.w + gap; return p })
    const at = t => { const p = parts.find(p => p.z >= t) || parts[parts.length - 1]; return p.x + (Math.min(Math.max(t, p.a), p.z) - p.a) * (p.w / Math.max(1, p.z - p.a)) }
    const rows = ends.length, step = Math.min(11, 120 / rows), tall = step * 0.73, H = Math.ceil(rows * step) + 10
    const bars = pieces.flatMap((bs, i) => bs.map(b => {
      const bx = at(b.a), bw = Math.max(1.5, at(b.z) - bx)
      return `<rect x="${bx.toFixed(1)}" y="${(lane[i] * step).toFixed(1)}" width="${bw.toFixed(1)}" height="${tall.toFixed(1)}" fill="${colorOf(b.m)}"><title>${b.m ? esc(modelName(b.m)) + ' · ' : ''}${when(b.a)} to ${when(b.z)} · ${hours(b.z - b.a)}</title></rect>`
    })).join('')
    const used = [...new Set(pieces.flat().map(b => b.m).filter(Boolean))]
    const ticks = gap >= 3 && parts.length <= 12 ? parts.slice(1).map(p => `<path d="M${(p.x - gap / 2).toFixed(1)} ${H - 7}v6" stroke="currentColor" stroke-dasharray="2 2"/>`).join('') : ''
    return `<section class="lb-block lb-line" title="Tasks at work, up to ${rows} at once">
<svg class="lb-timeline" viewBox="0 0 ${W} ${H}" style="height:${H}px" preserveAspectRatio="none" role="img" aria-label="${pieces.length} tasks and helpers on a timeline">${bars}${ticks}</svg>
<div class="lb-line-axis soft"><span>${when(parts[0].a)}</span><span>${when(parts[parts.length - 1].z)}</span></div>${used.length ? `<ul class="lb-line-legend">${used.map(m => `<li class="lb-model">${dot(m)}${esc(modelName(m))}</li>`).join('')}</ul>` : ''}</section>`
  }

  // ---- the data: Supabase, or a small fake set on this computer with ?mock=1 ----
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  const mock = local && q.get('mock') ? q.get('mock') : ''
  const rpc = async (fn, args) => {
    const res = await fetch(LB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: LB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
    if (!res.ok) throw new Error(fn + ' ' + res.status)
    return res.json()
  }
  const call = (fn, args) => mock ? fake(fn, args) : rpc(fn, args)

  // ---- tanks: the board and a person come with their tank where its owner shows it (`tank`: level, stage by number, size, fish).
  // A board from before it said so (no `tank` key) falls back to tank_public_list, which has no fish. A visit (?tank=<name>) shows
  // the app's own tank in the page instead of the board (tank.js, loaded when needed) ----
  const TANK_VIEW = { bowl: [237.7, 144, 724.6, 432, 352], small: [236, 140, 728, 434, 335], medium: [122, 56, 956, 570, 326], large: [34, 0, 1132, 675, 316], reef: [34, 0, 1132, 675, 313], lagoon: [34, 0, 1132, 675, 302], trench: [34, 0, 1132, 675, 288] }
  const STAGE_NAMES = ['Hatchling', 'Little one', 'Kid', 'Teen', 'Grown-up', 'Senior', 'Elder', 'Ancient', 'Leviathan', 'Kraken']
  const STAGE_FROM = [1, 5, 10, 20, 30, 45, 60, 75, 90, 100]
  const STAGE_SCALE = [0.45, 0.68, 0.8, 0.95, 1.07, 1.22, 1.34, 1.44, 1.54, 1.6]
  // A name as the page shows it: the board's own masked `shown` (slurs as *), the account's name only in links and lookups
  const shownOf = x => x && typeof x.shown === 'string' && x.shown ? x.shown : String((x && x.name) || '')
  // A tank as the page draws it: {name, shown, level, no (its stage, 1 to 10), tank (its size), fish (null when not known)}
  const tankOf = (name, t, shown) => {
    if (!t || typeof t !== 'object') return null
    const level = Math.max(1, Math.floor(Number(t.level) || 1))
    const byName = typeof t.stage === 'string' ? STAGE_NAMES.findIndex(n => n.toLowerCase() === t.stage.toLowerCase()) + 1 : 0
    const no = Number.isInteger(t.stage) && t.stage >= 1 && t.stage <= 10 ? t.stage : byName || Math.max(1, STAGE_FROM.filter(l => level >= l).length)
    const size = t.size ?? t.tank
    return { name, shown: shown || name, level, no, tank: TANK_VIEW[size] ? size : 'small', fish: Number.isFinite(Number(t.fish)) && t.fish !== null ? Math.max(0, Math.floor(Number(t.fish))) : null }
  }
  let listed = new Map(), listedAt = 0, tankScript = null
  const loadList = async () => {
    listedAt = Date.now()
    try {
      const rows = await call('tank_public_list', {})
      const next = new Map((Array.isArray(rows) ? rows : []).filter(r => r && typeof r.name === 'string' && r.name).map(r => [r.name, tankOf(r.name, r, shownOf(r))]))
      const same = JSON.stringify([...next.values()]) === JSON.stringify([...listed.values()])
      listed = next
      if (!same && had) repaint()
    } catch {}
  }
  // A row's or a person's tank: theirs when the board says, else from the list
  const tankFor = x => x && 'tank' in x ? tankOf(x.name, x.tank, shownOf(x)) : listed.get(x && x.name) || null
  const badge = t => '/tank-art/ui/badge-' + String(t.no).padStart(2, '0') + '-' + STAGE_NAMES[t.no - 1].toLowerCase().replace(/[^a-z]+/g, '-') + '.svg'
  const pc = v => (+v.toFixed(3)) + '%'
  // A still picture of a tank: its art by day, cut to the part the app shows, with Codopus at his stage's size in the middle of the
  // water. zoom > 1 looks closer, about him; grow draws him larger than life, to be seen in a small picture
  const thumb = (t, cls = '', zoom = 1, grow = 1.2) => {
    const v = TANK_VIEW[t.tank], n = t.no, mid = v[4]
    const w = v[2] / zoom, h = v[3] / zoom
    const x = Math.min(Math.max(600 - w / 2, v[0]), v[0] + v[2] - w), y = Math.min(Math.max(mid - h * 0.5, v[1]), v[1] + v[3] - h)
    const fh = 150 * STAGE_SCALE[n - 1] * grow, fw = fh * 128 / 136
    return `<span class="lb-thumb${cls}" aria-hidden="true"><img class="lb-thumb-tank" src="/tank-art/tanks/${t.tank}-day.svg" alt="" loading="lazy" decoding="async" style="left:${pc(-x / w * 100)};top:${pc(-y / h * 100)};width:${pc(1200 / w * 100)};height:${pc(675 / h * 100)}"><img class="lb-thumb-codo" src="/tank-art/codopus/${n === 1 ? 'hatchling' : 'idle'}.svg" alt="" loading="lazy" decoding="async" style="left:${pc((600 - fw / 2 - x) / w * 100)};top:${pc((mid - fh * 0.55 - y) / h * 100)};height:${pc(fh / h * 100)}"></span>`
  }
  const fishWord = n => n === 1 ? '1 fish' : count(n) + ' fish'
  const card = t => `<a class="lb-card" href="${esc(withTank(t.name))}" data-tank="${esc(t.name)}" aria-label="Visit ${esc(t.shown)}'s tank" title="Visit tank">${thumb(t, '', 1, 1.5).replace('</span>', '<span class="lb-live" aria-hidden="true"></span></span>')}</a>`
  const tankParam = () => new URLSearchParams(location.search).get('tank') || ''
  const withTank = name => {
    const u = new URLSearchParams(location.search)
    name ? u.set('tank', name) : u.delete('tank')
    const s = u.toString()
    return location.pathname + (s ? '?' + s : '') + location.hash
  }

  // ---- a visit: the tank in the page, the board hidden under it until the visitor goes back ----
  const visitEl = $('#lb-visit'), boardParts = ['.lb-head', '.lb-bar', '#lb-view', '#join'].map(s => $(s))
  let visiting = ''
  const loadScript = () => new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/tank.js'; s.onload = ok; s.onerror = () => { tankScript = null; no() }; document.head.appendChild(s) })
  const openTank = name => {
    visiting = name
    boardParts.forEach(e => { e.hidden = true })
    visitEl.hidden = false
    document.title = 'Tank · Codopus'
    window.scrollTo(0, 0)
    tankScript = tankScript || loadScript()
    tankScript.then(() => window.CodopusTank.show(visitEl, name, call, withTank('')).then(r => {
      if (r && visiting === name) document.title = r.title + ' · Codopus'
    })).catch(() => { visitEl.innerHTML = `<p class="lb-back"><a href="${esc(withTank(''))}" data-tv-back>Leaderboard</a></p><p class="soft">Couldn't open the tank. Try again in a moment.</p>` })
  }
  const closeTank = () => {
    if (!visiting) return
    visiting = ''
    if (window.CodopusTank) window.CodopusTank.close()
    visitEl.hidden = true; visitEl.innerHTML = ''
    boardParts.forEach(e => { e.hidden = false })
    shown = ''
    if (had) repaint(); else document.title = BOARD_TITLE
  }
  visitEl.addEventListener('click', e => {
    const a = e.target.closest('a[data-tv-back]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    // back to the board it came from, else to the board's own address
    if (history.state && history.state.tank) history.back(); else { history.replaceState(null, '', withTank('')); closeTank() }
  })
  window.addEventListener('popstate', () => {
    const name = tankParam()
    if (name) { if (name !== visiting) openTank(name) } else closeTank()
  })

  // ---- the page ----
  const view = $('#lb-view'), status = $('#lb-status'), title = $('#lb-title'), sortEl = $('#lb-sort')
  let shown = '', stamp = '', failed = false, last = 0, busy = false, lastP = null, had = false, lastRows = []
  const repaint = () => paint(who ? person(lastP) : board(lastRows))

  const paintStatus = () => {
    status.textContent = failed ? 'Couldn\'t reach the leaderboard. Trying again in 30 seconds.' : stamp ? 'Updated ' + ago(stamp) : ''
    status.classList.toggle('is-trouble', failed)
  }
  const paint = html => {
    if (html === shown) return
    stopCards(); view.innerHTML = html; shown = html; liveCards(view)
  }

  // A person's tank card comes alive (the app's scene, small) once it is on screen and the page is idle. The scene stops itself
  // off screen; a card painted over is taken down
  let live = [], drawn = 0
  const stopCards = () => { live.forEach(l => { l.io.disconnect(); l.down.then(d => d && d()) }); live = [] }
  const liveCards = root => {
    if (!('IntersectionObserver' in window)) return
    root.querySelectorAll('.lb-card .lb-live').forEach(el => {
      const name = el.closest('[data-tank]').dataset.tank, ids = (++drawn % 50 + 1) * 10000
      const l = { el, down: Promise.resolve(null) }
      l.io = new IntersectionObserver(es => {
        if (!es.some(e => e.isIntersecting)) return
        l.io.disconnect()
        const go = () => { tankScript = tankScript || loadScript(); l.down = tankScript.then(() => window.CodopusTank.mini(el, name, call, ids)).catch(() => null) }
        'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 300)
      }, { rootMargin: '120px' })
      l.io.observe(el)
      live.push(l)
    })
  }
  const paintSwitches = () => {
    document.querySelectorAll('#lb-range button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.range === range)))
    sortEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)))
    sortEl.hidden = !!who
  }

  // Codopus at his stage by a name, and his level after it; room kept where no tank shows
  const stage = t => t
    ? `<img class="lb-stage" src="${badge(t)}" alt="" width="36" height="36" loading="lazy" title="${esc(STAGE_NAMES[t.no - 1])}">`
    : '<span class="lb-stage" aria-hidden="true"></span>'

  const board = rows => {
    title.textContent = 'Leaderboard'
    document.title = BOARD_TITLE
    if (!rows.length) return `<div class="lb-empty"><h2>Nobody has joined yet</h2></div>`
    const total = rows[0].total || rows.length
    const th = (key, label, tip, cls = '') => `<th class="num${cls}${sort === key ? ' is-on' : ''}" title="${tip}"${sort === key ? ' aria-sort="descending"' : ''}>${label}</th>`
    const body = rows.map(r => {
      const f = r.f || {}, t = tankFor(r)
      const name = r.is_public ? `<a href="${esc(personLink(r.name))}">${esc(shownOf(r))}</a>` : `<span title="Keeps their page private">${esc(shownOf(r))}</span>`
      const tank = t
        ? `<a class="lb-tank" href="${esc(withTank(r.name))}" data-tank="${esc(r.name)}" aria-label="Visit ${esc(shownOf(r))}'s tank${t.fish === null ? '' : ', ' + fishWord(t.fish)}" title="Visit tank">${thumb(t, ' is-row', 2.2, 1.6)}${t.fish === null ? '' : `<span class="lb-fishes">${FISH}${count(t.fish)}</span>`}</a>`
        : '<span class="lb-none">–</span>'
      return `<tr><td class="lb-rank">${r.rank}</td><td class="lb-who"><span class="lb-who-in">${stage(t)}<span class="lb-name">${name}</span>${t ? `<span class="lb-lv" title="Codopus's level">Lv ${t.level}</span>` : ''}</span></td><td class="num${sort === 'work' ? ' is-on' : ''}">${cell(f.work)}</td><td class="num lb-c-clock${sort === 'clock' ? ' is-on' : ''}">${cell(f.clock)}</td><td class="num lb-c-eff${sort === 'efficiency' ? ' is-on' : ''}">${times(f)}</td><td class="lb-c-use lb-c-models">${r.is_public ? modelsCell(f.models) : '–'}</td><td class="num lb-c-use${sort === 'tokens' ? ' is-on' : ''}">${r.is_public ? tokens(f.tokens) : '–'}</td><td class="num lb-c-use${sort === 'cost' ? ' is-on' : ''}">${r.is_public ? money(f.cost) : '–'}</td><td class="num lb-tank-cell${sort === 'tank' ? ' is-on' : ''}">${tank}</td></tr>`
    }).join('')
    return `<div class="lb-scroll"><table class="lb-table${sort === 'efficiency' ? ' by-efficiency' : ''}"><thead><tr><th class="lb-rank-h">#</th><th>Name</th>${th('work', 'AI time', AI_TIP)}${th('clock', 'Real time', REAL_TIP, ' lb-c-clock')}${th('efficiency', 'Efficiency', EFF_TIP, ' lb-c-eff')}<th class="lb-c-use" title="${MODEL_TIP}">Models</th>${th('tokens', 'Tokens', 'Every token their models read and wrote. Shown only when they share their stats', ' lb-c-use')}${th('cost', 'API cost', COST_TIP, ' lb-c-use')}${th('tank', 'Tank', 'Their fish. Press a tank to visit')}</tr></thead><tbody>${body}</tbody></table></div>
<p class="lb-count note">${total === 1 ? '1 person' : count(total) + ' people'}</p>`
  }

  // Every model of a row, most tokens first, each with its tokens and cost when pointed at
  const modelList = list => (Array.isArray(list) ? list : []).filter(m => Array.isArray(m) && typeof m[0] === 'string').slice().sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0))
  const modelsCell = list => {
    const all = modelList(list)
    if (!all.length) return '–'
    const one = ([id, t, c]) => `<span class="lb-model" title="${esc(modelName(id) + ' · ' + tokens(Number(t)) + ' tokens · ' + money(Number(c)))}">${dot(id)}${esc(modelName(id))}</span>`
    return all.map(one).join(' ')
  }
  // A person's tokens, models and work, only when they share their stats: the board sends none of it otherwise. Never a task's name
  const usage = (p, s) => {
    if (!p.is_public) return ''
    const models = modelList(s.models)
    const parts = [['read', 'Cache reads', s.read], ['write', 'Cache writes', s.write], ['input', 'Fresh input', s.input], ['output', 'Output', s.output]]
    const all = has(s.tokens) ? s.tokens : parts.reduce((n, [, , v]) => n + (has(v) ? v : 0), 0)
    if (!all && !models.length) return `<p class="lb-usage-none note">No tokens or models sent for ${RANGES[range].toLowerCase()}.</p>`
    const bar = `<div class="lb-stack" role="img" aria-label="${parts.map(([, l, v]) => l + ' ' + pct(has(v) ? v : 0, all)).join(', ')}">${parts.map(([k, , v]) => all && has(v) ? `<i class="lb-${k}" style="width:${(v / all * 100).toFixed(2)}%"></i>` : '').join('')}</div>`
    const legend = `<ul class="lb-legend">${parts.map(([k, l, v]) => `<li><i class="lb-${k}"></i><span>${l}</span><b>${pct(has(v) ? v : 0, all)}</b><span class="soft">${tokens(v)}</span></li>`).join('')}</ul>`
    const modelRows = models.length
      ? `<table class="lb-models"><thead><tr><th>Model</th><th class="num">Tokens</th><th class="num">API cost</th></tr></thead><tbody>${models.map(([id, t, c]) => `<tr><td><span class="lb-model">${dot(id)}${esc(modelName(id))}</span></td><td class="num">${tokens(Number(t))}</td><td class="num">${money(Number(c))}</td></tr>`).join('')}</tbody></table>`
      : '<p class="soft">No models sent for this range.</p>'
    const work = `<dl class="lb-work">${[
      ['Tasks done', count(s.tasks)], ['Messages', count(s.messages)], ['To-dos done', count(s.todos)], ['Workflows', count(s.flows)],
      ['Most at work at once', count(s.most)], ['Average time per task', s.tasks ? hours(s.per_task) : '–'],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`
    return `<div class="lb-blocks">
<section class="lb-block"><h2>Tokens <span class="lb-block-sum">${tokens(all)} · <span title="${COST_TIP}">${money(s.cost)}</span></span></h2>${bar}${legend}</section>
<section class="lb-block"><h2>Models</h2>${modelRows}</section>
<section class="lb-block"><h2>Work</h2>${work}</section>
</div>`
  }

  const person = p => {
    if (!p) {
      title.textContent = who
      document.title = BOARD_TITLE
      return `<div class="lb-empty"><h2>Nobody here is called ${esc(who)}</h2><p><a href="${esc(boardLink())}">Leaderboard</a></p></div>`
    }
    title.textContent = shownOf(p)
    document.title = shownOf(p) + ' · ' + BOARD_TITLE
    const s = (p.stats || {})[range] || {}, r = (p.ranks || {})[range], t = tankFor(p)
    const tile = (label, value, tip) => `<li title="${tip}"><span class="lb-label">${label}</span><b>${value}</b></li>`
    const tankTile = t ? `<li class="lb-me-tank">${card(t)}<div><span class="lb-label">Tank</span><b><img src="${badge(t)}" alt="" width="30" height="30">Lv ${t.level}</b>${t.fish === null ? '' : `<span class="lb-fishes">${FISH}${fishWord(t.fish)}</span>`}</div></li>` : ''
    return `<p class="lb-rankline" title="By AI time">${r ? '#' + r + ' of ' + count(p.total) : 'Not ranked'} · ${RANGES[range]}</p>
<ul class="lb-tiles${t ? ' has-tank' : ''}">${tile('AI time', hours(s.work), AI_TIP)}${tile('Real time', hours(s.clock), REAL_TIP)}${tile('Efficiency', times(s), EFF_TIP)}${tankTile}</ul>
${usage(p, s)}${timelineHtml(p.timeline, range)}<p class="lb-back"><a href="${esc(boardLink())}">← Leaderboard</a></p>`
  }

  const load = async () => {
    if (busy) return
    busy = true; last = Date.now()
    let old = false
    try {
      if (who) {
        const p = await call('lb_person', { p_name: who })
        lastP = p; had = true; old = !!p && !('tank' in p); paint(person(p)); stamp = p ? p.updated_at : ''
      } else {
        const rows = await call('lb_board', { p_range: range, p_sort: sort })
        lastRows = rows || []; had = true; old = lastRows.length > 0 && !('tank' in lastRows[0])
        paint(board(lastRows))
        stamp = lastRows.reduce((m, r) => !m || Date.parse(r.updated_at) > Date.parse(m) ? r.updated_at : m, '')
      }
      failed = false
    } catch { failed = true }
    busy = false; view.classList.remove('is-loading'); paintStatus()
    if (old && Date.now() - listedAt > 300000) loadList()
  }

  const keep = () => {
    const u = new URLSearchParams(location.search)
    range === 'd7' ? u.delete('range') : u.set('range', range)
    sort === 'work' || who ? u.delete('sort') : u.set('sort', sort)
    const s = u.toString()
    history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash)
  }

  $('#lb-range').addEventListener('click', e => {
    const b = e.target.closest('button[data-range]')
    if (!b || b.dataset.range === range) return
    range = b.dataset.range; keep(); paintSwitches()
    if (who) { if (had) paint(person(lastP)); return } // a person's ranges all come in one answer
    view.classList.add('is-loading'); load()
  })
  sortEl.addEventListener('click', e => {
    const b = e.target.closest('button[data-sort]')
    if (!b || b.dataset.sort === sort) return
    sort = b.dataset.sort; keep(); paintSwitches(); view.classList.add('is-loading'); load()
  })
  $('#lb').addEventListener('click', e => {
    const a = e.target.closest('a[data-tank]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    history.pushState({ tank: a.dataset.tank }, '', withTank(a.dataset.tank))
    openTank(a.dataset.tank)
  })
  window.addEventListener('online', () => load())

  paintSwitches(); load()
  if (tankParam()) openTank(tankParam()) // a link straight to a tank
  setInterval(() => { if (document.visibilityState === 'visible') load() }, EVERY)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last >= EVERY) load() })
  setInterval(() => { if (document.visibilityState === 'visible') paintStatus() }, 1000)

  // ---- the fake set, only on this computer with ?mock=1 (?mock=empty, ?mock=fail; &night=1 shows the tanks by night) ----
  function fakeTanks() {
    const hour = 3600000
    const fish = list => list.map(([species, golden, growth]) => ({ species, golden: !!golden, grown: growth === undefined, growth: growth === undefined ? 1 : growth, hungry: false }))
    return mock === 'empty' ? {} : {
      dima: { level: 23, stage: 'Teen', tank: 'medium', wearing: { hat: 'party_hat', glasses: 'round_glasses', neck: null, held: null, effect: null },
        decorations: ['tall_seaweed', 'rock_arch', 'brain_coral', 'treasure_chest', 'starfish', 'pebble_pile', 'bubble_stone', 'fan_coral'],
        decor_at: { rock_arch: { x: 0.16, depth: 0.2 }, tall_seaweed: { x: 0.04, depth: 0.1 }, treasure_chest: { x: 0.78, depth: 0.7 }, bubble_stone: { x: 0.6, depth: 0.4 } },
        fish: fish([['kernel_koi'], ['cache_clownfish'], ['pixel_tetra', true], ['pixel_tetra'], ['byte_minnow', false, 0.4], ['regex_eel'], ['lambda_angelfish'], ['promise_betta'], ['null_guppy', false, 0.7]]),
        cove: { size: 'small', fits: true, pairs: 1, eggs: [{ rarity: 'rare', golden: false }] }, level_up_at: new Date(Date.now() - 2 * hour).toISOString() },
      mira_k: { level: 47, stage: 'Senior', tank: 'reef', wearing: { hat: 'captains_hat', glasses: null, neck: 'scarf', held: null, effect: null },
        decorations: ['shipwreck', 'git_branch_coral', 'cable_kelp', 'sea_anemone', 'lantern', 'anchor', 'tube_coral', 'seaweed_bunch', 'small_rock', 'shells_and_sand_dollar', 'branch_coral', 'sea_grass'],
        decor_at: {},
        fish: fish([['firewall_arowana'], ['hotfix_lionfish', true], ['async_betta'], ['merge_carp'], ['kernel_koi'], ['cache_clownfish'], ['cache_clownfish'], ['regex_eel'], ['lint_puffer'], ['zero_day_dragonfish'], ['pixel_tetra'], ['pixel_tetra'], ['byte_minnow'], ['byte_minnow'], ['null_guppy'], ['lambda_angelfish', false, 0.5]]),
        cove: null, level_up_at: null },
      jonas: { level: 3, stage: 'Hatchling', tank: 'bowl', wearing: {}, decorations: ['pebble_pile', 'starfish'], decor_at: {},
        fish: fish([['byte_minnow', false, 0.3], ['pixel_tetra']]), cove: null, level_up_at: null },
      noor: { level: 11, stage: 'Kid', tank: 'small', wearing: { hat: null, glasses: 'round_glasses', neck: null, held: null, effect: null }, decorations: ['tall_seaweed', 'starfish', 'pebble_pile'], decor_at: {},
        fish: fish([['pixel_tetra'], ['byte_minnow'], ['null_guppy'], ['cache_clownfish', false, 0.6]]), cove: null, level_up_at: null },
    }
  }
  function fake(fn, args) {
    if (mock === 'fail') return Promise.reject(new Error('mock'))
    const H = 3600000, now = Date.now(), tanks = fakeTanks()
    if (fn === 'tank_public_list') return Promise.resolve(Object.entries(tanks).map(([name, t]) => ({ name, level: t.level, stage: t.stage, tank: t.tank })))
    if (fn === 'tank_public') { const t = tanks[args.p_name]; return Promise.resolve(t ? Object.assign({ name: args.p_name, night: q.get('night') === '1', hatch_day: false }, t) : null) }
    const tankRow = name => { const t = tanks[name]; return t ? { level: t.level, stage: STAGE_NAMES.indexOf(t.stage) + 1, size: t.tank, fish: t.fish.length } : null }
    const people = mock === 'empty' ? [] : [
      ['dima', true, 412, 96, 3.4], ['mira_k', true, 388, 141, 2.6], ['octavia', false, 301, 52, 1.8],
      ['jonas', true, 260, 118, 4.1], ['sam-builds', true, 233, 30, 1.3], ['lena', false, 190, 77, 2.2],
      ['k.tanaka', true, 151, 64, 12.5], ['ravi', true, 122, 12, 1.1], ['noor', true, 96, 88, 2.9],
      ['paulo', false, 61, 20, 0], ['wen', true, 33, 9, 1.6], ['ada', true, 12, 4, 5.2],
    ].map(([name, pub, w, k, e], i) => ({ name, pub, w, k, e, at: new Date(now - (i * 7 + 12) * 1000).toISOString() }))
    const scale = { today: 0.05, d7: 0.3, d30: 0.8, all: 1 }
    const stats = (p, rg) => {
      const x = scale[rg] * (p.name === 'mira_k' && rg === 'today' ? 1.6 : 1)
      const s = { work: p.w * H * x, clock: p.e ? p.w * H * x / p.e : 0, talk: p.k * H * x }
      if (!p.pub) return s // as the board sends a private person: their times alone
      if (p.name === 'ada') return Object.assign(s, { tokens: 0, cost: 0, tasks: 3, messages: 11, models: [] }) // an older Codopus that sent no usage
      const t = p.w * 2.1e6 * x
      return Object.assign(s, { tokens: t, read: t * 0.91, write: t * 0.05, input: t * 0.01, output: t * 0.03, cost: t / 1e6 * 1.9, tasks: Math.round(p.w * 5 * x), messages: Math.round(p.k * 12 * x),
        todos: Math.round(p.w * 15 * x), flows: Math.round(p.w * 0.4 * x), most: 9, per_task: H * 0.4,
        models: [['claude-opus-5-5', t * 0.6, t / 1e6 * 1.33], ['gpt-5.5-codex', t * 0.18, t / 1e6 * 0.27], ['claude-sonnet-5-5', t * 0.12, t / 1e6 * 0.15], ['gemini-3-pro', t * 0.1, t / 1e6 * 0.15]] })
    }
    const fakeLine = () => {
      const base = Math.floor((now - 23 * 864e5) / 6e4) * 6e4, pieces = []
      for (let i = 0; i < 260; i++) { const a = Math.floor(i / 260 * 23 * 1440) + (i % 7) * 9; pieces.push([[a, 5 + (i * 37) % 70, i % 5 ? 0 : i % 2 ? 1 : 2]].concat(i % 3 ? [] : [[a + 90, 10 + i % 30, 3]])) }
      return { base, models: ['claude-opus-5-5', 'gpt-5.5-codex', 'claude-sonnet-5-5', 'gemini-3-pro'], pieces }
    }
    const key = { work: (s) => s.work, clock: (s) => s.clock, efficiency: (s) => s.clock ? s.work / s.clock : 0, tokens: s => s.tokens || 0, cost: s => s.cost || 0, tank: (s, p) => tanks[p.name] ? tanks[p.name].level * 1e12 + s.work : s.work }
    const ranked = (rg, by) => people.map(p => ({ p, s: stats(p, rg) })).sort((a, b) => (key[by] || key.work)(b.s, b.p) - (key[by] || key.work)(a.s, a.p))
    if (fn === 'lb_board') return Promise.resolve(ranked(args.p_range, args.p_sort).slice(0, 10).map(({ p, s }, i) => ({ rank: i + 1, name: p.name, is_public: p.pub, updated_at: p.at, total: people.length, model: p.pub && s.models && s.models.length ? s.models[0][0] : null, f: s, tank: tankRow(p.name) })))
    const p = people.find(p => p.name === args.p_name)
    if (!p) return Promise.resolve(null)
    const ranks = {}, st = {}
    for (const rg of Object.keys(scale)) { ranks[rg] = ranked(rg, 'work').findIndex(x => x.p === p) + 1; st[rg] = stats(p, rg) }
    return Promise.resolve({ name: p.name, is_public: p.pub, joined_at: new Date(now - 40 * 864e5).toISOString(), updated_at: p.at, total: people.length, ranks, stats: st, timeline: p.pub ? fakeLine() : undefined, tank: tankRow(p.name), model: {} })
  }
})()
