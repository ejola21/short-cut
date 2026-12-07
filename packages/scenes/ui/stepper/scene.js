import { back } from '../../_kit/ease.mjs'
import { centered, check, clamp, element, faceBand, fade, fittedLabel, frame, label, parts, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const labels = parts(ctx.params.text, 6)
  const times = ctx.params.ticks?.split('|').filter((t) => t.trim()).map(Number).filter(Number.isFinite)
  const panelWidth = width * .76
  const rail = element(plane, { display: 'flex', justifyContent: 'space-between', width: `${panelWidth}px`,
    height: `${width * .19}px`, color: 'white', alignItems: 'start', textAlign: 'center' })
  const railStyle = { position: 'absolute', top: `${width * .047}px`, left: '8%', height: `${width * .009}px` }
  element(rail, { ...railStyle, width: '84%', background: '#ffffff8c' })
  const fill = element(rail, { ...railStyle, background: '#34d366' })
  const steps = labels.map((text, i) => {
    const cellWidth = panelWidth / labels.length
    const row = element(rail, { position: 'relative', width: `${cellWidth}px`, display: 'grid', justifyItems: 'center', gap: '.5em' })
    const circle = element(row, { width: `${width * .09}px`, height: `${width * .09}px`, fontSize: `${width * .0495}px`,
      borderRadius: '50%', background: '#ffffff46', border: '2px solid white', display: 'grid', placeItems: 'center' })
    const count = label(circle, String(i + 1))
    const mark = check(circle)
    const caption = fittedLabel(row, text, width * .03375, cellWidth * .93, 2, { textShadow: '0 .08em .18em #000a' })
    return { circle, count, mark, caption }
  })
  const band = faceBand(ctx, width * .19)
  const per = Math.max(.5, (ctx.duration - .4) / Math.max(1, labels.length))
  return seekView(root, (t) => {
    let done = 0
    steps.forEach(({ circle, count, mark, caption }, i) => {
      const at = times?.length ? (times[i] ?? Infinity) - ctx.start : .3 + per * i
      const on = t + 1e-6 >= at
      if (on) done++
      if (times?.length) caption.style.visibility = on ? 'visible' : 'hidden'
      circle.style.background = on ? '#34d366' : '#ffffff46'
      mark.style.display = on ? 'block' : 'none'
      count.style.display = on ? 'none' : 'block'
      const p = clamp((t - at) / .3)
      circle.style.boxShadow = on ? `0 0 0 ${p * width * .026}px rgb(52 211 102 / ${.78 * (1 - p)})` : 'none'
    })
    fill.style.width = `${84 * Math.max(0, done - 1) / Math.max(1, labels.length - 1)}%`
    const { y, scale } = band(t)
    centered(rail, width / 2, y, scale * (.9 + .1 * back(t / .3)), 0, labels.length ? fade(t, ctx.duration) : 0)
  })
}
