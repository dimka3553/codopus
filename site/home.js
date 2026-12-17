// codopus.ai's homepage: downloads, release notes, the leaderboard's live count, the group chat of the first screen and
// the fish tank.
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
    // which build the button fetches is said to a pointer that rests on it and to a screen reader, not under it
    if (file) { hero.title = detail; hero.setAttribute('aria-label', `${label}, ${detail}`) }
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

  // ---- The proof: the agent work the people on the leaderboard have had done so far and the real time it took, added
  // up and counted on as you watch ----
  const proof = $('#proof')
  if (proof) {
    const work = $('[data-work]', proof), clock = $('[data-clock]', proof), ratio = $('[data-ratio]', proof), people = $('[data-people]', proof), tasks = $('[data-tasks]', proof)
    const two = n => String(n).padStart(2, '0')
    // 1 year 2 months 3 days 4h 05m 06s, from its largest part that is not nothing and without its seconds for the real
    // time: a year is 365 days, a month a twelfth of it
    const YEAR = 31536000, MONTH = YEAR / 12, DAY = 86400
    const some = (n, word) => n ? `${n} ${word}${n === 1 ? '' : 's'} ` : ''
    const span = (ms, seconds) => {
      const s = Math.floor(ms / 1000), y = Math.floor(s / YEAR), mo = Math.floor(s % YEAR / MONTH), rest = s % YEAR % MONTH
      return `${some(y, 'year')}${some(mo, 'month')}${some(Math.floor(rest / DAY), 'day')}${Math.floor(rest % DAY / 3600)}h ${two(Math.floor(rest / 60) % 60)}m${seconds ? ` ${two(rest % 60)}s` : ''}`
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
      // how many times the real time the agent work is: the leaderboard's efficiency, for everyone added up
      ratio.textContent = `${(worked / passed).toFixed(1)}\u00d7`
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
        proof.classList.add('is-on')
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

  // ---- The group chat of the first screen is a film of one piece of work: you type a message, Codopus invites an
  // agent for each thing in it, the three type at once, and their results and one question arrive in turn. Its first
  // letter is typed the moment the place you type in comes into view, its clock runs only while that is in view, so
  // nobody scrolls down into the middle of it, and it plays again when it ends. Without motion the page shows it as it ends: three results, and the question answered ----
  const demo = $('#demo')
  if (demo && 'IntersectionObserver' in window && !still) {
    const parts = at => $$(`[data-at="${at}"]`, demo)
    const body = $('.app-body', demo), box = $('.a-comp', demo), field = $('.ph span', demo), total = $('.p-tab b', demo)
    const cards = $$('.card', demo), ask = $('.ask', demo), sent = $('.you .ticks', demo)
    const asked = $('.you', demo).firstChild.textContent
    const pose = { working: 'working', waiting: 'asking', delivered: 'happy' }
    const shown = state => cards.filter(card => !card.matches('.is-out, .is-done') && (!state || card.dataset.state === state))
    const count = () => {
      for (const pill of $$('[data-count]', demo)) {
        const state = pill.dataset.count, here = shown(state)
        pill.hidden = !here.length
        $('b', pill).textContent = `${here.length} ${state}`
        $('.f', pill).innerHTML = here.slice(0, 2).map(card => `<img src="/octos/${card.dataset.who}-${pose[state]}.svg" alt="" width="20" height="20">`).join('')
      }
      for (const n of $$('[data-n]', demo)) n.textContent = shown(n.dataset.n).length || ''
      total.textContent = shown().length
      total.hidden = !shown().length
      $('.p-tab .w', demo).hidden = !shown('waiting').length
    }
    // The film's own clock: it stands still while the page is scrolled away or the tab is hidden, and everything that
    // happens in the film is due at a time on it
    let clock = 0, due = [], frame = 0, last = 0, watched = false, began = 0, idle = 0
    const later = (ms, act) => { due.push([clock + ms, act]); due.sort((a, b) => a[0] - b[0]) }
    const tick = stamp => {
      clock += Math.min(Math.max(stamp - last, 0), 50)
      last = stamp
      while (due.length && due[0][0] <= clock) due.shift()[1]()
      frame = watched ? requestAnimationFrame(tick) : 0
    }
    // What is above glides to make room, as in the app: whatever comes in or changes shape opens to its new height
    // over a quarter of a second, and nothing jumps
    const SETTLE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
    const glide = (el, from, to) => {
      el.style.overflow = 'clip'
      const move = el.animate([from, to], { duration: 260, easing: SETTLE })
      move.onfinish = move.oncancel = () => { el.style.overflow = '' }
    }
    const open = el => {
      const to = getComputedStyle(el)
      glide(el, { height: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px' }, { height: `${el.offsetHeight}px`, marginBottom: to.marginBottom, paddingTop: to.paddingTop, paddingBottom: to.paddingBottom })
    }
    const morph = (el, change) => {
      const from = el.offsetHeight
      change()
      const to = el.offsetHeight
      if (from !== to) glide(el, { height: `${from}px` }, { height: `${to}px` })
    }
    const fade = el => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' })
    // a card's state, and the line it shows while working: what is new on it fades in
    const card = (task, state, now) => {
      const it = cards.find(card => card.dataset.task === task), line = $('[data-now]', it), turned = it.dataset.state !== state
      morph(it, () => { it.dataset.state = state; if (now) line.textContent = now })
      for (const el of turned ? $$(`[data-when="${state}"]`, it) : [line]) fade(el)
      count()
    }
    const times = all => { for (const [task, state, text] of all) $(`[data-t="${state}"]`, cards.find(card => card.dataset.task === task)).textContent = text }
    const worked = text => times(shown('working').map(it => [it.dataset.task, 'working', text]))
    // What comes into the chat. A message from an agent is three dots in its place first, as in the app, and the words
    // open out of the dots: it says how long that takes, so what follows can wait for the words
    const arrive = (at, then, typing = 1400) => {
      let typed = 0
      for (const el of parts(at)) {
        el.classList.remove('is-out'); el.classList.add('is-in')
        if (el.matches('.row')) {
          typed = typing
          el.classList.add('is-typing')
          later(typing, () => { morph(el, () => { el.classList.remove('is-typing'); el.classList.add('is-said') }); then?.() })
        }
        open(el)
      }
      if (!typed) then?.()
      return typed
    }
    // Your message is typed where you would type it, a letter at a time and a little slower after a comma, and sent
    const type = () => {
      box.classList.add('is-typed')
      field.textContent = ''
      let at = 0
      for (let i = 1; i <= asked.length; i++) {
        at += asked[i - 2] === ',' ? 170 : asked[i - 2] === ' ' ? 44 : 30
        later(at, () => { field.textContent = asked.slice(0, i) })
      }
      later(at + 520, () => box.classList.add('is-sending'))
      later(at + 680, () => {
        morph(box, () => { box.classList.remove('is-focus', 'is-typed', 'is-sending'); field.textContent = field.dataset.ph })
        arrive(1)
      })
      return at + 680
    }
    // The pointer that presses your answer: it comes up from where you type to the first choice
    const ptr = document.createElement('i')
    ptr.className = 'ptr'
    ptr.innerHTML = '<svg viewBox="2 1 18 18"><path d="M4 3l4.9 14.3 2.4-6 6-2.4z"/></svg>'
    body.append(ptr)
    const point = target => {
      const base = body.getBoundingClientRect(), from = box.getBoundingClientRect(), to = target.getBoundingClientRect()
      const start = `${from.left - base.left + from.width * 0.5}px ${from.top - base.top + 14}px`
      const end = `${to.left - base.left + Math.min(to.width * 0.5, 170)}px ${to.top - base.top + to.height * 0.58}px`
      ptr.animate([{ opacity: 0, translate: start }, { opacity: 1, translate: start, offset: 0.2 }, { opacity: 1, translate: end }], { duration: 1000, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' })
      return 1100
    }
    const press = () => ptr.animate([{ scale: 1 }, { scale: 0.84 }, { scale: 1 }], { duration: 380, easing: 'ease-out' })
    const away = () => ptr.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' })
    // You mark the first result done, as in the app: the button turns green, what it pays rises over it, its pearls fly
    // to the Codopus mark beside the place you type, where your total counts up, and the task's card, green and still
    // showing its pearls, leaves the list
    const piece = (name, into = body) => { const el = document.createElement('span'); el.className = name; into.append(el); return el }
    const paid = $('.row[data-at="6"] .btns', demo), gone = cards.find(card => card.dataset.task === 'pricing'), mark = $('.ph svg', demo)
    const plus = piece('plus'), halo = piece('halo'), tot = piece('tot', $('.ph', demo))
    const tally = (el, from, to, ms) => { for (let i = 1; i <= 12; i++) later(ms * i / 12, () => { el.textContent = Math.round(from + (to - from) * i / 12) }) }
    const pay = () => {
      const figure = $('em', paid), pearls = +figure.dataset.pay, had = 640, flying = 12, span = 620, wide = $('.a-chat', demo).offsetWidth
      const base = body.getBoundingClientRect(), button = $('.done', paid).getBoundingClientRect()
      const middle = el => { const at = el.getBoundingClientRect(); return [at.left - base.left + at.width / 2, at.top - base.top + at.height / 2] }
      const [sx, sy] = middle($('.pearl', paid)), [tx, ty] = middle(mark)
      for (const row of [paid, $('.btns', gone)]) row.classList.add('is-marked')
      gone.classList.add('is-done')
      count()
      later(300, away)
      tally(figure, pearls, 0, 460)
      later(460, () => paid.classList.add('is-paid'))
      // what the press pays, over the button
      plus.innerHTML = `<p><i class="pearl"></i><span><b>+${pearls}</b> pearls</span></p><small>6 min</small>`
      plus.style.left = `${Math.max(110, Math.min(wide - 110, button.left - base.left + button.width / 2))}px`
      plus.style.top = `${button.top - base.top - 12}px`
      plus.animate([{ opacity: 0, scale: 0.7, translate: '-50% -100%' }, { opacity: 1, scale: 1.05, translate: '-50% -100%', offset: 0.1 }, { opacity: 1, scale: 1, translate: '-50% calc(-100% - 3px)', offset: 0.18 }, { opacity: 1, scale: 1, translate: '-50% calc(-100% - 12px)', offset: 0.86 }, { opacity: 0, scale: 1, translate: '-50% calc(-100% - 18px)' }], { duration: span + 1400, fill: 'forwards' })
      // the pearls fan out above the button, hang for a moment and fall into the mark, which jumps as each lands
      tot.innerHTML = `<i class="pearl"></i><b>${had}</b>`
      let landed = 0
      for (let i = 0; i < flying; i++) {
        // each hangs at a place of its own above what the press pays, so the figure stays readable
        const pearl = piece('pearl fly'), fan = (i * 5) % flying / (flying - 1) - 0.5, wait = i * 16
        const top = [Math.max(18, Math.min(wide - 18, sx + fan * 210 + 24)), sy - 74 - (i * 37) % 52 + Math.abs(fan) * 26]
        pearl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: wait, fill: 'forwards' })
        pearl.animate([
          { translate: `${sx}px ${sy}px`, scale: 0.5, easing: 'cubic-bezier(0.15, 0.8, 0.3, 1)' },
          { translate: `${top[0]}px ${top[1]}px`, scale: 1, offset: 0.4, easing: 'cubic-bezier(0.6, 0, 0.8, 0.35)' },
          { translate: `${tx}px ${ty}px`, scale: 0.6 },
        ], { duration: 880 + span * i / (flying - 1) - wait, delay: wait, fill: 'both' }).onfinish = () => {
          pearl.remove()
          mark.animate([{ scale: 1 }, { scale: 1.2, offset: 0.4 }, { scale: 1 }], { duration: 220, easing: 'ease-out' })
          if (!landed++) { tot.classList.add('is-on'); tally($('b', tot), had, had + pearls, span) }
          if (landed < flying) return
          halo.animate([{ opacity: 0.9, scale: 0.6, translate: `${tx}px ${ty}px` }, { opacity: 0, scale: 2.2, translate: `${tx}px ${ty}px` }], { duration: 560, easing: 'ease-out' })
          later(1700, () => tot.classList.remove('is-on'))
        }
      }
      // Done settles into its green tick, and when what it paid has gone the button moves up to where Reply was
      later(700, () => paid.classList.add('is-settled'))
      later(1760, () => gone.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.985 }], { duration: 240, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }))
      later(2000, () => {
        const from = getComputedStyle(gone)
        gone.animate([{ height: `${gone.offsetHeight}px`, marginBottom: from.marginBottom }, { height: '0px', marginBottom: '0px' }], { duration: 260, easing: SETTLE }).onfinish = () => { gone.classList.add('is-out'); count() }
        const shift = $('.rp', paid).offsetWidth + 6
        paid.classList.add('is-alone')
        $('.done', paid).animate([{ translate: `${shift}px 0` }, { translate: '0 0' }], { duration: 260, easing: SETTLE })
      })
      later(2300, () => arrive('6d'))
    }
    // Each step waits its time after the one before it has finished: a step that takes time says how long
    const script = [
      [0, type],
      [800, () => { arrive('2'); sent.classList.add('is-read') }],
      [140, () => { arrive('c1', count) }], [110, () => { arrive('c2', count) }], [110, () => { arrive('c3', count) }],
      // the three of them type at the same time, and their first words land one after the other
      [700, () => { arrive(3, null, 1500) }], [200, () => { arrive(4, null, 2000) }], [200, () => arrive(5, () => worked('40s'), 2500)],
      // each gets on with its own task while the chat is quiet
      [1100, () => { worked('3m 20s'); card('signin', 'working', 'The session is lost on a redirect. I am fixing it.') }],
      [320, () => card('pricing', 'working', 'Checking the new page on a phone.')],
      [320, () => card('invoices', 'working', 'The log is read; I am matching invoices by customer.')],
      [1500, () => arrive(6, () => { card('pricing', 'delivered'); times([['pricing', 'delivered', '1m ago']]); worked('6m 10s') }, 1600)],
      // you mark that result done, for its pearls
      [2300, () => point($('.done', paid))],
      [0, () => { press(); pay() }],
      [3400, () => arrive(7, () => { card('signin', 'waiting'); worked('9m 23s') })],
      [2600, () => point($('.choice.first', ask))],
      [0, () => { ask.classList.add('is-pressing'); press() }],
      [460, () => {
        ask.classList.remove('is-pressing')
        morph(ask, () => ask.classList.add('is-answered'))
        arrive(8)
        card('signin', 'working', 'Pushing the fix to main.')
        worked('10m 5s')
        away()
      }],
      [3400, () => arrive(9, () => { card('signin', 'delivered'); times([['signin', 'delivered', '1m ago']]); worked('12m 40s') }, 1500)],
      [3400, () => arrive(10, () => { card('invoices', 'delivered'); times([['invoices', 'delivered', '1m ago'], ['signin', 'delivered', '5m ago']]) }, 1600)],
    ]
    // The chat stands empty before it is seen, its caret already blinking where you type, so nothing jumps as it comes
    // into view and nothing has to happen before the first letter. Between two plays it fades out, is set back, and
    // fades in again
    const stage = [$('.a-rows', demo), $('.cards', demo)]
    const reset = () => {
      due = []
      for (const el of $$('[data-at]', demo)) { el.classList.add('is-out'); el.classList.remove('is-in', 'is-typing', 'is-said') }
      ask.classList.remove('is-answered', 'is-pressing')
      sent.classList.remove('is-read')
      box.classList.remove('is-typed', 'is-sending')
      box.classList.add('is-focus')
      field.textContent = field.dataset.ph
      for (const el of [ptr, plus, halo, mark, ...cards, ...$$('.done', demo)]) for (const move of el.getAnimations()) move.cancel()
      for (const el of $$('.fly', demo)) el.remove()
      for (const row of $$('.btns', demo)) row.classList.remove('is-marked', 'is-paid', 'is-settled', 'is-alone')
      for (const figure of $$('em[data-pay]', demo)) figure.textContent = figure.dataset.pay
      tot.classList.remove('is-on')
      for (const it of cards) { it.classList.remove('is-done'); it.dataset.state = 'working'; const now = $('[data-now]', it); now.textContent = now.dataset.now; $('[data-t="working"]', it).textContent = '1s' }
      count()
    }
    const play = (step = 0, after = 0) => {
      if (!step) began = clock
      if (step === script.length) return later(after + 5500, again)
      later(after + script[step][0], () => play(step + 1, script[step][1]() || 0))
    }
    const dim = to => stage.map(el => el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: to }], { duration: 320, fill: 'forwards' }))
    // a play that is watched to its end takes a breath before your message is typed again
    const again = () => {
      due = []
      dim(0)
      later(340, () => { reset(); dim(1); play(0, 700) })
    }
    // Out of view for more than a few seconds, it is set back there and then, in the page's own time as the film's
    // clock stands still: so coming back to it is the first letter at once, never a wait for the film to wind back
    const rewind = () => {
      if (clock === began) return
      due = []
      dim(0)[0].onfinish = () => { reset(); dim(1); play() }
    }
    reset()
    play()
    // It is watched from the moment the place you type in reaches the bottom of the window, a little before its words
    // can be read, until none of it shows: back within a few seconds, the film goes on from where it stood
    new IntersectionObserver(entries => {
      const { isIntersecting } = entries[entries.length - 1]
      if (isIntersecting === watched) return
      watched = isIntersecting
      clearTimeout(idle)
      if (!watched) return void (idle = setTimeout(rewind, 5000))
      last = performance.now()
      frame ||= requestAnimationFrame(tick)
    }, { rootMargin: '0px 0px 80px' }).observe(box)
  }

  // ---- The agents' screens play their short films only while they are in view, each time from the start ----
  const screens = $('.scr')
  if (screens && 'IntersectionObserver' in window && !still) new IntersectionObserver(([entry]) => screens.classList.toggle('is-live', entry.isIntersecting), { threshold: 0.2 }).observe(screens)

  // ---- A picture comes in as it is reached: its pieces rise a little and the timeline's bars draw. Where motion is
  // turned down, or the browser can't tell what is in view, everything is simply there ----
  const pictures = $$('[data-seen]')
  if (pictures.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('rv')
    const reached = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('is-seen')
      reached.unobserve(entry.target)
    }), { threshold: 0.2 })
    pictures.forEach(picture => reached.observe(picture))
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
