import { box, label, pct } from '../../_kit/effect-view.mjs'
import { wipeBoundary, wipeSlope } from '../../_kit/grade-anim.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(host, { size, duration }) {
  const line = box({ top: '-5%', height: '110%', width: `${Math.max(1, size.width * 0.004)}px`,
    background: 'white', transform: `translateX(-50%) skewX(${Math.atan(wipeSlope) * 180 / Math.PI}deg)` })
  const dot = label('< >', { top: '62%', width: '7%', aspectRatio: '1', borderRadius: '50%', background: 'white',
    color: '#141416', font: `700 ${size.width * 0.024}px Pretendard`, display: 'grid', placeItems: 'center',
    translate: '-50% -50%', boxShadow: '0 2px 6px #0006' })
  for (const [text, x] of [['전', 0.16], ['후', 0.84]]) {
    host.append(label(text, { left: pct(x), top: pct(1 - safeArea.bottom - 0.035), translate: '-50%',
      padding: '.25em .55em', borderRadius: '2em', background: '#ffffffe1', color: '#141416',
      font: `700 ${size.width * 0.03}px "Noto Serif KR"` }))
  }
  host.append(line, dot)
  return { ready: Promise.resolve(), seek(t) {
    const boundary = wipeBoundary(t / duration)
    line.style.left = pct(boundary)
    dot.style.left = pct(boundary + wipeSlope * (0.62 - 0.5) * size.height / size.width)
  } }
}
