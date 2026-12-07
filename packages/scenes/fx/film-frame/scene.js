import { box, label, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'
import { ramp } from '../../_kit/grade-anim.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(host, ctx) {
  const bar = (edge) => box({ [edge]: '0', left: '0', right: '0', background: '#000' })
  const top = bar('top')
  const bottom = bar('bottom')
  const { text, bars } = ctx.params
  const { width, height } = ctx.size
  const title = label(text, { left: pct(safeArea.left), width: '72%', color: '#ebe1d2',
    textShadow: '0 1px 3px black' })
  host.append(top, bottom, title)
  return { ready: Promise.all([readyImages(host),
    fitLabel(title, text, width * 0.72, height * 0.07, 'Galmuri11', width * 0.028)]), seek(t) {
    const k = ramp(t, ctx.duration, 0.3, 0.3)
    top.style.height = bottom.style.height = pct(bars * k)
    title.style.top = pct(Math.max(safeArea.top + 0.005, bars * k + 0.022))
    title.style.opacity = String(k)
  } }
}
