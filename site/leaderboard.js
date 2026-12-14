// codopus.ai/leaderboard: the board, and one person's stats at /leaderboard/<name>. Plain script, no build step.
const LB_URL = 'https://wezffxcyofkyhoowwjwi.supabase.co'
const LB_KEY = 'sb_publishable_uUNtBu-IkFqW09L45yy4ig_Ap9KqT-U'

;(() => {
  const $ = s => document.querySelector(s)
  const q = new URLSearchParams(location.search)
  const RANGES = { today: 'Today', d7: '7 days', d30: '30 days', all: 'All time' }
  const SORTS = { work: 'Time of work', clock: 'Time on the clock', efficiency: 'Efficiency', tokens: 'Tokens', cost: 'API cost' }
  const EVERY = 30000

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
  const span = ms => (ms || 0) < 60000 ? Math.round((ms || 0) / 1000) + 's' : hours(ms)
  const tokens = n => {
    n = n || 0
    for (const [v, u] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']]) if (n >= v) { const x = n / v; return (x < 100 ? +x.toFixed(1) : Math.round(x)) + u }
    return String(Math.round(n))
  }
  const money = d => (d || 0) >= 100 ? '$' + Math.round(d).toLocaleString('en-US') : '$' + (d || 0).toFixed(2)
  const eff = f => f && f.clock > 0 ? (f.work / f.clock).toFixed(2) + '×' : '–'
  const pct = (a, b) => b > 0 ? Math.round(a / b * 100) + '%' : '–'
  const count = n => (n || 0).toLocaleString('en-US')
  const ago = iso => {
    const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
    if (!isFinite(s)) return ''
    return s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'
  }
  // the same rule as the app: claude-opus-5-5 is Opus 5.5, gpt-5.5-codex GPT-5.5 Codex, gemini-3-pro Gemini 3 Pro; any other id as sent
  const MAKERS = { gemini: 'Gemini', grok: 'Grok', deepseek: 'DeepSeek', kimi: 'Kimi', glm: 'GLM', qwen: 'Qwen', composer: 'Composer', muse: 'Muse', minimax: 'MiniMax', mistral: 'Mistral', devstral: 'Devstral', codestral: 'Codestral' }
  const worded = rest => rest.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  const modelName = id => {
    let low = String(id ?? '').trim().toLowerCase().split('/').pop() || ''
    const turned = /^claude-(\d+)(?:[.-](\d{1,2}))?-(fable|mythos|opus|sonnet|haiku)(?![a-z])(.*)$/.exec(low)
    if (turned) low = 'claude-' + turned[3] + '-' + turned[1] + (turned[2] ? '-' + turned[2] : '') + turned[4]
    const gpt = /^gpt-(\d+(?:\.\d+)?[a-z]?)(?:-(.+))?$/.exec(low)
    if (gpt) return 'GPT-' + gpt[1] + (gpt[2] ? ' ' + worded(gpt[2]) : '')
    const other = /^([a-z]+)-(.+)$/.exec(low)
    if (other && MAKERS[other[1]]) return MAKERS[other[1]] + ' ' + worded(other[2])
    const m = /(fable|mythos|opus|sonnet|haiku)(?:-(\d+)(?:[-.](\d{1,2}))?(?!\d))?/.exec(low)
    return m ? m[1][0].toUpperCase() + m[1].slice(1) + (m[2] ? ' ' + m[2] + (m[3] ? '.' + m[3] : '') : '') : String(id ?? '')
  }

  // ---- the timeline, as Stats draws it in Codopus: a row for each task and helper at work at once, each stretch in its model's colour, quiet
  // gaps over half an hour squeezed to a narrow break. It never names a task: the board is sent stretches and models only ----
  const COLORS = [[/opus/, '#8A63F0'], [/sonnet/, '#2FA39A'], [/fable|mythos/, '#D0479A'], [/haiku/, '#7F8C9E'], [/gpt|codex/, '#3E9E62'], [/gemini/, '#4C86E8'], [/grok/, '#D9822B']]
  const colorOf = id => (COLORS.find(([re]) => re.test(String(id))) || [0, '#9A9A9A'])[1]
  const MIN = 60000, BREAK = 30 * MIN
  const rangeFrom = (rg, now) => rg === 'today' ? new Date(new Date(now).setHours(0, 0, 0, 0)).getTime() : rg === 'd7' ? now - 7 * 864e5 : rg === 'd30' ? now - 30 * 864e5 : 0
  const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const timelineHtml = (line, rg) => {
    if (!line || !Array.isArray(line.pieces)) return ''
    const base = Number(line.base) || 0, models = Array.isArray(line.models) ? line.models : [], from = rangeFrom(rg, Date.now())
    // Each task's stretches in this range, as times
    const pieces = line.pieces.map(bars => (Array.isArray(bars) ? bars : []).map(b => {
      const a = base + (Number(b[0]) || 0) * MIN
      return { a: Math.max(a, from), z: a + Math.max(1, Number(b[1]) || 1) * MIN, m: String(models[Number(b[2])] ?? '') }
    }).filter(b => b.z > b.a)).filter(bars => bars.length)
    if (!pieces.length) return `<section class="lb-block lb-line"><h2>Timeline</h2><p class="soft">No tasks in this range.</p></section>`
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
    const rows = ends.length, step = Math.min(11, 120 / rows), tall = step * 0.73
    const bars = pieces.flatMap((bs, i) => bs.map(b => {
      const bx = at(b.a), bw = Math.max(1.5, at(b.z) - bx)
      return `<rect x="${bx.toFixed(1)}" y="${(lane[i] * step).toFixed(1)}" width="${bw.toFixed(1)}" height="${tall.toFixed(1)}" fill="${colorOf(b.m)}"><title>${esc(modelName(b.m) || 'Task')} · ${when(b.a)} to ${when(b.z)} · ${hours(b.z - b.a)}</title></rect>`
    })).join('')
    const ticks = gap >= 3 ? parts.slice(1).map(p => `<path d="M${(p.x - gap / 2).toFixed(1)} 122v6" stroke="currentColor" stroke-dasharray="2 2"/>`).join('') : ''
    const used = [...new Set(pieces.flat().map(b => b.m).filter(Boolean))]
    return `<section class="lb-block lb-line"><div class="lb-line-head"><h2>Timeline</h2><span class="soft">Up to ${rows} at work at once</span></div>
<svg class="lb-timeline" viewBox="0 0 ${W} 130" preserveAspectRatio="none" role="img" aria-label="${pieces.length} tasks and helpers on a timeline">${bars}${ticks}</svg>
<div class="lb-line-axis soft"><span>${when(parts[0].a)}</span><span>${when(parts[parts.length - 1].z)}</span></div>
<ul class="lb-line-legend">${used.map(m => `<li><i style="background:${colorOf(m)}"></i>${esc(modelName(m))}</li>`).join('')}</ul></section>`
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

  // ---- public tanks: only the names in tank_public_list (shown by their owner, and not hidden) get anything: a still picture of
  // their tank by their name, and a card above the board. A visit (?tank=<name>) shows the app's own tank in the page instead of
  // the board (tank.js, loaded when needed). Only the two read functions are called; if they fail the board looks as it always has.
  // The list is asked again every five minutes with the board, and when the connection comes back ----
  let tanks = new Map(), tanksRead = false, tanksAt = 0, tankScript = null
  const tankList = rows => new Map((Array.isArray(rows) ? rows : []).filter(r => r && typeof r.name === 'string' && r.name)
    .map(r => [r.name, { name: r.name, level: Math.max(1, Math.floor(Number(r.level) || 1)), stage: String(r.stage || ''), tank: TANK_VIEW[r.tank] ? r.tank : 'small' }]))
  const loadTanks = async () => {
    tanksAt = Date.now()
    try {
      const next = tankList(await call('tank_public_list', {}))
      const same = tanksRead && JSON.stringify([...next.values()]) === JSON.stringify([...tanks.values()])
      tanks = next; tanksRead = true
      if (!same && had) paint(who ? person(lastP) : board(lastRows))
    } catch {}
  }
  window.addEventListener('online', loadTanks)

  // A still picture of a tank: its art by day, cut to the part the app shows, with Codopus at his stage's size in the middle
  // of the water. Each tank's view of the 1200 x 675 art, grown to the small tank's shape as the app does, and its water's middle
  const TANK_VIEW = { bowl: [237.7, 144, 724.6, 432, 352], small: [236, 140, 728, 434, 335], medium: [122, 56, 956, 570, 326], large: [34, 0, 1132, 675, 316], reef: [34, 0, 1132, 675, 313], lagoon: [34, 0, 1132, 675, 302], trench: [34, 0, 1132, 675, 288] }
  const STAGE_NAMES = ['Hatchling', 'Little one', 'Kid', 'Teen', 'Grown-up', 'Senior', 'Elder', 'Ancient', 'Leviathan', 'Kraken']
  const STAGE_FROM = [1, 5, 10, 20, 30, 45, 60, 75, 90, 100]
  const STAGE_SCALE = [0.45, 0.68, 0.8, 0.95, 1.07, 1.22, 1.34, 1.44, 1.54, 1.6]
  const stageNo = t => {
    const i = STAGE_NAMES.findIndex(n => n.toLowerCase() === t.stage.toLowerCase())
    return i >= 0 ? i + 1 : Math.max(1, STAGE_FROM.filter(l => t.level >= l).length)
  }
  const badge = t => { const n = stageNo(t); return '/tank-art/ui/badge-' + String(n).padStart(2, '0') + '-' + STAGE_NAMES[n - 1].toLowerCase().replace(/[^a-z]+/g, '-') + '.svg' }
  const pc = v => (+v.toFixed(3)) + '%'
  // zoom > 1 looks closer, about him (the small one by a name); grow draws him larger than life, to be seen in a small picture
  const thumb = (t, cls = '', zoom = 1, grow = 1.2) => {
    const v = TANK_VIEW[t.tank], n = stageNo(t), mid = v[4]
    const w = v[2] / zoom, h = v[3] / zoom
    const x = Math.min(Math.max(600 - w / 2, v[0]), v[0] + v[2] - w), y = Math.min(Math.max(mid - h * 0.5, v[1]), v[1] + v[3] - h)
    const fh = 150 * STAGE_SCALE[n - 1] * grow, fw = fh * 128 / 136
    return `<span class="lb-thumb${cls}" aria-hidden="true"><img class="lb-thumb-tank" src="/tank-art/tanks/${t.tank}-day.svg" alt="" loading="lazy" decoding="async" style="left:${pc(-x / w * 100)};top:${pc(-y / h * 100)};width:${pc(1200 / w * 100)};height:${pc(675 / h * 100)}"><img class="lb-thumb-codo" src="/tank-art/codopus/${n === 1 ? 'hatchling' : 'idle'}.svg" alt="" loading="lazy" decoding="async" style="left:${pc((600 - fw / 2 - x) / w * 100)};top:${pc((mid - fh * 0.55 - y) / h * 100)};height:${pc(fh / h * 100)}"></span>`
  }
  const card = t => `<li><a class="lb-card" href="${esc(withTank(t.name))}" data-tank="${esc(t.name)}" aria-label="Visit ${esc(t.name)}'s tank: level ${t.level}">${thumb(t, '', 1, 1.5).replace('</span>', '<span class="lb-live" aria-hidden="true"></span></span>')}<span class="lb-card-foot"><img src="${badge(t)}" alt="" loading="lazy" width="28" height="28"><b>${esc(t.name)}</b><span class="lb-lv">Lv ${t.level}</span></span></a></li>`
  // The tanks one can visit, above the board; while nobody shows one, a quiet word that they come here
  const tankStrip = () => {
    if (!tanksRead) return ''
    if (!tanks.size) return `<section class="lb-tanks is-none" aria-label="Tanks"><span class="lb-none-art" aria-hidden="true"><img src="/tank-art/tanks/bowl-day.svg" alt="" loading="lazy"></span><div><h2>No tanks to visit yet</h2><p class="note">Tanks shown from Codopus come here.</p></div></section>`
    return `<section class="lb-tanks" aria-labelledby="lb-tanks-h"><h2 id="lb-tanks-h">Visit a tank</h2><ul class="lb-cards">${[...tanks.values()].map(card).join('')}</ul></section>`
  }
  const tankParam = () => new URLSearchParams(location.search).get('tank') || ''
  const withTank = name => {
    const u = new URLSearchParams(location.search)
    name ? u.set('tank', name) : u.delete('tank')
    const s = u.toString()
    return location.pathname + (s ? '?' + s : '') + location.hash
  }

  // ---- a visit: the tank in the page, the board hidden under it until the visitor goes back ----
  const visitEl = $('#lb-visit'), tanksEl = $('#lb-tanks'), boardParts = ['.lb-head', '#lb-tanks', '.lb-bar', '#lb-view', '#join'].map(s => $(s))
  let visiting = ''
  const loadScript = () => new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/tank.js'; s.onload = ok; s.onerror = () => { tankScript = null; no() }; document.head.appendChild(s) })
  const openTank = name => {
    visiting = name
    boardParts.forEach(e => { e.hidden = true })
    visitEl.hidden = false
    document.title = name + '\'s tank · Codopus'
    window.scrollTo(0, 0)
    tankScript = tankScript || loadScript()
    tankScript.then(() => window.CodopusTank.show(visitEl, name, call, withTank('')).then(r => {
      if (r && visiting === name) document.title = r.title + ' · Codopus'
    })).catch(() => { visitEl.innerHTML = `<p class="lb-back"><a href="${esc(withTank(''))}" data-tv-back>Back to the leaderboard</a></p><p class="soft">Couldn't open the tank. Try again in a moment.</p>` })
  }
  const closeTank = () => {
    if (!visiting) return
    visiting = ''
    if (window.CodopusTank) window.CodopusTank.close()
    visitEl.hidden = true; visitEl.innerHTML = ''
    boardParts.forEach(e => { e.hidden = false })
    shown = ''
    if (had) paint(who ? person(lastP) : board(lastRows)); else document.title = 'Codopus leaderboard: how long their AI tasks worked'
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
  const view = $('#lb-view'), status = $('#lb-status'), title = $('#lb-title'), lead = $('#lb-lead')
  let shown = '', stamp = '', failed = false, last = 0, busy = false, lastP = null, had = false, lastRows = []

  const paintStatus = () => {
    status.textContent = failed ? 'Couldn\'t reach the leaderboard. Trying again in 30 seconds.' : stamp ? 'Updated ' + ago(stamp) : ''
    status.classList.toggle('is-trouble', failed)
  }
  let strip = null
  const paint = html => {
    if (html !== shown) { view.innerHTML = html; shown = html }
    const next = who ? '' : tankStrip() // the tanks to visit, over the board's range
    if (next !== strip) { stopCards(); tanksEl.innerHTML = next; strip = next; liveCards(tanksEl) }
    if (html !== shownCards) { shownCards = html; liveCards(view) } // a person's own card
  }

  // The first few cards come alive (the app's scene, small) once they are on screen and the page is idle; the rest stay still.
  // Each scene stops itself off screen; a card painted over is taken down
  const LIVE = 4
  let live = [], shownCards = '', drawn = 0
  const stopCards = () => { live.forEach(l => { l.io.disconnect(); l.down.then(d => d && d()) }); live = [] }
  const liveCards = root => {
    if (!('IntersectionObserver' in window)) return
    live = live.filter(l => l.el.isConnected || (l.io.disconnect(), l.down.then(d => d && d()), false))
    root.querySelectorAll('.lb-card .lb-live').forEach(el => {
      if (live.length >= LIVE || live.some(l => l.el === el)) return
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
  const paintRange = () => document.querySelectorAll('#lb-range button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.range === range)))

  const tile = (label, value, note) => `<li><span class="lb-label">${label}</span><b>${value}</b>${note ? `<span class="note">${note}</span>` : ''}</li>`

  const board = rows => {
    title.textContent = 'Leaderboard'
    lead.hidden = false
    document.title = 'Codopus leaderboard: how long their AI tasks worked'
    if (!rows.length) return `<div class="lb-empty"><h2>Nobody has joined yet.</h2><p class="soft">Be the first: <a href="#join">here is how to join</a>.</p></div>`
    const total = rows[0].total || rows.length
    const head = (key, label) => key
      ? `<th class="num" aria-sort="${sort === key ? 'descending' : 'none'}"><button type="button" data-sort="${key}"${sort === key ? ' class="is-on"' : ''}>${label}</button></th>`
      : `<th class="num">${label}</th>`
    const body = rows.map(r => {
      const f = r.f || {}
      const name = r.is_public
        ? `<a href="${esc(personLink(r.name))}">${esc(r.name)}</a>`
        : `${esc(r.name)} <span class="lb-private">private</span>`
      const t = tanks.get(r.name)
      const tank = t ? `<a class="lb-tank" href="${esc(withTank(r.name))}" data-tank="${esc(r.name)}" aria-label="Visit ${esc(r.name)}'s tank, level ${t.level}" title="Visit tank">${thumb(t, ' is-row', 2.2, 1.6)}<span class="lb-lv">Lv ${t.level}</span></a>` : ''
      return `<tr${t ? ' class="has-tank"' : ''}><td class="lb-rank">${r.rank}</td><td class="lb-who">${name}${tank}</td><td class="num">${hours(f.work)}</td><td class="num">${hours(f.clock)}</td><td class="num">${eff(f)}</td><td>${r.model ? esc(modelName(r.model)) : '–'}</td><td class="num">${tokens(f.tokens)}</td><td class="num">${money(f.cost)}</td><td class="num">${count(f.tasks)}</td></tr>`
    }).join('')
    return `<div class="lb-scroll"><table class="lb-table"><thead><tr><th>#</th><th>Username</th>${head('work', 'Time of work')}${head('clock', 'Time on the clock')}${head('efficiency', 'Efficiency')}<th>Favourite model</th>${head('tokens', 'Tokens')}${head('cost', 'API cost')}<th class="num">Tasks done</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="lb-count">${total === 1 ? '1 person' : count(total) + ' people'} on the board</p>
<ul class="lb-notes note"><li>Time of work: how long a person's tasks and their helpers worked, on any model, each added up, over all of their linked Macs and accounts.</li><li>Efficiency: how much work got done for each hour on the clock.</li><li>Favourite model: the model that used the most tokens.</li><li>API cost: what the same use would cost at each model's list prices.</li></ul>`
  }

  const person = p => {
    lead.hidden = true
    if (!p) {
      title.textContent = who
      document.title = 'Codopus leaderboard'
      return `<div class="lb-empty"><h2>Nobody on the board is called ${esc(who)}.</h2><p><a href="${esc(boardLink())}">See the leaderboard</a></p></div>`
    }
    title.textContent = p.name
    document.title = p.name + ' on the Codopus leaderboard'
    const s = (p.stats || {})[range] || {}, r = (p.ranks || {})[range]
    const rank = `<p class="lb-rankline">${r ? '#' + r + ' of ' + count(p.total) : 'Not ranked'} · ${RANGES[range]}${p.accounts > 1 ? ' · ' + count(p.accounts) + ' accounts added up' : ''}</p>`
    const tiles = `<ul class="lb-tiles">${[
      tile('Time of work', hours(s.work)),
      tile('Time on the clock', hours(s.clock)),
      tile('Efficiency', eff(s), 'How much work got done for each hour on the clock.'),
      tile('Favourite model', p.model && p.model[range] ? esc(modelName(p.model[range])) : '–', 'The model that used the most tokens.'),
      tile('API cost', money(s.cost), 'What the same use would cost at each model\'s list prices.'),
      tile('Tasks done', count(s.tasks)),
    ].join('')}</ul>`
    const back = `<p class="lb-back"><a href="${esc(boardLink())}">Back to the leaderboard</a></p>`
    const t = tanks.get(p.name)
    const tankLine = t ? `<ul class="lb-cards lb-cards-one">${card(t)}</ul>` : ''
    if (!p.is_public) return rank + tankLine + tiles + (p.timeline ? timelineHtml(p.timeline, range) : '') + `<p class="lb-private-line soft">${esc(p.name)} keeps the rest of their stats private.</p>` + back
    const all = s.tokens || ((s.read || 0) + (s.write || 0) + (s.input || 0) + (s.output || 0))
    const parts = [['read', 'Cache reads', s.read], ['write', 'Cache writes', s.write], ['input', 'Fresh input', s.input], ['output', 'Output', s.output]]
    const bar = `<div class="lb-stack" role="img" aria-label="${parts.map(([, l, v]) => l + ' ' + pct(v || 0, all)).join(', ')}">${parts.map(([k, , v]) => all && v ? `<i class="lb-${k}" style="width:${(v / all * 100).toFixed(2)}%"></i>` : '').join('')}</div>`
    const legend = `<ul class="lb-legend">${parts.map(([k, l, v]) => `<li><i class="lb-${k}"></i><span>${l}</span><b>${pct(v || 0, all)}</b><span class="soft">${tokens(v)}</span></li>`).join('')}</ul>`
    const models = (s.models || []).slice().sort((a, b) => b[1] - a[1])
    const modelRows = models.length
      ? `<table class="lb-models"><thead><tr><th>Model</th><th class="num">Tokens</th><th class="num">API cost</th></tr></thead><tbody>${models.map(([id, t, c]) => `<tr><td>${esc(modelName(id))}</td><td class="num">${tokens(t)}</td><td class="num">${money(c)}</td></tr>`).join('')}</tbody></table>`
      : `<p class="soft">No models used in this range.</p>`
    const work = `<dl class="lb-work">${[
      ['Messages', count(s.messages)], ['To-dos done', count(s.todos)], ['Workflows', count(s.flows)],
      ['Most at work at once', count(s.most)], ['Average time per task', s.tasks ? span(s.per_task) : '–'],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`
    return rank + tankLine + tiles + timelineHtml(p.timeline, range) + `<div class="lb-blocks">
<section class="lb-block"><h2>Tokens</h2>${bar}${legend}</section>
<section class="lb-block"><h2>Models</h2>${modelRows}</section>
<section class="lb-block"><h2>Work</h2>${work}</section>
</div>` + back
  }

  const load = async () => {
    if (busy) return
    busy = true; last = Date.now()
    try {
      if (who) {
        const p = await call('lb_person', { p_name: who })
        lastP = p; had = true; paint(person(p)); stamp = p ? p.updated_at : ''
      } else {
        const rows = await call('lb_board', { p_range: range, p_sort: sort })
        lastRows = rows || []; had = true
        paint(board(lastRows))
        stamp = (rows || []).reduce((m, r) => !m || Date.parse(r.updated_at) > Date.parse(m) ? r.updated_at : m, '')
      }
      failed = false
    } catch { failed = true }
    busy = false; view.classList.remove('is-loading'); paintStatus()
    if (Date.now() - tanksAt > 300000) loadTanks()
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
    range = b.dataset.range; keep(); paintRange()
    if (who) { if (had) paint(person(lastP)); return } // a person's ranges all come in one answer
    view.classList.add('is-loading'); load()
  })
  $('#lb').addEventListener('click', e => {
    const a = e.target.closest('a[data-tank]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    history.pushState({ tank: a.dataset.tank }, '', withTank(a.dataset.tank))
    openTank(a.dataset.tank)
  })
  view.addEventListener('click', e => {
    const b = e.target.closest('button[data-sort]')
    if (!b || b.dataset.sort === sort) return
    sort = b.dataset.sort; keep(); view.classList.add('is-loading'); load()
  })

  paintRange(); load(); loadTanks()
  if (tankParam()) openTank(tankParam()) // a link straight to a tank
  setInterval(() => { if (document.visibilityState === 'visible') load() }, EVERY)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last >= EVERY) load() })
  setInterval(() => { if (document.visibilityState === 'visible') paintStatus() }, 1000)

  // ---- the fake set, only on this computer with ?mock=1 (?mock=empty, ?mock=fail; &night=1 shows the tanks by night) ----
  function fakeTank(fn, args) {
    const night = q.get('night') === '1', hour = 3600000
    const fish = list => list.map(([species, golden, growth]) => ({ species, golden: !!golden, grown: growth === undefined, growth: growth === undefined ? 1 : growth, hungry: false }))
    const all = mock === 'empty' ? {} : {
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
    }
    if (fn === 'tank_public_list') return Promise.resolve(Object.entries(all).map(([name, t]) => ({ name, level: t.level, stage: t.stage, tank: t.tank })))
    const t = all[args.p_name]
    return Promise.resolve(t ? Object.assign({ name: args.p_name, night, hatch_day: false }, t) : null)
  }
  function fake(fn, args) {
    if (mock === 'fail') return Promise.reject(new Error('mock'))
    const H = 3600000, now = Date.now()
    if (fn === 'tank_public_list' || fn === 'tank_public') return fakeTank(fn, args)
    const people = mock === 'empty' ? [] : [
      ['dima', true, 412, 138, 4.1e9, 2210], ['mira_k', true, 388, 120, 3.6e9, 1984], ['octavia', false, 301, 140, 2.9e9, 1502],
      ['jonas', true, 260, 101, 2.2e9, 1210], ['sam-builds', true, 233, 96, 1.9e9, 1100], ['lena', false, 190, 88, 1.4e9, 860],
      ['k.tanaka', true, 151, 70, 1.1e9, 640], ['ravi', true, 122, 61, 8.4e8, 512], ['noor', true, 96, 50, 6.2e8, 403],
      ['paulo', false, 61, 40, 3.1e8, 220], ['wen', true, 33, 21, 1.2e8, 98], ['ada', true, 12, 9, 3.4e7, 31],
    ].map(([name, pub, w, c, t, k], i) => ({ name, pub, w, c, t, k, at: new Date(now - (i * 7 + 12) * 1000).toISOString() }))
    const scale = { today: 0.05, d7: 0.3, d30: 0.8, all: 1 }
    const stats = (p, rg, full) => {
      const x = scale[rg] * (p.name === 'mira_k' && rg === 'today' ? 1.6 : 1), t = p.t * x
      const s = { work: p.w * H * x, clock: p.c * H * x, tokens: t, read: t * 0.91, write: t * 0.05, input: t * 0.01, output: t * 0.03, cost: t / 1e6 * 1.9, tasks: Math.round(p.k * x), messages: Math.round(p.k * x * 2.4) }
      if (full) Object.assign(s, { models: [['claude-opus-5-5', t * 0.6, s.cost * 0.7], ['gpt-5.5-codex', t * 0.18, s.cost * 0.14], ['claude-sonnet-5-5', t * 0.12, s.cost * 0.08], ['gemini-3-pro', t * 0.08, s.cost * 0.06], ['claude-fable-5-2', t * 0.02, s.cost * 0.02]], todos: Math.round(s.tasks * 3.1), flows: Math.round(s.tasks * 0.08), most: 9, per_task: s.work / Math.max(1, s.tasks) })
      return s
    }
    const fakeLine = () => {
      const base = Math.floor((now - 23 * 864e5) / 6e4) * 6e4, pieces = []
      for (let i = 0; i < 260; i++) { const a = Math.floor(i / 260 * 23 * 1440) + (i % 7) * 9; pieces.push([[a, 5 + (i * 37) % 70, i % 5 ? 0 : i % 2 ? 1 : 2]].concat(i % 3 ? [] : [[a + 90, 10 + i % 30, 0]])) }
      return { base, models: ['claude-opus-5-5', 'gpt-5.5-codex', 'claude-sonnet-5-5'], pieces }
    }
    const key = { work: s => s.work, clock: s => s.clock, efficiency: s => s.clock ? s.work / s.clock : 0, tokens: s => s.tokens, cost: s => s.cost }
    const ranked = (rg, by) => people.map(p => ({ p, s: stats(p, rg) })).sort((a, b) => key[by](b.s) - key[by](a.s))
    if (fn === 'lb_board') return Promise.resolve(ranked(args.p_range, args.p_sort).slice(0, 10).map(({ p, s }, i) => ({ rank: i + 1, name: p.name, is_public: p.pub, updated_at: p.at, total: people.length, model: i % 3 ? 'claude-opus-5-5' : i % 2 ? 'gpt-5.5-codex' : 'claude-fable-5-2', f: s })))
    const p = people.find(p => p.name === args.p_name)
    if (!p) return Promise.resolve(null)
    const ranks = {}, st = {}
    for (const rg of Object.keys(scale)) { ranks[rg] = ranked(rg, 'work').findIndex(x => x.p === p) + 1; st[rg] = stats(p, rg, p.pub) }
    return Promise.resolve({ name: p.name, is_public: p.pub, joined_at: new Date(now - 40 * 864e5).toISOString(), updated_at: p.at, total: people.length, ranks, stats: st, timeline: p.pub ? fakeLine() : undefined, model: { today: 'claude-opus-5-5', d7: 'claude-opus-5-5', d30: 'claude-opus-5-5', all: 'claude-opus-5-5' } })
  }
})()
