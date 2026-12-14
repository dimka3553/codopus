#!/usr/bin/env node
// Posts a release of this repository in Discord's #releases: what it changed, and for the app a download link for each
// system. Run by .github/workflows/discord-release.yml for each published release, with the release as JSON in RELEASE and
// the channel's webhook in DISCORD_RELEASES_WEBHOOK; without the webhook it prints the post and sends nothing.
const APP = 'https://www.codopus.ai/app'
const LINES = 12

const older = (a, b) => {
  const [left, right] = [a, b].map(version => version.split('.').map(Number))
  const at = left.findIndex((part, index) => part !== right[index])
  return at !== -1 && left[at] < right[at]
}

// The app: every version since the one released before it (versions that arrive while one builds are never built, and the
// next holds them), newest first, and a link for each system that has a build out
export const appPost = (version, page, before) => {
  const lines = (page.versions ?? [])
    .filter(entry => !older(version, entry.version) && (!before || older(before, entry.version)))
    .map(entry => `- ${entry.line}`)
  const has = kind => (page.files ?? []).some(file => file.kind === kind)
  const links = [
    `[Mac](${APP}/download)`,
    has('exe') && `[Windows](${APP}/windows)`,
    has('AppImage') && `[Linux](${APP}/linux)`,
    `[all downloads](${APP})`,
  ].filter(Boolean)
  const others = [has('exe') && 'Windows', has('AppImage') && 'Linux'].filter(Boolean).join(' and ')
  return {
    title: `Codopus app ${version}`,
    url: APP,
    description: [
      [...lines.slice(0, LINES), lines.length > LINES ? `- and ${lines.length - LINES} more` : ''].filter(Boolean).join('\n'),
      `**Download:** ${links.join(' · ')}`,
      `Installed apps update by themselves.${others ? ` The ${others} builds of this version follow the Mac app by about half an hour; until then their links give the version before.` : ''}`,
    ].filter(Boolean).join('\n\n'),
  }
}

// The plugin: the "What changed" part of its release notes
export const pluginPost = release => {
  const version = release.tag_name.replace(/^v/, '')
  const part = /^## What changed[^\n]*\n+([\s\S]*?)(?=\n\S[^\n]*\n*$|\n(?!- |\s)|$)/m.exec(release.body ?? '')?.[1] ?? ''
  const lines = part.split('\n').filter(line => line.startsWith('- '))
  return {
    title: `Codopus plugin ${version}`,
    url: 'https://www.codopus.ai/changelog.html',
    description: [
      [...lines.slice(0, LINES), lines.length > LINES ? `- and ${lines.length - LINES} more` : ''].filter(Boolean).join('\n'),
      'It updates by itself. [Every version](https://www.codopus.ai/changelog.html)',
    ].filter(Boolean).join('\n\n'),
  }
}

const main = async () => {
  const release = JSON.parse(process.env.RELEASE)
  const app = /^app-v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1]
  let post
  if (app) {
    // The release is made before its files are up: wait until the page names the version, as that is when it is out. A
    // version made for Windows and Linux alone never gets there, and is not announced.
    let page
    for (let tries = 0; tries < 60; tries++) {
      page = await fetch(`${APP}/version.json?at=${Date.now()}`).then(answer => answer.ok ? answer.json() : undefined).catch(() => undefined)
      if (typeof page?.version === 'string' && !older(page.version, app)) break
      page = undefined
      console.log(`progress: ${tries + 1}/60 waiting for the page to name ${app}`)
      await new Promise(done => setTimeout(done, 10_000))
    }
    if (!page) return console.log(`Nothing was posted: ${APP} did not name ${app} within ten minutes.`)
    const releases = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/releases?per_page=100`, {
      headers: process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {},
    }).then(answer => answer.json()).catch(() => [])
    const before = (Array.isArray(releases) ? releases : [])
      .map(entry => /^app-v(\d+\.\d+\.\d+)$/.exec(entry.tag_name)?.[1])
      .filter(version => version && older(version, app))
      .sort((a, b) => (older(a, b) ? 1 : -1))[0]
    post = appPost(app, page, before)
  } else if (/^v\d+\.\d+\.\d+$/.test(release.tag_name)) post = pluginPost(release)
  else return console.log(`Nothing was posted: ${release.tag_name} is not a version.`)

  const body = JSON.stringify({ embeds: [{ ...post, color: 0x0091ff }], allowed_mentions: { parse: [] } })
  if (!process.env.DISCORD_RELEASES_WEBHOOK) return console.log(body)
  const answer = await fetch(process.env.DISCORD_RELEASES_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
  if (!answer.ok) throw new Error(`Discord answered ${answer.status}`)
  console.log(`Posted ${post.title}.`)
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main()
