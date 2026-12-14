// codopus.ai/app/<file> and codopus.ai/app.sh: the Codopus app's files. They are kept beside this repository's releases on
// GitHub: each version's big files (the .dmg, .zip, .exe, .AppImage, .deb, block maps, light packages) in the release app-v<version>, and
// the small ones that say which version is the newest in the release app-latest. A big file is sent on to where it is kept; a
// small one is answered here, so the page can read it and the install line and installed apps have one address, codopus.ai/app
const RELEASES = 'https://github.com/dimka3553/codopus/releases/download'

const SMALL = {
  'version.json': 'application/json; charset=utf-8',
  'latest-mac.yml': 'text/yaml; charset=utf-8',
  'latest.yml': 'text/yaml; charset=utf-8',
  'latest-linux.yml': 'text/yaml; charset=utf-8',
  'latest-linux-arm64.yml': 'text/yaml; charset=utf-8',
  SHA256SUMS: 'text/plain; charset=utf-8',
  'app.sh': 'text/plain; charset=utf-8',
}
const LIGHT = /^codopus-light-[a-z0-9]+-[a-z0-9]+\.json$/
// Codopus-1.2.3-arm64.dmg, Codopus-1.2.3-arm64.zip.blockmap, Codopus-light-1.2.3-darwin-arm64.tar.gz, Codopus-1.2.3-x64.exe
const BUILT = /^Codopus-(?:light-)?(\d+\.\d+\.\d+)-[A-Za-z0-9][A-Za-z0-9.-]*$/
// An AppImage's name carries no version, so an installed one is replaced in place: it is the version its feed names
const APPIMAGE = /^Codopus-(x86_64|arm64)\.AppImage(?:\.blockmap)?$/
const FEED_OF = { x86_64: 'latest-linux.yml', arm64: 'latest-linux-arm64.yml' }

// Where a file of the app is: { to } for a big one, { from, type } for a small one, null for anything else
const placeOf = file => {
  const built = BUILT.exec(file)
  if (built) return { to: `${RELEASES}/app-v${built[1]}/${file}` }
  const type = Object.hasOwn(SMALL, file) ? SMALL[file] : LIGHT.test(file) ? SMALL['version.json'] : undefined
  return type ? { from: `${RELEASES}/app-latest/${file}`, type } : null
}

// How long the answers that name the newest version are kept: a new version is what everyone gets within half a minute of
// going out. No stale answer is served while a fresh one is fetched, or the first visit after a quiet spell, in each region,
// is offered the version before: the install line then installs it and the Download button gives its .dmg.
const FRESH = 'public, s-maxage=30'

// The file's text, null when no version is out yet, undefined when GitHub could not be asked (tried twice, 5 s each)
const read = async url => {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) })
      if (r.ok) return await r.text()
      if (r.status === 404) return null
    } catch {}
  }
  return undefined
}

// What a Windows or Linux update feed offers: its version and files, as version.json lists files. A .deb's amd64 and an
// AppImage's x86_64 are x64 there. Only names this page can send on are kept.
const OTHER = /^Codopus-(?:\d+\.\d+\.\d+-)?(arm64|x64|amd64|x86_64)\.(exe|AppImage|deb)$/
export const offeredBy = text => {
  const version = /^version: '?(\d+\.\d+\.\d+)'?$/m.exec(text ?? '')?.[1]
  if (!version) return []
  const files = []
  for (const line of text.split('\n')) {
    const name = /^\s+- url: (\S+)$/.exec(line)?.[1]
    const found = name && OTHER.exec(name)
    if (name) files.push(found && (BUILT.exec(name)?.[1] ?? version) === version
      ? { name, arch: found[1].replace(/^(?:amd64|x86_64)$/, 'x64'), kind: found[2], version } : {})
    const size = /^\s+size: (\d+)$/.exec(line)?.[1]
    if (size && files.length && files.at(-1).name) files.at(-1).size ??= Number(size)
  }
  return files.filter(file => file.name)
}

// version.json as the page reads it: the Mac app's own list, and for Windows and Linux what their update feeds offer at this
// moment, each file with its version. A feed is put out only once its files are, and stays as it is when a newer Mac version
// goes out before their builds of it, so the page never names a file that is not there and keeps offering the last one that is.
export const withOthers = (text, feeds) => {
  let page
  try { page = JSON.parse(text) } catch {}
  if (!page || !Array.isArray(page.files)) return text
  const others = feeds.flatMap(offeredBy)
  const mac = page.files.filter(file => !['exe', 'AppImage', 'deb'].includes(file?.kind))
  return `${JSON.stringify({ ...page, files: [...mac, ...others] }, null, 2)}\n`
}

export default async function handler(req, res) {
  const asked = String(req.query.file ?? '').slice(0, 120)
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  // codopus.ai/app/download: the newest version's .dmg, whatever its number, for the page's Download button
  if (asked === 'download') {
    const text = await read(`${RELEASES}/app-latest/version.json`)
    let disk
    try { disk = JSON.parse(text).files.find(file => file.kind === 'dmg' && file.arch === 'arm64' && BUILT.test(file.name)) } catch {}
    const to = disk && placeOf(disk.name)?.to
    res.setHeader('Cache-Control', to ? FRESH : 'no-store')
    res.setHeader('Location', to ?? '/app#install')
    return res.status(302).send(`${to ?? '/app#install'}\n`)
  }
  // codopus.ai/app/windows and /app/linux: the newest installer that is out for each (Linux: the x64 AppImage), for links
  // that outlive a version, such as the release posts. Before a system's first version they lead to the page.
  if (asked === 'windows' || asked === 'linux') {
    const text = await read(`${RELEASES}/app-latest/${asked === 'windows' ? 'latest.yml' : 'latest-linux.yml'}`)
    const file = offeredBy(text).find(file => file.kind === (asked === 'windows' ? 'exe' : 'AppImage') && file.arch === 'x64')
    const to = file && `${RELEASES}/app-v${file.version}/${file.name}`
    res.setHeader('Cache-Control', to ? FRESH : 'no-store')
    res.setHeader('Location', to ?? '/app#install')
    return res.status(302).send(`${to ?? '/app#install'}\n`)
  }
  const appImage = APPIMAGE.exec(asked)
  if (appImage) {
    const text = await read(`${RELEASES}/app-latest/${FEED_OF[appImage[1]]}`)
    const version = text && /^version: '?(\d+\.\d+\.\d+)'?$/m.exec(text)?.[1]
    if (!version) {
      res.setHeader('Cache-Control', text === undefined ? 'no-store' : 'public, s-maxage=30')
      return res.status(text === undefined ? 502 : 404).send(text === undefined
        ? 'The Codopus app could not be reached just now. Try again in a moment.\n'
        : 'No version of the Codopus app is out for Linux yet.\n')
    }
    // Named by the feed, which changes with each version: kept as briefly as the feed itself
    const to = `${RELEASES}/app-v${version}/${asked}`
    res.setHeader('Cache-Control', FRESH)
    res.setHeader('Location', to)
    return res.status(302).send(`${to}\n`)
  }
  const place = placeOf(asked)
  if (!place) {
    res.setHeader('Cache-Control', 'public, s-maxage=300')
    return res.status(404).send('Codopus has no such file. The app is at https://www.codopus.ai/app\n')
  }
  // A version's files never change, so where they are can be remembered for a day
  if (place.to) {
    res.setHeader('Cache-Control', 'public, s-maxage=86400')
    res.setHeader('Location', place.to)
    return res.status(302).send(`${place.to}\n`)
  }
  const [text, ...feeds] = await Promise.all([place.from, ...(asked === 'version.json'
    ? Object.keys(SMALL).filter(name => /^latest(?!-mac).*\.yml$/.test(name)).map(name => `${RELEASES}/app-latest/${name}`) : [])].map(read))
  if (text === undefined) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).send('The Codopus app could not be reached just now. Try again in a moment.\n')
  }
  if (text === null) {
    res.setHeader('Cache-Control', 'public, s-maxage=30')
    return res.status(404).send('No version of the Codopus app is out yet.\n')
  }
  res.setHeader('Cache-Control', FRESH)
  res.setHeader('Content-Type', place.type)
  return res.status(200).send(feeds.length ? withOthers(text, feeds) : text)
}
