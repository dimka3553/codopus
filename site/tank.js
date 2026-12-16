// codopus.ai: a visit to a player's tank, on the leaderboard page at /leaderboard?tank=<name>. Plain script, no build step,
// loaded only when a tank is opened. It reads tank_public(p_name) and nothing else: a visitor looks and changes nothing.
// The tank itself is the app's own scene (tank-view/, built from the app), loaded beside the answer; this draws the
// header around it: who, his stage and level, and a few chips.
;(() => {
  const VIEW = '/tank-view/'
  const ART = '/tank-art/'
  const TANK_NAMES = { bowl: 'Bowl', small: 'Small tank', medium: 'Medium tank', large: 'Large tank', reef: 'Reef', lagoon: 'Lagoon', trench: 'Trench' }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const slug = s => String(s).toLowerCase().replace(/[^a-z]+/g, '-')
  const badgeOf = (no, name) => ART + 'ui/badge-' + String(no).padStart(2, '0') + '-' + slug(name) + '.svg'
  const icon = (url, cls = '') => `<i class="tv-ic${cls}" style="--ic:url('${esc(url)}')" aria-hidden="true"></i>`
  const BACK = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  const LINK = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  const STATS = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M5 20V11M12 20V4M19 20v-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'

  // The app's scene and its stylesheet, fetched once, the first time a tank is opened
  let viewing = null
  const loadView = () => viewing = viewing || new Promise((ok, no) => {
    const css = document.createElement('link')
    css.rel = 'stylesheet'; css.href = VIEW + 'tank-view.css'
    document.head.appendChild(css)
    import(VIEW + 'tank-view.js').then(() => window.CodopusTankView ? ok(window.CodopusTankView) : no(new Error('tank view'))).catch(e => { viewing = null; no(e) })
  })

  let current = null, asking = 0, refresh = null
  const stop = () => { refresh = null; if (current) { current(); current = null } }
  // Show changed outfits and fish without restarting the swim on each tick of the hunger meter.
  const appearanceOf = visit => JSON.stringify([visit?.world.codopus.wearing, visit?.world.fish.map(f => [f.species, f.golden, f.grown, f.hungry])])

  const top = (back, name, shown = name) => `<nav class="tv-top" aria-label="Tank">
<a class="tv-back" href="${esc(back)}" data-tv-back>${BACK}<span>Leaderboard</span></a>
<span class="tv-acts">${name ? `<a class="tv-act" href="/leaderboard/${encodeURIComponent(name)}" title="${esc(shown)}'s stats" aria-label="${esc(shown)}'s stats">${STATS}<span>Stats</span></a><button type="button" class="tv-act" data-tv-copy title="Copy link" aria-label="Copy the link to this tank">${LINK}<span>Copy link</span></button>` : ''}</span></nav>`

  const empty = (el, back, name, title, line, again) => {
    el.innerHTML = top(back, '') + `<div class="tv-empty"><img src="${ART}tanks/bowl-night.svg" alt="" width="200" height="112"><div><h1>${esc(title)}</h1><p class="soft">${esc(line)}</p>${again ? '<p><button type="button" class="tv-again" data-tv-again>Try again</button></p>' : ''}</div></div>`
  }

  // Draws name's tank into el. rpc(fn, args) reads it; back is the board's address. Returns a promise of {name, title} or null
  const show = async (el, name, rpc, back) => {
    stop()
    const token = ++asking
    // The name waits for the board's own masked one: the address holds the account's name as it is
    el.innerHTML = top(back, '') + `<header class="tv-head is-wait"><span class="tv-badge"></span><div><h1 class="tv-name">&nbsp;</h1><p class="tv-lv">&nbsp;</p></div></header><div class="tv-frame is-wait"></div>`
    let answer, view
    try { [answer, view] = await Promise.all([rpc('tank_public', { p_name: name }), loadView()]) } catch {
      if (token !== asking) return null
      empty(el, back, name, 'Couldn\'t reach the tank', 'Try again in a moment.', true)
      el.querySelector('[data-tv-again]').addEventListener('click', () => show(el, name, rpc, back))
      return null
    }
    if (token !== asking) return null
    return draw(el, name, rpc, back, token, view, answer, view.visitOf(answer))
  }

  const draw = (el, name, rpc, back, token, view, answer, visit) => {
    if (!visit) { empty(el, back, name, 'This tank isn\'t shown', 'Only tanks their owners show from Codopus can be visited.'); return null }
    const f = view.factsOf(visit), size = visit.world.tank, shown = typeof answer.shown === 'string' && answer.shown ? answer.shown : visit.name
    const chip = (label, body, cls = '') => `<li class="tv-chip${cls}" title="${esc(label)}"><span class="tv-sr">${esc(label)}: </span>${body}</li>`
    const fishIcon = fish => fish.bounds
      ? `<svg class="tv-fish" aria-hidden="true" viewBox="${esc(fish.bounds)}"><image href="${esc(fish.art)}" width="${fish.file.w}" height="${fish.file.h}"/></svg>`
      : `<img class="tv-fish" src="${esc(fish.art)}" alt="">`
    const chips = [
      chip('Tank', `${icon(f.art.tanks)}<span>${esc(TANK_NAMES[size] || size)}</span>`),
      chip(f.fish === 1 ? '1 fish' : f.fish + ' fish', `${icon(f.art.fish)}<b>${f.fish}</b>`),
      f.rarest ? chip(`Rarest: ${f.rarest.name}, ${f.rarest.secret ? 'secret' : f.rarest.rarity}`, `${fishIcon(f.rarest)}<img class="tv-gem" src="${esc(f.art.rarity[f.rarest.secret ? 'secret' : f.rarest.rarity])}" alt=""><span class="tv-rarest">${esc(f.rarest.name)}</span>`, ' is-' + (f.rarest.secret ? 'secret' : f.rarest.rarity)) : '',
      f.golden ? chip(f.golden === 1 ? '1 golden fish' : f.golden + ' golden fish', `${icon(f.art.golden, ' is-gold')}<b>${f.golden}</b>`, ' is-golden') : '',
      chip(f.decor === 1 ? '1 decoration' : f.decor + ' decorations', `${icon(f.art.decor)}<b>${f.decor}</b>`),
      f.eggs ? chip(f.eggs === 1 ? '1 egg in the cove' : f.eggs + ' eggs in the cove', `<img class="tv-egg" src="${esc(f.art.egg)}" alt=""><b>${f.eggs}</b>`) : '',
    ].join('')
    const label = `${shown}'s tank: ${TANK_NAMES[size] || size}, ${f.fish === 1 ? '1 fish' : f.fish + ' fish'}, ${f.decor === 1 ? '1 decoration' : f.decor + ' decorations'}, Codopus at level ${visit.level}`
    el.innerHTML = top(back, visit.name, shown) + `<header class="tv-head">
<img class="tv-badge" src="${esc(f.art.badge)}" alt="" width="56" height="56">
<div class="tv-who"><h1 class="tv-name">${esc(shown)}</h1><p class="tv-lv"><b>Lv ${visit.level}</b><span>${esc(visit.stageName)}</span></p></div>
<ul class="tv-chips">${chips}</ul></header>
<div class="tv-frame${visit.world.night ? ' is-night' : ''}"><div class="tv-mount"></div></div>`
    const frame = el.querySelector('.tv-frame')
    current = view.mount(el.querySelector('.tv-mount'), visit, label)
    // Follow the board's existing refresh cycle. A late answer cannot reopen a visit that has ended.
    let reading = false
    refresh = async () => {
      if (reading) return
      reading = true
      try {
        const next = await rpc('tank_public', { p_name: name })
        if (token !== asking) return
        const changed = view.visitOf(next)
        if (appearanceOf(changed) === appearanceOf(visit)) return
        stop()
        draw(el, name, rpc, back, token, view, next, changed)
      } catch { /* Keep the last view until the next board read. */ }
      finally { reading = false }
    }
    requestAnimationFrame(() => frame.classList.add('is-in'))
    const copy = el.querySelector('[data-tv-copy]')
    copy.addEventListener('click', async () => {
      const url = location.origin + '/leaderboard?tank=' + encodeURIComponent(visit.name)
      try { await navigator.clipboard.writeText(url); copy.classList.add('is-done'); copy.querySelector('span').textContent = 'Copied' } catch { prompt('The link to this tank', url) }
      setTimeout(() => { copy.classList.remove('is-done'); copy.querySelector('span').textContent = 'Copy link' }, 1600)
    })
    return { name: visit.name, title: `${shown}'s tank` }
  }

  // A card's tank come alive: the scene drawn small in el over the card's still picture, faded in once drawn. Resolves to a
  // function that takes it down, or null when the tank can't be drawn (the still picture stays)
  const mini = async (el, name, rpc, ids) => {
    const [answer, view] = await Promise.all([rpc('tank_public', { p_name: name }), loadView()])
    const visit = view.visitOf(answer, Date.now(), ids)
    if (!visit || !el.isConnected) return null
    const down = view.mount(el, visit, `${typeof answer.shown === 'string' && answer.shown ? answer.shown : visit.name}'s tank`)
    setTimeout(() => el.classList.add('is-in'), 400)
    return down
  }

  window.CodopusTank = {
    show,
    mini,
    refresh() { return refresh?.() },
    // Takes the tank down (its scene stops and its loops end)
    close() { asking++; stop() },
  }
})()
