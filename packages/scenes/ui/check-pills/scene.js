import { back, easeInOut } from '../../_kit/ease.mjs'
import { centered, check, clamp, element, facePixels, fade, fittedLabel, frame, parts, pill, seekView, softCard } from '../../_kit/ui.mjs'
import { reelGrid } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { part, text, handle, board, sub } = ctx.params
  if (!part || part === 'back') {
    plane.style.background = '#eef1f5'
    plane.style.backgroundImage = 'linear-gradient(to right,#dbdfe6 1px,transparent 1px),linear-gradient(to bottom,#dbdfe6 1px,transparent 1px)'
    plane.style.backgroundSize = `${width / 20}px ${width / 20}px`
    return seekView(root, (t) => { plane.style.opacity = String(fade(t, ctx.duration, .15, .001)) })
  }
  if (part === 'boards') {
    const boardWidth = width * .38
    const boards = [handle, board].map((title, i) => {
      const panel = softCard(plane, { width: `${boardWidth}px`, height: `${boardWidth * 1.12}px`, background: '#fff',
        borderRadius: `${boardWidth * .07}px`, padding: `${boardWidth * .065}px` })
      const titleRow = element(panel, { display: 'flex', alignItems: 'center', gap: `${boardWidth * .045}px`, marginBottom: `${boardWidth * .05}px` })
      element(titleRow, { width: `${boardWidth * .09}px`, height: `${boardWidth * .09}px`, borderRadius: '50%', background: '#ffa08c', flex: 'none' })
      fittedLabel(titleRow, title, boardWidth * .058, boardWidth * .70, 2, { fontWeight: 750 })
      reelGrid(panel, ctx, 3, 3, boardWidth * .87, i * 3)
      return panel
    })
    return seekView(root, (t) => {
      const face = facePixels(ctx, t)
      const y = Math.max(height * .19, face.y - face.w * .9)
      boards.forEach((node, i) => centered(node, width * (i ? .69 : .31), y - width * .02 * i,
        .6 + .4 * back((t - .1 * i) / .3), i ? 8 : -8, fade(t - .1 * i, ctx.duration - .1 * i)))
    })
  }
  const labels = parts(text, 6).map((value) => {
    const node = pill(plane, '', { display: 'flex', gap: '.32em', alignItems: 'center', color: 'white', background: '#0a84ff', fontSize: `${width * .032}px` })
    fittedLabel(node, value, width * .032, width * .29, 2)
    return { node, mark: check(node) }
  })
  const points = [[-.95, 2.35], [.55, 2], [-.35, 2.95], [.95, 2.75], [.1, 3.45], [-1.1, 3.3]]
  const footer = fittedLabel(plane, sub, width * .031, width * .64, 2, { textAlign: 'center', color: '#ffffff', textShadow: '0 .05em .22em #000b' })
  const pointer = element(plane, { width: `${width * .055}px`, height: `${width * .055}px`, background: '#fff',
    filter: 'drop-shadow(1px 1px 1px #19191e)', clipPath: 'polygon(0 0,100% 55%,56% 61%,76% 93%,58% 100%,39% 68%,15% 91%)' })
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const locations = labels.map(({ node, mark }, i) => {
      const age = t - .22 - .2 * i
      const [dx, dy] = points[i]
      const x = clamp(face.x + dx * face.w * 1.6, width * .27, width * .73)
      const y = clamp(face.y + dy * face.w, height * .30, height * (.73 + i % 2 * .02))
      mark.style.display = age >= .12 ? 'inline-block' : 'none'
      const punch = 1 - .1 * Math.sin(Math.PI * clamp((age - .12) / .2))
      centered(node, x, y, (.5 + .5 * back(age / .25)) * punch, 0, age >= 0 ? fade(t, ctx.duration) : 0)
      return { x, y }
    })
    const i = Math.min(locations.length - 1, Math.floor((t - .12) / .2))
    const from = locations[i - 1] ?? { x: width * .88, y: height * .90 }
    const to = locations[i] ?? from
    const k = easeInOut((t - (.1 + .2 * i)) / .2)
    centered(pointer, from.x + (to.x - from.x) * k + width * .05, from.y + (to.y - from.y) * k + width * .035,
      1, 0, locations[i] ? fade(t, ctx.duration) : 0)
    centered(footer, width / 2, height * .779, 1, 0, fade(t - .4, ctx.duration - .4))
  })
}
