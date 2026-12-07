import { easeOutCubic } from '../../_kit/ease.mjs'
import { clamp, element, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'
import { fitClearBox, headPixels, safeBounds } from '../../_kit/clear-box.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const u = width / 1080
  const tiles = []
  const glass = (x, y, w, h, radius = 38) => {
    const tileWidth = Math.round(w * u)
    const tileHeight = Math.round(h * u)
    const corner = Math.floor(Math.min(radius * u, tileHeight / 2))
    const node = element(plane, { position: 'absolute', boxSizing: 'border-box', width: `${tileWidth}px`, height: `${tileHeight}px`,
      padding: `${20 * u}px`, borderRadius: `${corner}px`, overflow: 'hidden', color: '#fff',
      border: `${Math.max(1, Math.round(2 * u))}px solid #ffffff70`, boxShadow: 'inset 0 1px 0 #fff9,0 .2em .5em #0005',
      background: 'linear-gradient(135deg,#fff5,#fff1 42%,#fff2),linear-gradient(160deg,#283749ab,#182031c9)' })
    tiles.push({ node, x, y, tileWidth, tileHeight })
    return { node, w, h }
  }
  const write = ({ node, w }, key, size, color = '#fff', weight = '700') =>
    fittedLabel(node, ctx.params[key], size * u, (w - 44) * u, 1,
      { color, fontWeight: weight, textShadow: '0 1px 3px #0009', whiteSpace: 'nowrap', lineHeight: '1.1' })
  const track = ({ node }, margin = 12) => {
    const bar = element(node, { background: '#fff3', height: `${8 * u}px`, borderRadius: '99px', marginTop: `${margin * u}px` })
    return element(bar, { background: '#9be5ea', height: '100%', borderRadius: 'inherit' })
  }

  const stat = glass(.265, .188, 270, 286)
  write(stat, 'title', 28, '#a4e5eb')
  write(stat, 'number', 125, '#fff', '900')
  write(stat, 'sub', 27, '#ffffffd9')

  const progress = glass(.715, .152, 337, 143)
  write(progress, 'progressTitle', 28)
  const progressBar = track(progress, 9)
  write(progress, 'progressValue', 23, '#a4e5eb').style.marginTop = `${9 * u}px`

  const profile = glass(.728, .254, 305, 133)
  element(profile.node, { float: 'right', width: `${54 * u}px`, height: `${54 * u}px`, borderRadius: '50%',
    background: 'linear-gradient(145deg,#ffd594,#db78a4 52%,#9877e8)', border: '1px solid #fff7' })
  write({ ...profile, w: profile.w - 60 }, 'name', 33)
  write({ ...profile, w: profile.w - 60 }, 'handle', 22, '#ffffffc9')

  const views = glass(.255, .350, 267, 274)
  const content = element(views.node, { boxSizing: 'border-box', height: '100%', padding: `${13 * u}px`,
    background: '#ffffffeb', borderRadius: `${21 * u}px` })
  const page = { node: content, w: views.w - 30 }
  write(page, 'viewsTitle', 25, '#334054').style.textShadow = 'none'
  write(page, 'views', 48, '#a1453f', '900').style.textShadow = 'none'
  const chart = element(content, { display: 'flex', alignItems: 'end', justifyContent: 'space-between',
    height: `${97 * u}px`, marginTop: `${10 * u}px` })
  const bars = [.95, .72, .60, .43, .35, .25, .20].map((ratio, index) => ({
    ratio, node: element(chart, { width: '11%', borderRadius: '4px 4px 0 0', background: index ? '#ca7769' : '#e7aa66' }),
  }))

  const music = glass(.742, .381, 274, 206)
  element(music.node, { float: 'left', width: `${54 * u}px`, height: `${54 * u}px`, borderRadius: `${13 * u}px`,
    marginRight: `${12 * u}px`, background: 'radial-gradient(circle,#ffd4ad 15%,#d78792 38%,#885fa8 65%,#483252)' })
  write({ ...music, w: music.w - 66 }, 'musicTitle', 25)
  write({ ...music, w: music.w - 66 }, 'musicTime', 20, '#ffffffc9')
  const musicBar = track(music, 26)
  element(music.node, { width: `${22 * u}px`, height: `${23 * u}px`, margin: `${18 * u}px auto 0`,
    background: '#fff', clipPath: 'polygon(0 0,100% 50%,0 100%)' })

  const calendar = glass(.256, .503, 268, 189)
  write(calendar, 'day', 24, '#ffaaa8')
  write(calendar, 'date', 58)
  const event = write(calendar, 'event', 22)
  Object.assign(event.style, { marginTop: `${8 * u}px`, padding: `${6 * u}px`, borderRadius: `${9 * u}px`, background: '#a74c57' })

  const quality = glass(.758, .626, 224, 225)
  const ring = element(quality.node, { boxSizing: 'border-box', width: `${133 * u}px`, height: `${133 * u}px`,
    borderRadius: '50%', margin: '0 auto', display: 'grid', placeItems: 'center' })
  const ringCenter = element(ring, { boxSizing: 'border-box', width: `${111 * u}px`, height: `${111 * u}px`,
    borderRadius: '50%', background: '#344456', display: 'grid', placeItems: 'center' })
  write({ node: ringCenter, w: 142 }, 'quality', 52, '#fff', '900')
  write(quality, 'qualityLabel', 23, '#ffffffd9').style.textAlign = 'center'

  const pill = glass(.5, .733, 495, 94, 50)
  write(pill, 'pill', 37, '#ffe2bd').style.textAlign = 'center'
  const target = clamp(Number.parseFloat(ctx.params.progressValue) / 100 || 0)
  const head = headPixels(ctx.headGuards?.[0], ctx.size)
  const occupied = head ? [head] : []
  const pad = Math.ceil(9 * u) + 1
  const bounds = safeBounds(ctx.size)
  const placements = tiles.map(({ x, y, tileWidth, tileHeight }) => {
    const box = fitClearBox({ x: x * width - tileWidth / 2 - pad, y: y * height - tileHeight / 2 - pad,
      width: tileWidth + 2 * pad, height: tileHeight + 2 * pad }, bounds, occupied)
    if (box) occupied.push(box)
    return box
  })

  return seekView(root, (t) => {
    const progress = easeOutCubic(t / (ctx.duration * .85))
    tiles.forEach(({ node, tileWidth, tileHeight }, index) => {
      const box = placements[index]
      node.hidden = !box
      if (!box) return
      const elapsed = t - index * .07
      const pop = easeOutCubic(elapsed / .32)
      const bob = 6 * u * box.scale * Math.sin(2 * Math.PI * (t * .55 + index * .17))
      // Pixel-aligned positions keep curved borders identical when revisiting a frame.
      const scale = box.scale * (.60 + .40 * pop)
      Object.assign(node.style, { left: `${Math.round(box.x + (box.width - tileWidth) / 2)}px`,
        top: `${Math.round(box.y + (box.height - tileHeight) / 2 + bob)}px`,
        scale: scale === 1 ? 'none' : String(scale), opacity: String(fade(t, ctx.duration) * clamp(elapsed / .08)) })
    })
    progressBar.style.width = `${target * progress * 100}%`
    musicBar.style.width = `${progress * 85}%`
    bars.forEach(({ node, ratio }, index) => { node.style.height = `${100 * ratio * easeOutCubic((t - .35 - .05 * index) / .4)}%` })
    ring.style.background = `conic-gradient(#8cdca6 ${progress * 100}%,#ffffff30 0)`
  })
}
