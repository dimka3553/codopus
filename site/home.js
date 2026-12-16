// codopus.ai's homepage: downloads, release notes, the group chat of the first screen and the fish tank.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const said = $('#said')

  // ---- Copy: the install line ----
  for (const button of $$('[data-copy]')) button.addEventListener('click', async () => {
    const text = button.dataset.copy
    try { await navigator.clipboard.writeText(text) } catch {
      // no clipboard here (an old browser, a page not served safely): select the line so one keypress copies it
      const range = document.createRange(); range.selectNodeContents(button.previousElementSibling)
      const picked = getSelection(); picked.removeAllRanges(); picked.addRange(range)
      if (said) said.textContent = 'The install line is selected. Copy it to your clipboard.'
      return
    }
    button.classList.add('is-copied')
    if (said) said.textContent = 'Copied the install line.'
    clearTimeout(button.timer)
    button.timer = setTimeout(() => button.classList.remove('is-copied'), 1800)
  })

  // The platform list is usable on its own. Phones, tablets and unknown systems go there
  // instead of downloading a desktop installer. iPads can identify themselves as Macs.
  const desktop = async () => {
    const { userAgentData, userAgent, platform, maxTouchPoints } = navigator
    const os = userAgentData?.platform || /\b(Windows|Macintosh|Linux)\b/i.exec(userAgent)?.[0] || platform || ''
    if (userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile|Windows Phone|CrOS/i.test(userAgent)
      || /Android|iOS|Chrome OS|iPad|iPhone/i.test(os) || (/Mac/i.test(os) && maxTouchPoints > 1)) return
    if (/^Win/i.test(os)) return 'windows'
    if (/^Mac/i.test(os)) return 'mac'
    if (!/^Linux/i.test(os)) return
    const cpu = platform + ' ' + userAgent
    if (/aarch64|arm64/i.test(cpu)) return 'linux-arm64'
    if (/armv\d|i[3-6]86|riscv|ppc|s390/i.test(cpu)) return
    // Chromium can report x86_64 on ARM. Use its local architecture hint when available.
    try {
      const hints = await userAgentData?.getHighEntropyValues?.(['architecture', 'bitness'])
      if (hints?.bitness === '32') return
      if (hints?.architecture === 'arm') return 'linux-arm64'
    } catch {}
    return 'linux'
  }

  const detected = desktop()
  const chooseDownload = async () => {
    const key = await detected
    const row = key && $(`[data-platform="${key}"]`)
    if (!row) return
    const file = $('.packages a:not([hidden])', row)
    const [label, detail] = {
      mac: ['Download for Mac', 'Apple silicon'],
      windows: ['Download on Windows', 'Windows x64'],
      linux: ['Download for Linux', 'Linux x64'],
      'linux-arm64': ['Download for Linux', 'Linux arm64'],
    }[key]
    const hero = $('.hero [data-download]')
    const name = file ? label : 'Choose your download'
    for (const link of $$('[data-download]')) link.href = file?.getAttribute('href') || '#install'
    $('.top [data-download]').setAttribute('aria-label', name)
    $('span', hero).textContent = name
    $('use', hero).setAttribute('href', file ? $('svg use', row).getAttribute('href') : '#download-icon')
    $('.all-platforms').hidden = !file
    file?.classList.add('btn-ink')
    $('[data-newest]').textContent = file
      ? [detail, key.startsWith('linux') && file.textContent, $('[data-version]', row).textContent].filter(Boolean).join(' · ')
      : 'Choose an available desktop installer'
  }
  chooseDownload()

  // Start with version-independent URLs. When the feed arrives, use only the files it
  // actually offers. Windows and each Linux architecture can be on different versions.
  const showFiles = page => {
    if (!Array.isArray(page.files) || !page.files.length) return
    const files = new Map()
    for (const file of page.files) {
      if (!file) continue
      const { name, kind, arch } = file
      const version = kind === 'dmg' ? page.version : file.version
      if (!['x64', 'arm64'].includes(arch) || !['dmg', 'exe', 'deb', 'AppImage'].includes(kind) || !/^\d+\.\d+\.\d+$/.test(version)) continue
      const cpu = arch === 'x64' ? { exe: 'x64', deb: 'amd64', AppImage: 'x86_64' }[kind] : 'arm64'
      const expected = kind === 'AppImage' ? `Codopus-${cpu}.AppImage` : `Codopus-${version}-${cpu}.${kind}`
      if (name === expected) files.set(`${kind}-${arch}`, { name, version })
    }
    if (!files.size) return
    for (const row of $$('[data-platform]')) {
      let version
      for (const link of $$('[data-file]', row)) {
        const file = files.get(link.dataset.file)
        link.hidden = !file
        if (!file) continue
        link.href = `/app/${file.name}`
        version ??= file.version
      }
      const note = $('[data-version]', row)
      note.textContent = version ? [`Version\u00a0${version}`, note.textContent].filter(Boolean).join(' · ') : 'Currently unavailable'
    }
    chooseDownload()
  }

  // ---- The app’s release notes ----
  const day = text => {
    const date = new Date(`${text}T00:00:00Z`)
    return isNaN(date) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  }
  const SHOWN = 3
  ;(async () => {
    let page
    try {
      const answer = await fetch('/app/version.json')
      if (answer.ok) page = await answer.json()
    } catch {}
    if (!page || typeof page.version !== 'string') return
    showFiles(page)
    const versions = (Array.isArray(page.versions) ? page.versions : []).filter(entry => /^\d+\.\d+\.\d+$/.test(entry?.version))
    if (!versions.length) return
    const list = $('#versions'), more = $('#more')
    versions.forEach((entry, at) => {
      const item = document.createElement('li'), head = document.createElement('h3'), date = document.createElement('span'), line = document.createElement('p')
      item.id = `v${entry.version}`
      item.hidden = at >= SHOWN
      head.textContent = entry.version
      date.textContent = day(entry.date)
      head.append(date)
      line.textContent = entry.line
      item.append(head, line)
      list.append(item)
    })
    const all = () => { for (const item of list.children) item.hidden = false; more.hidden = true }
    more.hidden = versions.length <= SHOWN
    more.addEventListener('click', () => { const next = list.children[SHOWN]; all(); next?.setAttribute('tabindex', '-1'); next?.focus({ preventScroll: true }) })
    $('#new').hidden = false
    // The app's "what's new" link names a version, and other links name a part of the page: both are there only now
    if (/^#v[0-9.]+$/.test(location.hash)) { const item = document.getElementById(location.hash.slice(1)); if (item?.hidden) all(); item?.scrollIntoView() }
    else if (location.hash === '#new') $('#new').scrollIntoView()
  })()

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  // ---- The group chat of the first screen: it plays as a day's work would, each message arriving in its turn, and
  // then again. Without motion the page shows it as it ends: three results, and the question answered ----
  const demo = $('#demo')
  if (demo && 'IntersectionObserver' in window && !still) {
    const parts = at => $$(`[data-at="${at}"]`, demo)
    const cards = $$('.card', demo), ask = $('.msg[data-task="signin"]', demo)
    const pose = { working: 'working', waiting: 'asking', delivered: 'happy' }
    const count = () => {
      for (const pill of $$('[data-count]', demo)) {
        const n = cards.filter(card => !card.classList.contains('is-out') && card.dataset.state === pill.dataset.count).length
        pill.hidden = !n
        $('span', pill).textContent = `${n} ${pill.dataset.count}`
      }
      $('.ptab .w', demo).hidden = !cards.some(card => card.dataset.state === 'waiting')
    }
    const card = (task, state, now) => {
      const it = cards.find(card => card.dataset.task === task)
      it.dataset.state = state
      $('.octo', it).dataset.pose = pose[state]
      if (now) $('[data-now]', it).textContent = now
      count()
    }
    // a message from a task is three dots in its place first, as in the app, then the message itself
    const arrive = (at, then) => {
      let typing = false
      for (const el of parts(at)) {
        el.classList.remove('is-out'); el.classList.add('is-in')
        if (!el.matches('.msg')) continue
        typing = true
        el.classList.add('is-typing')
        later(900, () => { el.classList.remove('is-typing'); then?.() })
      }
      if (!typing) then?.()
    }
    const sent = $('.mine .ticks', demo)
    let timers = []
    const later = (ms, act) => timers.push(setTimeout(act, ms))
    const script = [
      [600, () => arrive(1)],
      [900, () => arrive(2, count)],
      [1900, () => arrive(3, () => { card('pricing', 'delivered'); sent.classList.add('is-read') })],
      [2600, () => arrive(4, () => card('signin', 'waiting'))],
      [3200, () => ask.classList.add('is-pressing')],
      [420, () => { ask.classList.remove('is-pressing'); ask.classList.add('is-answered'); card('signin', 'working', 'Pushing to main') }],
      [1500, () => arrive(6, () => card('signin', 'delivered'))],
      [2200, () => arrive(7, () => card('invoices', 'delivered'))],
    ]
    const play = () => {
      timers = []
      for (const el of $$('[data-at]', demo)) { el.classList.add('is-out'); el.classList.remove('is-in', 'is-typing') }
      ask.classList.remove('is-answered', 'is-pressing')
      sent.classList.remove('is-read')
      for (const it of cards) { it.dataset.state = 'working'; $('.octo', it).dataset.pose = 'working'; const now = $('[data-now]', it); now.textContent = now.dataset.now }
      count()
      let at = 0
      for (const [wait, act] of script) later(at += wait, act)
      later(at + 9000, () => { if (document.hidden) later(2000, play); else play() })
    }
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { watch.disconnect(); play() } }, { threshold: 0.15 })
    watch.observe(demo)
  }

  // ---- The fish tank: the app's own tank scene, loaded as it comes near, with Codopus in a tank of his own. By day, or by
  // night when the page is dark; still pictures stay where the scene can't load ----
  const tank = $('#tank-demo .tank-glass')
  if (tank && 'IntersectionObserver' in window) {
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const fish = list => list.map(([species, golden, growth]) => ({ species, golden: !!golden, grown: growth === undefined, growth: growth ?? 1, hungry: false }))
    const answer = night => ({ name: 'Codopus', night, hatch_day: false, level: 34, stage: 'Grown-up', tank: 'medium',
      wearing: { hat: 'party_hat', glasses: 'round_glasses', neck: null, held: null, effect: null },
      decorations: ['tall_seaweed', 'rock_arch', 'brain_coral', 'treasure_chest', 'starfish', 'pebble_pile', 'bubble_stone', 'fan_coral'],
      decor_at: { rock_arch: { x: 0.16, depth: 0.2 }, tall_seaweed: { x: 0.04, depth: 0.1 }, treasure_chest: { x: 0.78, depth: 0.7 }, bubble_stone: { x: 0.6, depth: 0.4 } },
      fish: fish([['kernel_koi'], ['cache_clownfish'], ['pixel_tetra', true], ['pixel_tetra'], ['regex_eel'], ['lambda_angelfish'], ['promise_betta'], ['null_guppy', false, 0.7]]),
      cove: null, level_up_at: null })
    let view = null, down = null
    const draw = () => {
      if (down) down()
      const live = $('.tank-live', tank)
      live.replaceChildren()
      const visit = view.visitOf(answer(dark.matches))
      if (!visit) return
      tank.classList.toggle('is-night', dark.matches)
      down = view.mount(live, visit, 'Codopus in his fish tank')
      setTimeout(() => tank.classList.add('is-live'), 400)
    }
    const load = () => {
      const css = document.createElement('link')
      css.rel = 'stylesheet'; css.href = '/tank-view/tank-view.css'
      document.head.appendChild(css)
      import('/tank-view/tank-view.js').then(() => {
        view = window.CodopusTankView
        if (!view) return
        draw()
        dark.addEventListener('change', draw)
      }).catch(() => {})
    }
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { near.disconnect(); load() } }, { rootMargin: '600px 0px' })
    near.observe(tank)
  }
})()
