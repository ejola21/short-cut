import { easeInOut } from '../../_kit/ease.mjs'
import { art, blue, clamp, cream, element, fade, scene, serif } from '../../_kit/reel-text.mjs'
import { cursorTap } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const selection = art(root, ctx, { width: 755, height: 355, y: 0.21, side: 'above' })
  const number = selection.text(ctx.params.text, { x: 0.025, y: 0.08, width: 0.9, height: 0.79, family: serif, size: 216, color: cream })
  const outline = element(selection.stage, { position: 'absolute', inset: 0, width: '100%', height: '100%' }, 'canvas')
  outline.width = Math.max(1, Math.round(selection.w))
  outline.height = Math.max(1, Math.round(selection.h))
  const ink = outline.getContext('2d')
  const cursor = cursorTap().node
  Object.assign(cursor.style, { position: 'absolute', fontSize: `${Math.round(selection.unit * 42)}px` })
  selection.stage.append(cursor)
  return scene((t) => {
    const scale = 0.55 + 0.45 * easeInOut((t - 0.25) / 0.7)
    const width = Math.min(selection.w * 0.84, (number.firstElementChild?.offsetWidth ?? selection.w / 2) + selection.w * 0.04) * scale
    const height = selection.h * 0.8 * scale
    const x = selection.w * 0.475 - width / 2
    const y = selection.h * 0.47 - height / 2
    number.style.transform = scale < 1 ? `scale(${scale})` : 'none'
    ink.clearRect(0, 0, outline.width, outline.height)
    ink.fillStyle = `rgb(10 132 255 / ${0.51 * (1 - 0.7 * clamp((t - 0.9) / 0.3))})`
    ink.fillRect(x, y, width, height)
    ink.strokeStyle = blue
    ink.lineWidth = Math.max(1, selection.unit * 3)
    ink.setLineDash([selection.unit * 10, selection.unit * 10])
    ink.strokeRect(x, y, width, height)
    ink.setLineDash([])
    ink.fillStyle = 'white'
    const handle = selection.unit * 18
    for (const left of [x, x + width]) for (const top of [y, y + height]) {
      ink.fillRect(left - handle / 2, top - handle / 2, handle, handle)
      ink.strokeRect(left - handle / 2, top - handle / 2, handle, handle)
    }
    cursor.style.left = `${Math.round(x + width + selection.unit * 17)}px`
    cursor.style.top = `${Math.round(y + height + selection.unit * 12)}px`
    selection.stage.style.opacity = String(fade(ctx, t, 0.08))
  })
}
