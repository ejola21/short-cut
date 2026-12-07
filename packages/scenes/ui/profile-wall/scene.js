import { easeOutCubic } from '../../_kit/ease.mjs'
import { countUp } from '../../_kit/numbers.mjs'
import { centered, element, faceBand, faceChip, fade, fittedLabel, frame, label, seekView, softCard } from '../../_kit/ui.mjs'
import { reelGrid } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { part, label: heading, name, sub, count } = ctx.params
  if (part !== 'front') {
    const wall = softCard(plane, { background: '#101012f0', width: `${width * .92}px`, height: `${height * .36}px`,
      borderRadius: `${width * .035}px`, padding: `0 ${width * .015}px`, color: '#fff' })
    const tabs = element(wall, { display: 'flex', justifyContent: 'space-around', height: '14%', alignItems: 'center', margin: '0 12%' })
    for (const text of ['게시물', '릴스', '태그됨']) label(tabs, text, { fontSize: `${width * .032}px`,
      color: text === '릴스' ? 'white' : '#828288', borderBottom: text === '릴스' ? '.13em solid white' : '.13em solid transparent',
      padding: '.3em .35em' })
    reelGrid(wall, ctx, 4, 2, width * .88)
    return seekView(root, (t) => centered(wall, width / 2, height * .25, .94 + .06 * easeOutCubic(t / .35), 0, fade(t, ctx.duration, .15)))
  }
  const w = width * .76
  const h = width * .25
  const lower = softCard(plane, { width: `${w}px`, height: `${h}px`, padding: `${h * .07}px ${h * .14}px`,
    background: '#0c0c0edc', color: '#fff', borderRadius: `${h * .18}px` })
  fittedLabel(lower, heading, h * .085, w * .9, 2, { color: '#bebec4', textAlign: 'center' })
  const countLabel = label(lower, '', { textAlign: 'center', fontSize: `${h * .3}px`, fontWeight: 770 })
  const row = element(lower, { display: 'flex', alignItems: 'center', gap: `${h * .07}px`, paddingTop: `${h * .08}px` })
  faceChip(row, ctx, h * .3, 10)
  const details = element(row, { flex: 1, minWidth: 0 })
  fittedLabel(details, name, h * .09, w * .54, 2)
  fittedLabel(details, sub, h * .075, w * .54, 2, { color: '#aaaab0' })
  const follow = label(row, '', { borderRadius: '999px', padding: '.4em .72em', fontSize: `${h * .08}px`, flex: 'none' })
  const band = faceBand(ctx, h)
  return seekView(root, (t) => {
    const on = t >= ctx.duration * .7
    countLabel.textContent = countUp('0', count, easeOutCubic((t - .2) / .8))
    follow.textContent = on ? '팔로잉' : '팔로우'
    follow.style.background = on ? '#3c3c42' : '#fff'
    follow.style.color = on ? '#fff' : '#101012'
    const { y, scale } = band(t)
    centered(lower, width / 2, Math.min(height * .80 - h * scale / 2, y + (1 - easeOutCubic((t - .05) / .3)) * height * .1),
      scale, 0, fade(t - .05, ctx.duration - .05, .12))
  })
}
