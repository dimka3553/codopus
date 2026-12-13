// codopus.ai's homepage: the copy buttons, the newest version of the app, and the chat that plays in the product view.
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
  const SHOWN = 6
  ;(async () => {
    let page
    try {
      const answer = await fetch('/app/version.json')
      if (answer.ok) page = await answer.json()
    } catch {}
    if (!page || typeof page.version !== 'string') return
    const disk = (page.files ?? []).find(file => file.kind === 'dmg' && file.arch === 'arm64' && /^Codopus-[0-9.]+-arm64\.dmg$/.test(file.name))
    const facts = [`Version ${page.version}`, day(page.date), 'For Macs with an Apple chip', disk && `${Math.round(disk.size / 1e6)} MB`].filter(Boolean).join(' · ')
    for (const line of $$('[data-newest]')) line.textContent = facts
    // straight to the file, without the hop through /app/download
    if (disk) for (const link of $$('[data-download]')) link.href = `/app/${disk.name}`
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

  // ---- The product view: its chat plays once when it comes into view, each line arriving in turn ----
  const demo = $('#demo')
  if (demo && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
})()
