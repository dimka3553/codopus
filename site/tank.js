// codopus.ai: a player's tank as a visitor sees it, framed over the leaderboard. Plain script, no build step, loaded only when a
// tank is opened. It reads tank_public(p_name) and nothing else: a visitor looks and changes nothing.
// Everything is placed in the tank art's own 1200 x 675 units; the frame shows the tank's view of that art.
;(() => {
  const ART = '/tank-art/'
  const W = 1200, H = 675
  // a fish file unit is 1.8125 px of the tank (fish/sizes.json); Codopus's 136-unit frame is 150 px at stage scale 1, as in the app
  const FISH_PX = 1.8125, DECOR_PX = 1.25, CODOPUS_PX = 150 / 136
  const STAGE_LEVELS = [1, 5, 10, 20, 30, 45, 60, 75, 90, 100]
  const STAGE_SCALE = [0.45, 0.68, 0.8, 0.95, 1.07, 1.22, 1.34, 1.44, 1.54, 1.6]
  const STAGES = ['Hatchling', 'Little one', 'Kid', 'Teen', 'Grown-up', 'Senior', 'Elder', 'Ancient', 'Leviathan', 'Kraken']
  const SLOT_ORDER = ['effect', 'neck', 'held', 'glasses', 'hat']
  const TANK_NAMES = { bowl: 'Bowl', small: 'Small tank', medium: 'Medium tank', large: 'Large tank', reef: 'Reef', lagoon: 'Lagoon', trench: 'Ocean trench' }
  // Each tank's art: the part the frame shows (view), the water the overlays fill, where fish may swim, the sand line things stand
  // on and how far along it (floor), and how large decorations stand in it (smaller in the small tanks, which the frame shows closer)
  const TANKS = {
    bowl: { view: [250, 150, 700], water: [418, 196, 364, 300], swim: [452, 236, 748, 478], ground: 500, floor: [462, 738], decor: 0.5, round: true },
    small: { view: [236, 140, 728], water: [296, 182, 608, 352], swim: [306, 200, 894, 486], ground: 506, floor: [302, 898], decor: 0.72 },
    medium: { view: [130, 78, 945], water: [175, 134, 855, 430], swim: [186, 156, 1030, 526], ground: 548, floor: [180, 1026], decor: 0.85 },
    large: { view: [20, 10, 1160], water: [66, 74, 1088, 520], swim: [80, 104, 1142, 566], ground: 590, floor: [70, 1150], decor: 0.95 },
    reef: { view: [0, 0, 1200], water: [0, 0, 1200, 675], swim: [34, 66, 1166, 590], ground: 612, floor: [24, 1176], decor: 1 },
    lagoon: { view: [0, 0, 1200], water: [0, 0, 1200, 675], swim: [34, 66, 1166, 590], ground: 612, floor: [24, 1176], decor: 1 },
    trench: { view: [0, 0, 1200], water: [0, 0, 1200, 675], swim: [34, 66, 1166, 592], ground: 616, floor: [24, 1176], decor: 1 },
  }
  const SHOP = ['byte-minnow', 'pixel-tetra', 'null-guppy', 'lint-puffer', 'cache-clownfish', 'regex-eel', 'merge-carp', 'lambda-angelfish', 'async-betta', 'kernel-koi', 'hotfix-lionfish', 'firewall-arowana', 'legacy-coelacanth']
  const SWAYS = /seaweed|sea-grass|kelp|coral|anemone/
  // The drawn part of each file, measured from the art: fish [file width, x0, y0, x1, y1], decorations [width, height, x0, y0, x1, y1]
  const FISH_BOX = {"async-betta-golden":[96,13.3,12.5,77.5,55.5],"async-betta-hungry":[96,15.5,19,77,58],"async-betta-young":[96,37,22,61,44.5],"async-betta":[96,13.3,12.5,77.5,55.5],"byte-minnow-golden":[96,32.5,24.5,63,38.5],"byte-minnow-hungry":[96,33,27.5,62.5,40],"byte-minnow-young":[96,40,27.5,56,36],"byte-minnow":[96,32.5,24.5,63,38.5],"cache-clownfish-golden":[96,25,17.3,69,45],"cache-clownfish-hungry":[96,25.5,21,69,46],"cache-clownfish-young":[96,37,24,58,39],"cache-clownfish":[96,25,17.3,69,45],"firewall-arowana-golden":[192,37,44,157,84.5],"firewall-arowana-hungry":[192,39,46,157.5,93.5],"firewall-arowana-young":[192,73,55,118,73.5],"firewall-arowana":[192,37,44,157,84.5],"hotfix-lionfish-golden":[192,60,24.5,132.3,101],"hotfix-lionfish-hungry":[192,61,37,131.5,109],"hotfix-lionfish-young":[192,81,47,111,82.5],"hotfix-lionfish":[192,60,24.5,132.3,101],"kernel-koi-golden":[96,9,12.5,85,48],"kernel-koi-hungry":[96,10,17,85,51.5],"kernel-koi-young":[96,31.5,22.3,64,40],"kernel-koi":[96,9,12.5,85,48],"lambda-angelfish-golden":[96,24,1.3,67,61],"lambda-angelfish-hungry":[96,24.3,8.3,67,62],"lambda-angelfish-young":[96,37,16,56,47],"lambda-angelfish":[96,24,1.3,67,61],"legacy-coelacanth-golden":[192,29.5,21,160,98],"legacy-coelacanth-hungry":[192,32,34,159.3,103],"legacy-coelacanth-young":[192,70,44,121,80],"legacy-coelacanth":[192,29.5,21,160,98],"lint-puffer-golden":[96,27.3,16.5,64,47.5],"lint-puffer-hungry":[96,28,18.5,64,50],"lint-puffer-young":[96,38,22.5,56,41.5],"lint-puffer":[96,27.3,16.5,64,47.5],"merge-carp-golden":[96,19,14.3,75,47],"merge-carp-hungry":[96,19.5,18.5,75,49],"merge-carp-young":[96,35,23,60,40],"merge-carp":[96,19,14.3,75,47],"null-guppy-golden":[96,28.5,21.5,66.5,43],"null-guppy-hungry":[96,29.5,25.5,66.5,45],"null-guppy-young":[96,38,26,58,39],"null-guppy":[96,28.5,21.5,66.5,43],"pixel-tetra-golden":[96,30.3,22,64.5,41],"pixel-tetra-hungry":[96,30.5,26,64,42],"pixel-tetra-young":[96,39,26,56,37.5],"pixel-tetra":[96,30.3,22,64.5,41],"regex-eel-golden":[96,15,23.5,84.5,41],"regex-eel-hungry":[96,15,24.5,84,48.5],"regex-eel-young":[96,34,28,64,37],"regex-eel":[96,15,23.5,84.5,41],"bitflip-lionfish":[96,22.3,3.5,74,58.5],"bitmap-minnow":[96,31.5,24,63.5,39],"cache-miss-minnow":[96,31.5,24,63.5,39],"captcha-tetra":[96,28.5,21,66,42],"cherry-pick-carp":[96,13.5,2,80,50],"closure-eel":[96,10,22.3,90,43],"compiled-eel":[96,10,22.3,90,43],"conflict-guppy":[96,27,21,68,44],"diff-eel":[96,10,22.3,90,43],"microkernel-minnow":[96,31.5,24,63.5,39],"monkeypatch-angelfish":[96,25.3,3.5,66,59],"monorepo-koi":[96,8,12,86,48.5],"nullable-puffer":[96,26,16,63,47],"panic-puffer":[96,28,17,63,47],"parser-puffer":[96,28,17,63,47],"prefetch-clownfish":[96,0,14,70.5,53.5],"prettier-tetra":[96,28.5,23,66,42],"promise-betta":[96,13,12.5,78,55],"rate-limit-betta":[96,13,12.3,78,56],"rootkit-arowana":[96,3,17,94,48],"shader-angelfish":[96,25.3,3.5,66,59],"sprite-clownfish":[96,23.3,16.3,70.5,46],"undefined-betta":[96,13,12.3,78,56],"void-minnow":[96,29.5,24,63.5,39],"zero-day-dragonfish":[96,3,3,96,48]}
  const DECOR_BOX = {"anchor":[96,96,7,8,81.5,93],"auto-feeder":[96,96,12,6,84,94],"beach-ball":[96,96,20,20,76,76],"bioluminescent-cave-day":[288,192,18,40.5,270.3,187.5],"bioluminescent-cave-night":[288,192,18,13.3,270.3,187.5],"brain-coral":[96,96,14,47,82,93.5],"branch-coral":[96,96,8.3,16,88,92],"bubble-stone":[96,96,25.5,11,71,92],"cable-kelp":[192,192,55.5,7,135,182.3],"crystal-geode":[192,192,5,20,188,184.5],"data-centre-ruins":[288,192,16,27,274.3,182.3],"diving-helmet":[96,96,10,5,86,94],"fan-coral":[96,96,17,13.3,85.5,91],"floppy-disk-reef":[192,192,19,29,175,187.5],"git-branch-coral":[192,192,49,5,143,179],"golden-codopus-statue":[192,192,21,2,171,186],"golden-data-temple":[288,192,24.3,2,264,182],"hatch-day-cake":[96,96,16,9,80,93],"keycap-stepping-stones":[192,192,4,118,188,182],"lantern":[96,96,22.5,0.5,73.5,90],"pebble-pile":[96,96,10.3,50.5,84,94],"pumpkin-coral":[96,96,15,27.5,81,93],"rock-arch":[192,192,19,26,175,187.5],"sea-anemone":[96,96,17,32,79.5,91],"sea-grass":[96,96,11,12,83,92],"seaweed-bunch":[96,96,14,25,83,91.5],"server-castle":[192,192,22,1,170,184.5],"shells-and-sand-dollar":[96,96,10.5,53,87.5,91],"shipwreck":[288,192,8,16.3,284,192],"small-rock":[96,96,9,46,81,93],"starfish":[96,96,14.5,25,81,91],"sunken-satellite":[192,192,0,64,182.3,182.3],"tall-seaweed":[96,96,21,11,79,92],"terminal-cave":[288,192,16,46,272.3,187.5],"treasure-chest-closed":[96,96,12.5,24,83.5,94],"treasure-chest-open":[96,96,12.5,12,92,94],"tube-coral":[96,96,15,24,80.5,93],"volcano-vent":[192,192,14,2,163,183],"winter-coral":[96,96,13.3,22,90.5,92]}
  const WARDROBE = ["aviators",  "bandana",  "baseball-cap",  "beanie",  "bow-tie",  "bubble-trail",  "bucket-hat",  "captains-hat",  "chefs-hat",  "coffee-mug",  "crown",  "gold-chain",  "golden-halo",  "hard-hat",  "headphones",  "medal",  "monocle",  "necktie",  "orbiting-pearls",  "party-hat",  "pirate-tricorn",  "pixel-shades",  "propeller-beanie",  "round-glasses",  "rubber-duck",  "scarf",  "sunglasses",  "tiny-umbrella",  "top-hat",  "trident",  "wizard-hat"]
  const COVE_BOX = { 'breeding-cove-small': [192, 192, 14, 72, 176, 176], 'breeding-cove-big': [192, 192, 7.5, 66, 186, 176] }
  const CODOPUS_BOX = [1.3, 10, 95, 86] // the idle pose's body in its frame (-16 -40 128 136); his feet are at y 86

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const dash = id => String(id ?? '').toLowerCase().replace(/_/g, '-')
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
  const stageNo = (level, stage) => {
    const named = STAGES.findIndex(s => s.toLowerCase() === String(stage ?? '').toLowerCase())
    if (named >= 0) return named + 1
    return Math.max(1, STAGE_LEVELS.filter(from => (Number(level) || 1) >= from).length)
  }
  // The same tank every time it opens: a small seeded random from the name
  const seeded = text => {
    let h = 1779033703
    for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353) >>> 0
    return () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  }
  const list = v => Array.isArray(v) ? v : []
  const count = v => Array.isArray(v) ? v.length : Math.max(0, Math.floor(Number(v) || 0))

  // ---- the answer, read leniently: tank_public(p_name) -> null, or {name, level, stage, tank, night, wearing, decorations, fish, cove, hatch_day} ----
  const readTank = (t, name) => {
    if (!t || typeof t !== 'object') return null
    const size = TANKS[t.tank] ? t.tank : TANKS[t.tank_size] ? t.tank_size : 'small'
    const level = Math.max(1, Math.floor(Number(t.level) || 1))
    const stage = stageNo(level, t.stage)
    const wearing = t.wearing && typeof t.wearing === 'object' ? t.wearing : {}
    const decor = list(t.decorations ?? t.decor).map(d => typeof d === 'string' ? d : d && (d.id || d.item)).filter(Boolean)
    const fish = list(t.fish).filter(f => f && f.species)
    const cove = t.cove && typeof t.cove === 'object' ? { size: t.cove.size === 'big' ? 'big' : 'small', pairs: count(t.cove.pairs), eggs: count(t.cove.eggs) } : null
    const chestOpen = !!t.chest_open || (t.level_up_at && Date.now() - Date.parse(t.level_up_at) < 864e5)
    return { name: String(t.name || name), level, stage, stageName: STAGES[stage - 1], size, night: !!t.night, wearing, decor, fish, cove, chestOpen, hatchDay: !!t.hatch_day }
  }

  // ---- what each fish looks like: young fish are drawn small and grow, golden and hungry ones use their own art ----
  const fishLook = f => {
    const id = dash(f.species)
    const shop = SHOP.includes(id)
    if (!FISH_BOX[id]) return null
    const growth = clamp(Number(f.growth) || 0, 0, 1)
    const grown = !!f.grown || growth >= 1
    const share = grown ? 1 : 0.45 + 0.4 * growth // of a grown fish's length
    const adult = FISH_BOX[id], adultLen = adult[3] - adult[1]
    let file = id, scale = share
    if (shop && f.golden) file = id + '-golden'
    else if (shop && f.hungry && !grown) file = id + '-hungry'
    else if (shop && !grown) { file = id + '-young'; const y = FISH_BOX[file]; scale = share * adultLen / (y[3] - y[1]) }
    const box = FISH_BOX[file] || adult
    const fw = box[0], fh = fw * 2 / 3, px = FISH_PX * scale
    const cx = fw / 2, cy = fh / 2
    return {
      url: ART + (shop ? 'fish/' : 'hybrids/') + file + '.svg',
      w: fw * px, h: fh * px,
      half: Math.max(cx - box[1], box[3] - cx) * px, // half its drawn length, either way it faces
      up: (cy - box[2]) * px, down: (box[4] - cy) * px,
      len: (box[3] - box[1]) * px,
      big: fw > 96, hungry: !!f.hungry && !grown, golden: !!f.golden,
    }
  }

  // ---- the stage: built once per answer ----
  const build = (t, rnd) => {
    const g = TANKS[t.size]
    const [vx, vy, vw] = g.view, k = W / vw
    const [wx, wy, ww, wh] = g.water
    const cx = wx + ww / 2
    const plateTop = vy + 606 / k // the frame's name plate, in the tank's units
    const u = CODOPUS_PX * STAGE_SCALE[t.stage - 1]
    const feet = Math.min(g.ground - 4, plateTop - 6)
    const out = { g, k, parts: [], fish: [], cx }
    const add = (html, z) => out.parts.push([z, html])

    // the water: the tank by day or night, the light rays by day, the surface and the bubbles in front
    add(`<img class="tk-fill" src="${ART}tanks/${t.size}-${t.night ? 'night' : 'day'}.svg" alt="" decoding="async">`, 0)
    const box = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`
    // the overlays keep the art's 16:9 at the water's width (an SVG never stretches), cut to the water
    const oh = ww * H / W, over = `width:${ww}px;height:${oh.toFixed(1)}px`
    if (!t.night) add(`<div class="tk-over" style="${box(wx, wy, ww, wh)}"><img class="tk-rays" src="${ART}tanks/light-rays.svg" alt="" style="${over}"><img class="tk-rays tk-rays-b" src="${ART}tanks/light-rays.svg" alt="" style="${over}"></div>`, 1)
    const period = 150 / W * ww
    const surf = `<img src="${ART}tanks/surface.svg" alt="" style="${over}">`
    add(`<div class="tk-surf" style="${box(wx, wy, ww, oh * 52 / H)}"><div class="tk-surf-track" style="--p:${(-period).toFixed(2)}px;width:${ww * 2}px">${surf}${surf}</div></div>`, 90)

    // the decorations and the breeding cove, standing on the sand: the biggest at the ends and a little further back, his place kept clear
    const things = t.decor.map(id => {
      let file = dash(id)
      if (file === 'treasure-chest') file = t.chestOpen ? 'treasure-chest-open' : 'treasure-chest-closed'
      if (file === 'bioluminescent-cave') file = 'bioluminescent-cave-' + (t.night ? 'night' : 'day')
      const b = DECOR_BOX[file]
      return b && { id: file, url: ART + 'decor/' + file + '.svg', b }
    }).filter(Boolean)
    if (t.cove) { const file = 'breeding-cove-' + t.cove.size; things.push({ id: file, url: ART + 'hybrids/' + file + '.svg', b: COVE_BOX[file], cove: true }) }
    const DP = DECOR_PX * g.decor
    const [left, right] = g.floor
    const gap = (CODOPUS_BOX[2] - CODOPUS_BOX[0]) * u / 2 + 48
    const spots = []
    const n = things.length
    if (n) {
      const zoneL = Math.max(0, cx - gap - left), zoneR = Math.max(0, right - cx - gap), span = zoneL + zoneR
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) / n * span
        spots.push(s < zoneL ? left + s : cx + gap + (s - zoneL))
      }
    }
    const byEdge = spots.slice().sort((a, b) => Math.abs(b - cx) - Math.abs(a - cx))
    const bySize = things.slice().sort((a, b) => (b.cove - a.cove) || (b.b[0] * b.b[1] - a.b[0] * a.b[1]))
    bySize.forEach((d, i) => {
      const [fw, fh, x0, y0, x1, y1] = d.b, big = fw > 96
      let x = byEdge[i]
      const half = (x1 - x0) / 2 * DP
      x = half * 2 >= right - left ? (left + right) / 2 : clamp(x, left + half, right - half) // inside the glass
      const ground = g.ground + ((big ? -10 : 4) + (i % 3) * 3) * g.decor
      const w = fw * DP, h = fh * DP
      const lx = x - (x0 + x1) / 2 * DP, top = ground - y1 * DP
      const sway = SWAYS.test(d.id) && !/brain/.test(d.id)
      const dur = (3.8 + rnd() * 2.4).toFixed(2), delay = (-rnd() * 5).toFixed(2), angle = (big ? 0.7 : 1.4 + rnd() * 0.8).toFixed(2)
      const swayStyle = sway ? ` tk-sway" style="--d:${dur}s;--dl:${delay}s;--r:${angle}deg;transform-origin:${((x0 + x1) / 2 / fw * 100).toFixed(1)}% ${(y1 / fh * 100).toFixed(1)}%` : ''
      add(`<div class="tk-thing" style="${box(lx, top, w, h)}"><div class="tk-thing-in${swayStyle}"><img src="${d.url}" alt="" decoding="async"></div></div>`, 10 + ground / 10)
      if (d.cove && t.cove.eggs) {
        const eggs = Math.min(t.cove.eggs, 6), ew = 96 * DP * 0.42
        for (let e = 0; e < eggs; e++) {
          const ex = x + (e - (eggs - 1) / 2) * ew * 0.62, ey = ground + 6 + (e % 2) * 3
          add(`<img class="tk-thing tk-egg" src="${ART}hybrids/egg-state-laid.svg" alt="" style="${box(ex - ew / 2, ey - ew * 0.9, ew, ew)};--dl:${(-e * 0.7).toFixed(1)}s">`, 10 + ey / 10)
        }
      }
      if (d.id === 'bubble-stone') out.stone = { x, top: top + y0 * DP + 6 * g.decor }
    })

    // Codopus in his idle pose at his stage's size, wearing his pieces, floating a little over the sand
    const pose = t.stage === 1 ? 'hatchling' : 'idle'
    const layers = SLOT_ORDER.map(slot => {
      const id = t.wearing[slot]
      if (!id || typeof id !== 'string' || !WARDROBE.includes(dash(id))) return ''
      if (pose === 'hatchling' && slot === 'hat') return ''
      return `<image href="${ART}wardrobe/${dash(id)}.svg" x="-16" y="-40" width="128" height="136"/>`
    }).join('')
    const cw = 128 * u, ch = 136 * u
    const bodyW = (CODOPUS_BOX[2] - CODOPUS_BOX[0]) * u
    add(`<img class="tk-shadow tk-codo-shadow" src="${ART}kit/float-shadow.svg" alt="" style="${box(cx - bodyW * 0.55, feet - bodyW * 0.07, bodyW * 1.1, bodyW * 0.275)}">`, 30)
    add(`<div class="tk-codo" style="${box(cx - (48 + 16) * u, feet - (86 + 40) * u, cw, ch)}"><div class="tk-codo-float"><svg viewBox="-16 -40 128 136" aria-hidden="true"><image href="${ART}codopus/${pose}.svg" x="-16" y="-40" width="128" height="136"/>${layers}</svg></div></div>`, 50)

    // the fish: the big ones and half the rest behind him, the others in front; each with its shadow on the sand when low
    t.fish.forEach((f, i) => {
      const look = fishLook(f)
      if (!look) return
      const back = look.big || rnd() < 0.5
      const fish = { look, i, z: back ? 40 : 60 }
      out.fish.push(fish)
      add(`<img class="tk-shadow tk-fish-shadow" data-shadow="${out.fish.length - 1}" src="${ART}kit/float-shadow.svg" alt="" style="width:${look.len.toFixed(1)}px;height:${(look.len * 0.25).toFixed(1)}px;top:${(g.ground - look.len * 0.125 - 2).toFixed(1)}px">`, 9)
      add(`<div class="tk-fish${look.golden ? ' is-golden' : ''}" data-fish="${out.fish.length - 1}" style="width:${look.w.toFixed(1)}px;height:${look.h.toFixed(1)}px;margin:${(-look.h / 2).toFixed(1)}px 0 0 ${(-look.w / 2).toFixed(1)}px"><img src="${look.url}" alt="" decoding="async"></div>`, fish.z)
    })

    // bubbles: two quiet columns near the sides, and a busier one over a bubble stone
    const columns = [[wx + ww * 0.137, g.ground - 14, 3], [wx + ww * 0.888, g.ground - 20, 3]]
    if (out.stone) columns.push([out.stone.x, out.stone.top, 5])
    const surface = wy + wh * 0.06
    columns.forEach(([x, y, many], c) => {
      const rise = surface - y, dur = Math.abs(rise) / (46 + rnd() * 14)
      for (let b = 0; b < many; b++) {
        const size = 0.4 + rnd() * 0.45
        const style = `left:${(x - 15 + (rnd() - 0.5) * 16).toFixed(1)}px;top:${(y - 15).toFixed(1)}px;--rise:${rise.toFixed(1)}px;--d:${dur.toFixed(2)}s;--dl:${(-(b / many) * dur - rnd() * 1.5).toFixed(2)}s;--w:${(1.2 + rnd() * 0.8).toFixed(2)}s;--a:${(3 + rnd() * 4).toFixed(1)}px;--s:${size.toFixed(2)}`
        add(`<div class="tk-bub" style="${style}"><div class="tk-bub-w"><div class="tk-bub-i"><img src="${ART}tanks/bubbles.svg" alt=""></div></div></div>`, 80)
      }
    })
    if (t.night) add('<div class="tk-night"></div>', 85)

    out.parts.sort((a, b) => a[0] - b[0])
    out.html = out.parts.map(p => p[1]).join('')
    out.feet = feet
    // fish swim round him and what he wears (a hat reaches 30 units over his head)
    const tall = (86 + (t.wearing.hat ? 30 : 0) - CODOPUS_BOX[1]) * u
    out.codo = { x: cx, y: feet - tall / 2, look: { half: bodyW * 0.75 + 16, up: tall / 2 + 14, down: tall / 2, len: 1e9 } }
    return out
  }

  // ---- the fish swimming: one loop at 30 frames a second at most, run only while the tank is on screen ----
  const school = (stage, built, rnd, still) => {
    const { g } = built
    const [sx0, sy0, sx1, sy1] = g.swim
    const els = [...stage.querySelectorAll('.tk-fish')]
    const shadows = [...stage.querySelectorAll('.tk-fish-shadow')]
    const mid = (sy0 + sy1) / 2
    const inside = (fish, x, y) => {
      const { look } = fish
      const lo = sx0 + look.half + 6, hi = sx1 - look.half - 6
      const top = sy0 + look.up + 4, bottom = Math.min(sy1, g.ground - 18) - look.down
      x = clamp(x, lo, Math.max(lo, hi)); y = clamp(y, top, Math.max(top, bottom))
      if (g.round) { // the bowl: keep to the ellipse inside it
        const ex = (sx1 - sx0) / 2 - look.half, ey = (sy1 - sy0) / 2 - look.up, ox = (sx0 + sx1) / 2, oy = (sy0 + sy1) / 2
        const dx = (x - ox) / Math.max(10, ex), dy = (y - oy) / Math.max(10, ey), d = Math.hypot(dx, dy)
        if (d > 1) { x = ox + dx / d * ex; y = oy + dy / d * ey }
      }
      return [x, y]
    }
    // each fish its own depth to come back to, spread from the top of the water to the bottom
    const lanes = built.fish.map((_, n) => (n + 0.5) / built.fish.length).sort(() => rnd() - 0.5)
    const fish = built.fish.map((f, n) => {
      const el = els[n], sh = shadows[n]
      const size = f.look.len
      const home = f.look.hungry ? 0.72 + rnd() * 0.2 : 0.08 + lanes[n] * 0.84
      const o = Object.assign(f, {
        el, sh, home,
        speed: (f.look.hungry ? 0.55 : 1) * clamp(62 - size * 0.14, 28, 54) * (0.8 + rnd() * 0.4), // the big ones glide
        agility: f.look.big ? 1.1 : 1.8 + rnd() * 0.8,
        wig: 2.4 + rnd() * 1.6, ph: rnd() * 6.28, bob: 0.5 + rnd() * 0.5,
        vx: 0, vy: 0, pause: 0, leg: 1,
      })
      const [x, y] = inside(o, sx0 + (n + 0.5 + (rnd() - 0.5) * 0.8) / built.fish.length * (sx1 - sx0), sy0 + home * (sy1 - sy0))
      o.x = x; o.y = y
      o.face = rnd() < 0.5 ? 1 : -1; o.turn = o.face
      return o
    })
    const near = (o, p, x, y) => Math.abs(x - p.x) < (o.look.half + p.look.half) * 1.1 && Math.abs(y - p.y) < (o.look.up + o.look.down + p.look.up + p.look.down) * 0.6
    const pick = (o, away) => {
      // somewhere along its depth, not where another fish is going; away from a fish crowding it
      for (let tries = 0; tries < 6; tries++) {
        const far = (sx1 - sx0) * (0.25 + rnd() * 0.55)
        // a fish in the way that swims on is passed going the other way; one that stays is left behind
        const off = away ? (Math.abs(away.vx || 0) > 5 ? -Math.sign(away.vx) : Math.sign(o.x - away.x) || 1) : 0
        let tx = o.x + (off || (rnd() < 0.5 ? -1 : 1)) * far
        if (tx < sx0 || tx > sx1) tx = o.x - (tx - o.x)
        const band = (sy1 - sy0) * 0.18
        const ty = sy0 + o.home * (sy1 - sy0) + (rnd() - 0.5) * 2 * band
        ;[o.tx, o.ty] = inside(o, tx, ty)
        if (!fish.some(p => p !== o && p.tx !== undefined && near(o, { look: p.look, x: p.tx, y: p.ty }, o.tx, o.ty))) break
      }
      o.leg = 0.65 + rnd() * 0.6
      o.pause = !away && rnd() < 0.3 ? 0.6 + rnd() * 1.8 : 0
    }
    fish.forEach(pick)
    const draw = (o, time) => {
      const sx = Math.sin(o.turn * Math.PI / 2)
      const sway = Math.sin(time * o.wig + o.ph)
      const tilt = clamp(Math.atan2(o.vy, Math.abs(o.vx) + 24), -0.3, 0.3) * 57.3 * Math.sign(sx || 1) + sway * 1.6 * (0.4 + Math.min(1, Math.hypot(o.vx, o.vy) / o.speed))
      const y = o.y + Math.sin(time * o.bob + o.ph) * 1.6
      o.el.style.transform = `translate3d(${o.x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${tilt.toFixed(2)}deg) scale(${sx.toFixed(3)},1)`
      if (o.sh) {
        const low = clamp((o.y - mid) / (g.ground - mid), 0, 1)
        o.sh.style.transform = `translate3d(${(o.x - o.look.len / 2).toFixed(1)}px,0,0) scale(${(0.75 + low * 0.25).toFixed(3)},1)`
        o.sh.style.opacity = (low * 0.8).toFixed(2)
      }
    }
    const others = fish.concat(built.codo)
    window.__fish = fish
    const step = (dt, time) => {
      for (const o of fish) {
        let dvx = 0, dvy = 0
        if (o.pause > 0) { o.pause -= dt; dvy = Math.sin(time * 0.7 + o.ph) * 3 }
        else {
          const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy) || 1
          const ease = clamp(d / 90, 0.18, 1) // slows as it nears where it was going
          const sp = o.speed * o.leg * ease
          dvx = dx / d * sp; dvy = dy / d * sp * 0.75
          if (d < 10) pick(o)
        }
        // keep apart from fish in the way, mostly by rising or sinking past them; the smaller one gives way
        let crowded = null
        for (const p of others) {
          if (p === o) continue
          const ax = o.x - p.x, ay = o.y - p.y
          const rx = (o.look.half + p.look.half) * 0.95, ry = (o.look.up + o.look.down + p.look.up + p.look.down) * 0.5
          const d = Math.hypot(ax / rx, ay / ry)
          if (d >= 1) continue
          if (p === built.codo) { const push = Math.sqrt(1 - d) * 150; dvy -= push; dvx += ax / rx / (d || 1) * push * 0.3; crowded = p; continue } // over his head
          const push = (1 - d) * 90 * (o.look.len <= p.look.len ? 1.3 : 0.7)
          const ny = ay === 0 ? (o.i < (p.i ?? -1) ? -1 : 1) : ay / ry / (d || 1), nx = ax / rx / (d || 1)
          dvy += ny * push; dvx += nx * push * 0.35
          if (o.look.len <= p.look.len) crowded = p
        }
        o.crowd = crowded ? (o.crowd || 0) + dt : 0
        if (o.crowd > 0.8) { o.crowd = 0; o.home = clamp(o.home + (o.y < crowded.y ? -0.35 : 0.35), 0.06, 0.94); pick(o, crowded) }
        const a = 1 - Math.exp(-dt * o.agility)
        o.vx += (dvx - o.vx) * a; o.vy += (dvy - o.vy) * a
        ;[o.x, o.y] = inside(o, o.x + o.vx * dt, o.y + o.vy * dt)
        if (Math.abs(o.vx) > 5) o.face = Math.sign(o.vx)
        o.turn += clamp(o.face - o.turn, -dt * 2.6, dt * 2.6)
        draw(o, time)
      }
    }
    if (still) { fish.forEach(o => draw(o, 0)); return { start() {}, stop() {} } }
    let raf = 0, last = 0, time = 0
    const frame = now => {
      raf = requestAnimationFrame(frame)
      if (now - last < 32) return
      const dt = Math.min(0.1, (now - last) / 1000 || 0.033)
      last = now; time += dt
      step(dt, time)
    }
    fish.forEach(o => draw(o, 0))
    return {
      start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } },
      stop() { cancelAnimationFrame(raf); raf = 0 },
    }
  }

  // ---- the dialog ----
  let dialog, current, onClosed, asking = 0
  const make = () => {
    dialog = document.createElement('dialog')
    dialog.className = 'tk-dialog'
    dialog.setAttribute('aria-labelledby', 'tk-title')
    dialog.innerHTML = `<div class="tk-head"><div><h2 id="tk-title"></h2><p class="tk-line note" id="tk-line"></p></div><button type="button" class="tk-close" aria-label="Close"><svg class="ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="tk-box" id="tk-box"></div>`
    document.body.appendChild(dialog)
    dialog.querySelector('.tk-close').addEventListener('click', () => close())
    dialog.addEventListener('click', e => { // a press beside it, on the backdrop
      const r = dialog.getBoundingClientRect()
      if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close()
    })
    dialog.addEventListener('close', () => { teardown(); const done = onClosed; onClosed = null; if (done) done() })
    new ResizeObserver(() => fit()).observe(dialog.querySelector('#tk-box'))
  }
  const fit = () => {
    const box = dialog && dialog.querySelector('#tk-box')
    if (box && box.clientWidth) box.style.setProperty('--fit', (box.clientWidth / W).toFixed(5))
  }
  const teardown = () => {
    if (!current) return
    current.loop.stop(); current.io && current.io.disconnect()
    document.removeEventListener('visibilitychange', current.vis)
    current = null
  }
  const close = () => { if (dialog && dialog.open) dialog.close() }

  const notShown = (box, name) => {
    box.innerHTML = `<div class="tk-empty"><img src="${ART}tanks/small-night.svg" alt=""><div><h3>${esc(name)}'s tank isn't shown.</h3><p class="soft">Only tanks their owners show from Codopus can be visited.</p></div></div>`
  }

  const show = async (name, rpc) => {
    if (!dialog) make()
    teardown()
    const box = dialog.querySelector('#tk-box')
    dialog.querySelector('#tk-title').textContent = name + '\'s tank'
    dialog.querySelector('#tk-line').textContent = ''
    box.innerHTML = '<div class="tk-wait"></div>'
    box.classList.remove('is-empty')
    if (!dialog.open) dialog.showModal()
    fit()
    const token = ++asking
    let answer
    try { answer = await rpc('tank_public', { p_name: name }) } catch {
      if (token !== asking || !dialog.open) return
      box.classList.add('is-empty')
      box.innerHTML = '<div class="tk-empty"><div><h3>Couldn\'t reach the tank.</h3><p class="soft">Try again in a moment.</p></div></div>'
      return
    }
    if (token !== asking || !dialog.open) return
    const t = readTank(answer, name)
    if (!t) { box.classList.add('is-empty'); notShown(box, name); return }
    const rnd = seeded(t.name)
    const built = build(t, rnd)
    const [vx, vy] = built.g.view
    dialog.querySelector('#tk-title').textContent = t.name + '\'s tank'
    const fishCount = built.fish.length
    dialog.querySelector('#tk-line').textContent = ['Level ' + t.level, t.stageName, TANK_NAMES[t.size], fishCount === 1 ? '1 fish' : fishCount + ' fish', t.hatchDay ? 'Hatch day today' : ''].filter(Boolean).join(' · ')
    const badge = String(t.stage).padStart(2, '0') + '-' + t.stageName.toLowerCase().replace(/ /g, '-')
    box.innerHTML = `<div class="tk-stage${t.night ? ' is-night' : ''}" role="img" aria-label="${esc(t.name)}'s tank: ${esc(TANK_NAMES[t.size])}, ${fishCount} fish, Codopus at level ${t.level}">
<div class="tk-world" style="transform:scale(${built.k.toFixed(5)}) translate(${-vx}px,${-vy}px)">${built.html}</div>
<img class="tk-frame" src="${ART}tanks/public-frame.svg" alt="">
<div class="tk-plate"><img src="${ART}ui/badge-${badge}.svg" alt="" title="${esc(t.stageName)}"><b>${esc(t.name)}</b><span>Level ${t.level}</span></div></div>`
    const stage = box.querySelector('.tk-stage')
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const loop = school(stage, built, rnd, still)
    const me = { loop, seen: true }
    const run = () => { if (current === me && me.seen && document.visibilityState === 'visible') loop.start(); else loop.stop() }
    me.vis = run
    document.addEventListener('visibilitychange', run)
    if ('IntersectionObserver' in window) { me.io = new IntersectionObserver(es => { me.seen = es.some(e => e.isIntersecting); run() }); me.io.observe(stage) }
    current = me
    const art = stage.querySelector('.tk-fill')
    const ready = () => requestAnimationFrame(() => stage.classList.add('is-ready'))
    art.complete ? ready() : (art.addEventListener('load', ready), art.addEventListener('error', ready))
    run()
  }

  window.CodopusTank = {
    // Opens name's tank; rpc(fn, args) reads it; done() runs when the visitor closes it
    open(name, rpc, done) { onClosed = null; show(name, rpc).catch(() => {}); onClosed = done || null },
    close() { onClosed = null; close() },
  }
})()
