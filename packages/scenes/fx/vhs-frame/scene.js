import { box, label, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'
import { ramp } from '../../_kit/grade-anim.mjs'

const twoDigits = (count) => String(count).padStart(2, '0')

export function create(host, ctx) {
  const { width, height } = ctx.size
  const lineHeight = Math.max(1, height * 3 / 1080)
  const scanlines = box({ inset: '0', background: `repeating-linear-gradient(transparent 0px ${lineHeight}px, #000 0px ${2 * lineHeight}px)` })
  const tracking = box({ left: '0', right: '0', height: '0.9%',
    background: 'linear-gradient(transparent, #fff3 45%, #fff1 70%, transparent)' })
  const ui = box({ inset: '0', color: '#f0f0f0', textShadow: '0 2px 4px #000' })
  const play = box({ top: '9%', left: '12%', font: `700 ${width * 0.035}px Galmuri11` })
  const triangle = box({ width: '2%', aspectRatio: '1', top: '9.45%', left: '8.9%', background: '#f0f0f0',
    clipPath: 'polygon(0 0,100% 50%,0 100%)' })
  const { text } = ctx.params
  const title = label(text, { top: '9%', right: '12%', width: '35%', textAlign: 'right' })
  ui.append(play, triangle, title)
  host.append(scanlines, tracking, ui)
  return { ready: Promise.all([readyImages(host), document.fonts.load('700 32px Galmuri11', '재생 00:00'),
    fitLabel(title, text, width * 0.35, height * 0.07, 'Galmuri11', width * 0.035)]), seek(t) {
    const k = ramp(t, ctx.duration, 0.2, 0.2)
    const seconds = Math.floor(ctx.start + t)
    play.textContent = `재생 ${twoDigits(Math.floor(seconds / 60))}:${twoDigits(seconds % 60)}`
    scanlines.style.opacity = String(k * 0.16)
    const y = (t * 0.3) % 1.3 - 0.15
    tracking.style.top = pct(y)
    tracking.style.opacity = y < 0 || y > 0.99 ? '0' : String(k)
    ui.style.opacity = String(k)
  } }
}
