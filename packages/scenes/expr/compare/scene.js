import { canvasMeasure, fitText } from '../../_kit/text-fit.mjs'
import { easeOut } from '../../_kit/ease.mjs'
import { comparisonColors, comparisonIcon } from '../../_kit/compare.mjs'
import { fittedEmphasis, plainEmphasis } from '../../_kit/emphasis.mjs'

const revealDelay = 0.6

export function create(root, ctx) {
  const { right, wrong, surface, text, wrongOpacity } = comparisonColors
  const scale = ctx.size.width / 1080 * (ctx.layout?.scale ?? 1)
  const width = ctx.size.width * (ctx.layout ? ctx.layout.width : 0.76)
  const container = document.createElement('div')
  Object.assign(container.style, {
    position: 'absolute', inset: ctx.layout ? '0' : '0 12%',
    display: 'grid', alignContent: 'center', gap: `${16 * scale}px`,
    boxSizing: 'border-box', padding: `${12 * scale}px`,
  })
  root.append(container)
  const canvas = document.createElement('canvas').getContext('2d')
  const tokens = getComputedStyle(container)
  const rows = []
  const rightFirst = ctx.params.order === 'rightFirst'
  for (const [index, correct] of (rightFirst ? [true, false] : [false, true]).entries()) {
    const row = document.createElement('div')
    const { svg, path } = comparisonIcon(correct)
    Object.assign(svg.style, { width: `${64 * scale}px`, height: `${64 * scale}px`, flex: 'none' })
    Object.assign(row.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: `${18 * scale}px`,
      height: `${222 * scale}px`, padding: `0 ${18 * scale}px`, boxSizing: 'border-box',
      border: `${4 * scale}px solid ${correct ? right : wrong}`, borderRadius: `${32 * scale}px`,
      background: surface, color: text,
    })
    const label = document.createElement('div')
    const variable = correct ? '--sc-font-display' : '--sc-font-body'
    const weight = correct ? 700 : 400
    const message = correct ? ctx.params.correct ?? 'I agree.' : ctx.params.incorrect ?? 'I am agree.'
    const fitted = fitText(plainEmphasis(message), { width: Math.max(1, width - 155 * scale), height: 192 * scale },
      canvasMeasure(canvas, tokens.getPropertyValue(variable).trim(), weight), { min: scale, max: 80 * scale, lineHeight: 1.15 })
    Object.assign(label.style, {
      font: `${weight} ${fitted.size}px/1.15 var(${variable})`, textAlign: 'center', whiteSpace: 'pre',
    })
    const strikes = []
    for (const runs of fittedEmphasis(message, fitted.lines)) {
      const line = document.createElement('div')
      line.style.position = 'relative'
      const words = document.createElement('span')
      for (const run of runs) {
        if (!run.accent) words.append(run.text)
        else {
          const mark = document.createElement('span')
          mark.textContent = run.text
          mark.style.color = 'var(--sc-accent-on-video)'
          words.append(mark)
        }
      }
      words.style.opacity = correct ? '1' : String(wrongOpacity)
      line.append(words)
      if (!correct) {
        const strike = document.createElement('span')
        Object.assign(strike.style, {
          position: 'absolute', inset: '50% 0 auto', height: `${5 * scale}px`,
          borderRadius: `${3 * scale}px`, background: wrong, transformOrigin: 'left',
        })
        strike.setAttribute('aria-hidden', 'true')
        line.append(strike)
        strikes.push(strike)
      }
      label.append(line)
    }
    row.append(svg, label)
    container.append(row)
    rows.push({ correct, row, path, strikes, start: index * revealDelay })
  }
  return { ready: Promise.resolve(), seek(t) {
    for (const { correct, row, path, strikes, start } of rows) {
      const local = t - start
      row.style.visibility = local < 0 ? 'hidden' : 'visible'
      const progress = easeOut(local / 0.3)
      if (correct) {
        path.style.strokeDasharray = '1'
        path.style.strokeDashoffset = String(1 - progress)
        row.style.transform = `scale(${1 + 0.035 * Math.sin(Math.PI * progress)})`
      } else {
        row.style.transform = `translateX(${8 * scale * (1 - progress) * Math.sin(4 * Math.PI * progress)}px)`
        for (const strike of strikes) strike.style.transform = `scaleX(${progress})`
      }
    }
  } }
}
