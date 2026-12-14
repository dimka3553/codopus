// codopus.ai's homepage: the copy buttons, the newest version of the app, the leaderboard's live count, and the chat that
// plays in the product view.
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
      if (said) said.textContent = 'The install line is selected. Copy it with Command C.'
      return
    }
    button.classList.add('is-copied')
    if (said) said.textContent = 'Copied the install line.'
    clearTimeout(button.timer)
    button.timer = setTimeout(() => button.classList.remove('is-copied'), 1800)
  })

  // ---- The newest version and what each one brought, from /app/version.json, which each release of the app replaces ----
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
    const disk = (page.files ?? []).find(file => file.kind === 'dmg' && file.arch === 'arm64' && /^Codopus-[0-9.]+-arm64\.dmg$/.test(file.name))
    const facts = `Version ${page.version} · For Macs with an Apple chip`
    for (const line of $$('[data-newest]')) line.textContent = facts
    // straight to the file, without the hop through /app/download
    if (disk) for (const link of $$('[data-download]')) link.href = `/app/${disk.name}`
    // Windows and Linux, only while version.json lists them, which it does from their own update feeds: Codopus-1.2.3-x64.exe, Codopus-x86_64.AppImage, Codopus-1.2.3-amd64.deb
    const other = (kind, arch) => (page.files ?? []).find(file => file.kind === kind && file.arch === arch &&
      /^Codopus-(?:[0-9]+\.[0-9]+\.[0-9]+-)?(?:x64|x86_64|arm64|amd64)\.(?:exe|AppImage|deb)$/.test(file.name))
    const windows = other('exe', 'x64')
    const linux = [['AppImage', 'AppImage'], ['deb', '.deb']]
      .map(([kind, words]) => [words, ['x64', 'arm64'].map(arch => [arch, other(kind, arch)]).filter(([, file]) => file)])
      .filter(([, files]) => files.length)
    if (windows || linux.length) for (const box of $$('[data-others]')) {
      const line = document.createElement('p'), note = document.createElement('p')
      const link = (file, words) => Object.assign(document.createElement('a'), { href: `/app/${file.name}`, textContent: words })
      line.className = note.className = 'facts'
      line.append('Also for ')
      if (windows) line.append(link(windows, 'Windows'))
      if (windows && linux.length) line.append(' · ')
      if (linux.length) line.append('Linux: ')
      linux.forEach(([words, files], at) => {
        line.append(`${at ? ', ' : ''}${words} `)
        files.forEach(([arch, file], i) => line.append(i ? ' ' : '', link(file, arch)))
      })
      // Their builds follow the Mac app's, so say so while they are a version behind
      const behind = [['Windows', [windows]], ['Linux', linux.flatMap(([, files]) => files.map(([, file]) => file))]]
        .map(([name, files]) => [name, files.find(file => file && /^[0-9]+\.[0-9]+\.[0-9]+$/.test(file.version ?? '') && file.version !== page.version)?.version])
        .filter(([, version]) => version)
      note.textContent = [
        windows ? 'Windows is unsigned: More info, then Run anyway.' : '',
        behind.length === 2 && behind[0][1] === behind[1][1] ? `Windows and Linux are at version ${behind[0][1]} until the newest is built.`
          : behind.length ? `${behind.map(([name, version]) => `${name} is at version ${version}`).join(', ')} until the newest is built.` : '',
      ].filter(Boolean).join(' ')
      box.replaceChildren(line, note)
      box.hidden = false
    }
    const versions = (page.versions ?? []).filter(entry => /^[0-9]+\.[0-9]+\.[0-9]+$/.test(entry.version))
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

  // ---- The proof: the work the people on the leaderboard have had done so far, added up and counted on as you watch ----
  const proof = $('#proof')
  if (proof) {
    const work = $('[data-work]', proof), clock = $('[data-clock]', proof), people = $('[data-people]', proof), tasks = $('[data-tasks]', proof)
    const two = n => String(n).padStart(2, '0')
    // 125d 17h 32m 08s, and without its seconds for the time on the clock
    const span = (ms, seconds) => {
      const s = Math.floor(ms / 1000), d = Math.floor(s / 86400)
      return `${d ? `${d.toLocaleString('en-US')}d ` : ''}${Math.floor(s / 3600) % 24}h ${two(Math.floor(s / 60) % 60)}m${seconds ? ` ${two(s % 60)}s` : ''}`
    }
    const EVERY = 30000, AHEAD = 45000
    let board, at = 0, worked = 0, passed = 0, ticking
    // Between the board's answers the count goes on at the last seven days' pace: never back, and never further ahead of
    // an answer than the wait for the next one, so with nobody at work it soon stands still
    const paint = () => {
      const since = Math.min(Date.now() - at, AHEAD)
      worked = Math.max(worked, board.work + board.pace.work * since)
      passed = Math.max(passed, board.clock + board.pace.clock * since)
      work.textContent = span(worked, true)
      clock.textContent = span(passed, false)
    }
    const ask = async () => {
      try {
        const answer = await fetch('/api/work')
        if (!answer.ok) return
        const body = await answer.json()
        if (!(body.work > 0 && body.clock > 0)) return
        board = { work: body.work, clock: body.clock, pace: { work: +body.pace?.work || 0, clock: +body.pace?.clock || 0 } }
        at = Date.now()
        const count = n => Math.round(+n || 0).toLocaleString('en-US')
        people.textContent = body.people > body.shown ? `the top ${count(body.shown)} of ${count(body.people)} people` : body.shown === 1 ? '1 person' : `${count(body.shown)} people`
        tasks.textContent = count(body.tasks)
        paint()
        proof.hidden = false
        ticking ??= setInterval(() => { if (!document.hidden) paint() }, still ? 1000 : 100)
      } catch {}
    }
    ask()
    setInterval(() => { if (!document.hidden) ask() }, EVERY)
  }

  // ---- The crew of the first screen: tasks finish and new ones start, so there is always work being done ----
  const crew = $('#crew')
  if (crew) {
    // the octopuses come up once; after that a hop or a hover must not bring them up again
    setTimeout(() => crew.classList.add('is-up'), 1600)
    const next = ['Add dark mode', 'Fix a flaky test', 'Remove old flags', 'Check the release', 'Shrink the bundle', 'Add search', 'Add German', 'Test the checkout', 'Update the docs']
    const mates = $$('.mate', crew).filter(mate => mate.dataset.state !== 'asking')
    let at = 0
    for (const mate of mates) mate.since = at++
    const say = (mate, state, word) => {
      mate.dataset.state = state
      $('.octo', mate).dataset.pose = state === 'done' ? 'happy' : 'working'
      $('em', mate).textContent = word
      mate.since = at++
    }
    const oldest = state => mates.filter(mate => mate.dataset.state === state && mate.offsetParent).sort((a, b) => a.since - b.since)[0]
    let turn = 0
    if (!still) setInterval(() => {
      if (document.hidden) return
      if (turn++ % 2 === 0) {
        const mate = oldest('working')
        if (!mate) return
        say(mate, 'done', 'Done')
        mate.classList.add('is-glad')
        setTimeout(() => mate.classList.remove('is-glad'), 700)
      } else {
        const mate = oldest('done')
        if (!mate) return
        mate.classList.add('is-changing')
        setTimeout(() => {
          $('b', mate).textContent = next[turn % next.length]
          say(mate, 'working', 'Working')
          mate.classList.remove('is-changing')
        }, 220)
      }
    }, 2200)
  }

  // ---- The product view: its chat plays once when it comes into view, each line arriving in turn ----
  const demo = $('#demo')
  if (demo && 'IntersectionObserver' in window && !still) {
    const steps = [...new Set($$('[data-step]', demo).map(el => +el.dataset.step))].sort((a, b) => a - b)
    demo.classList.add('is-playing')
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      steps.forEach((step, at) => setTimeout(() => {
        for (const el of $$(`[data-step="${step}"]`, demo)) el.classList.add('is-in')
      }, 500 + at * 850))
    }, { threshold: 0.2 })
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
