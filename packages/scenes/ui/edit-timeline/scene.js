import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, fade, fittedLabel, frame, label, seekView } from '../../_kit/ui.mjs'

const tracks = [[[.04,.24],[.26,.5],[.53,.76],[.79,.96]], [[.04,.3],[.33,.45],[.48,.7]], [[.04,.55],[.6,.96]]]

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { part, text, sub, tc, color, song } = ctx.params
  if (part !== 'front') {
    plane.style.background = 'radial-gradient(ellipse at center,#73222180,#240307d9 82%)'
    return seekView(root, (t) => { plane.style.opacity = String(fade(t, ctx.duration, .2, .001)) })
  }
  const header = element(plane, { width: '76%', color: 'white', textShadow: '0 .11em .16em #0009' })
  const rec = label(header, '', { color, font: `600 ${width * .032}px monospace`, letterSpacing: '.06em' })
  fittedLabel(header, text, width * .1, width * .75, 2, { fontWeight: 800 })
  fittedLabel(header, sub, width * .037, width * .75, 2, { color })
  const w = width * .76
  const h = height * .19
  const editor = element(plane, { width: `${w}px`, height: `${h}px`, borderRadius: `${width * .03}px`,
    background: '#0e0a0ad7', border: '1px solid #ff463c5a' })
  for (let i = 0; i < 4; i++) label(editor, `00:0${i}`, { position: 'absolute', left: `${5 + 29 * i}%`, top: '7%',
    color: '#aaaab0', font: `500 ${width * .022}px monospace` })
  const clips = tracks.flatMap((track, row) => track.map(([start, end]) => ({
    start, node: element(editor, { position: 'absolute', left: `${start * 100}%`, width: `${(end - start) * 100}%`,
      height: '17%', top: `${(0.27 + 0.235 * row) * 100}%`, borderRadius: '.32em' }),
  })))
  const line = element(editor, { position: 'absolute', height: '77%', top: '20%', width: `${width * .004}px`,
    background: 'white', boxShadow: '0 0 .3em .08em #ff897e' })
  if (song) fittedLabel(editor, song, width * .019, w * .25, 1, { color: '#ffeeeb', position: 'absolute', left: '7%', top: '81%' })
  return seekView(root, (t) => {
    const alpha = fade(t, ctx.duration)
    const p = .04 + .92 * clamp(t / (ctx.duration * .95))
    rec.textContent = `· ${tc} 00:${String(21 + Math.floor(t * 3)).padStart(2, '0')}`
    rec.style.opacity = Math.floor(t * 2.5) % 2 ? '.65' : '1'
    clips.forEach(({ node, start }) => {
      node.style.background = start < p ? color : '#781e1c'
      node.style.boxShadow = start < p ? `0 0 .55em ${color}` : 'none'
    })
    line.style.left = `${p * 100}%`
    centered(header, width / 2 - (1 - easeOutCubic(t / .35)) * width * .025, height * .195, 1, 0, alpha)
    centered(editor, width / 2, height * .70 + (1 - easeOutCubic((t - .1) / .35)) * height * .09, 1, 0, alpha)
  })
}
