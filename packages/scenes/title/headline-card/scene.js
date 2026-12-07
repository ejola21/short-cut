import { easeOutCubic } from '../../_kit/ease.mjs'
import { splitProgress } from '../../_kit/grade-anim.mjs'
import { box, element, label, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'
import { appendEmojiText } from '../../_kit/emoji/index.mjs'
import { emphasisRuns, plainEmphasis } from '../../_kit/emphasis.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(host, ctx) {
  const { width, height } = ctx.size
  const { text, hl = '', color = '#34c759', height: fraction = 0.36 } = ctx.params
  const panel = box({ top: '0', width: '100%', height: pct(fraction), overflow: 'hidden', background: '#f4f2ec' })
  const title = label('', { left: '12%', top: pct(safeArea.top / fraction), width: '76%', color: '#141416',
    overflowWrap: 'anywhere' })
  const lines = text.split(/[|\n]/u)
  const markers = []
  const rows = lines.map((line) => {
    const row = element('div')
    const runs = emphasisRuns(line)
    if (!runs.some(({ accent }) => accent) && hl && line.includes(hl)) {
      const match = line.indexOf(hl)
      runs.splice(0, runs.length, { text: line.slice(0, match), accent: false }, { text: hl, accent: true },
        { text: line.slice(match + hl.length), accent: false })
    }
    for (const { text, accent } of runs) {
      if (!accent) {
        appendEmojiText(row, text)
        continue
      }
      const mark = element('span', { color: 'inherit', borderRadius: '.14em' })
      appendEmojiText(mark, text)
      row.append(mark)
      markers.push(mark)
    }
    title.append(row)
    return row
  })
  panel.append(title)
  host.append(panel)
  return { ready: Promise.all([readyImages(host), fitLabel(title, lines.map(plainEmphasis).join('\n'), width * 0.76,
    height * (fraction - safeArea.top - 0.02), 'Pretendard', width * 0.135, 900, 1.04)]), seek(t) {
    const k = splitProgress(t, ctx.duration, false)
    panel.style.clipPath = `inset(0 0 ${pct(1 - k)} 0)`
    rows.forEach((row, index) => {
      const p = easeOutCubic((t - 0.12 - 0.08 * index) / 0.18)
      row.style.opacity = String(p)
      row.style.translate = `0 ${(1 - p) * 0.35}em`
    })
    const reveal = pct(easeOutCubic((t - 0.42) / 0.22))
    for (const mark of markers) {
      mark.style.background = `linear-gradient(to right, ${color} ${reveal}, transparent ${reveal})`
      mark.style.color = t >= 0.55 ? 'white' : 'inherit'
    }
  } }
}
