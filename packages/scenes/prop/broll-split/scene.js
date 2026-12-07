import { back } from '../../_kit/ease.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'
import { ramp, splitProgress } from '../../_kit/grade-anim.mjs'
import { box, label, picture, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'

const photos = ['001', '014', '027', '041', '058']

export function create(host, ctx) {
  const { width, height } = ctx.size
  const { text, pick, images } = ctx.params
  const defaults = photos.map((id) => new URL(`../../_media/broll/${id}.jpg`, import.meta.url).href)
  const sources = images === '_media/broll' || !ctx.stills?.length ? defaults : ctx.stills
  const panel = box({ top: '0', width: '100%', overflow: 'hidden', borderBottom: `${width * 0.005}px solid white` })
  panel.append(picture(sources[pick % sources.length], { position: 'absolute', bottom: '0', height: `${height * 0.5}px`,
    objectPosition: 'center 35%' }))
  const tag = box({ left: '63%', width: '44%', minHeight: '6%', translate: '-50% -50%', rotate: '8deg',
    padding: `${width * 0.027}px ${width * 0.03}px ${width * 0.027}px ${width * 0.10}px`,
    boxSizing: 'border-box', color: '#101012', background: 'white',
    clipPath: 'polygon(0 50%,11% 0,100% 0,100% 100%,11% 100%)' })
  const title = label(text, { position: 'static', textAlign: 'center' })
  tag.append(box({ left: '6.5%', top: '44%', width: '4%', aspectRatio: '1', borderRadius: '50%', background: '#c8c8cd' }), title)
  host.append(panel, tag)
  return { ready: Promise.all([readyImages(host), fitLabel(title, text, width * 0.31, height * 0.09, 'Pretendard', width * 0.06, 800)]), seek(t) {
    const k = splitProgress(t, ctx.duration, true)
    panel.style.height = pct(0.5 * k)
    panel.hidden = k * height < 2
    tag.style.top = pct(Math.max(safeArea.top + 0.07, 0.39 * k))
    tag.style.opacity = String(ramp(t - 0.3, ctx.duration - 0.3, 0.08, 0.2))
    tag.style.scale = String(0.5 + 0.5 * back((t - 0.3) / 0.3))
  } }
}
