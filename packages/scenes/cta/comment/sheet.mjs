import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, faceChip, facePixels, fade, fittedLabel, frame, label, seekView } from '../../_kit/ui.mjs'
import { appendEmojiText } from '../../_kit/emoji/index.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function commentSheet(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { text, handle, reply, chip, size } = ctx.params
  const word = [...text]
  const u = width / 1080 * size
  const sw = 740 * u
  const sh = 450 * u
  const panel = element(plane, { width: `${sw}px`, height: `${sh}px`, borderRadius: `${30 * u}px`,
    color: '#f5f5f5', background: '#262628f8', boxShadow: '0 .3em .7em #0007', overflow: 'hidden' })
  function at(parent, x, y, style = {}, value) {
    return label(parent, value, { position: 'absolute', left: `${x * u}px`, top: `${y * u}px`, ...style })
  }
  function avatar(parent, x, y, size) {
    at(parent, x, y, { width: `${size * u}px`, height: `${size * u}px`, borderRadius: '50%',
      display: 'grid', placeItems: 'center', background: '#e95a8c', fontSize: `${size * u * .5}px`, fontWeight: 800 }, '나')
  }
  at(panel, 338, 14, { width: `${64 * u}px`, height: `${6 * u}px`, borderRadius: '1em', background: '#6e6e74' })
  at(panel, 0, 34, { width: '100%', textAlign: 'center', fontSize: `${26 * u}px`, fontWeight: 750 }, '댓글')
  at(panel, 0, 80, { width: '100%', height: `${2 * u}px`, background: '#3c3c40' })
  const empty = at(panel, 0, 178, { width: '100%', textAlign: 'center', fontSize: `${21 * u}px`, color: '#a0a0a6' }, '첫 댓글을 남겨 보세요.')
  const post = at(panel, 0, 0, { inset: 0 })
  avatar(post, 26, 100, 46)
  at(post, 88, 100, { fontSize: `${19 * u}px`, fontWeight: 740 }, '나')
  at(post, 116, 101, { fontSize: `${18 * u}px`, color: '#a0a0a6' }, '방금')
  fittedLabel(post, text, 50 * u, 540 * u, 1, { position: 'absolute', left: `${86 * u}px`, top: `${126 * u}px`, fontWeight: 750 })
  at(post, 88, 187, { fontSize: `${17 * u}px`, color: '#a0a0a6' }, '답글 달기')
  const heart = at(post, 679, 112, { fontSize: `${30 * u}px` }, '❤️')
  const response = at(panel, 88, 226, { width: `${600 * u}px`, height: `${90 * u}px` })
  faceChip(response, ctx, 34 * u)
  fittedLabel(response, handle + '  ·  작성자', 18 * u, 535 * u, 1, { position: 'absolute', left: `${46 * u}px`, top: 0, fontWeight: 750 })
  fittedLabel(response, reply + ' 🎁', 22 * u, 535 * u, 2, { position: 'absolute', left: `${46 * u}px`, top: `${22 * u}px` })
  const resource = fittedLabel(response, '🔗 ' + chip, 19 * u, 520 * u, 1, { position: 'absolute', left: `${46 * u}px`, top: `${57 * u}px`,
    borderRadius: '1em', padding: '.12em .4em', background: '#ffd60a', color: '#141416', transformOrigin: 'left' })
  at(panel, 36, 310, { width: `${668 * u}px`, display: 'flex', justifyContent: 'space-between', fontSize: `${36 * u}px` })
    .append(...['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'].map((icon) => {
      const span = document.createElement('span')
      appendEmojiText(span, icon)
      return span
    }))
  avatar(panel, 22, 372, 48)
  at(panel, 82, 372, { width: `${636 * u}px`, height: `${48 * u}px`, borderRadius: '2em', background: '#36363a' })
  const input = at(panel, 104, 385, { width: `${518 * u}px`, height: `${29 * u}px`, overflow: 'hidden', whiteSpace: 'nowrap' })
  const send = at(panel, 650, 383, { fontSize: `${23 * u}px`, fontWeight: 750 }, '게시')
  const placeholder = handle + '님에게 댓글 달기…'
  const hint = label(input, placeholder)
  const typing = label(input, '')
  let offset = 0
  const letters = [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(text)].map(({ segment }) => {
    offset += [...segment].length
    return { until: offset, node: element(typing, {}, segment, 'span') }
  })
  const caret = element(typing, { borderLeft: `${2 * u}px solid #0095f6`, marginLeft: `${3 * u}px`,
    height: `${23 * u}px`, verticalAlign: 'middle' }, undefined, 'span')
  const postAt = .4 + .06 * word.length
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const progress = easeOutCubic((t - postAt) / .25)
    const replyIn = easeOutCubic((t - postAt - .4) / .25)
    const chipIn = back((t - postAt - .52) / .3)
    const count = Math.min(word.length, Math.max(0, Math.floor((t - .3) / .06 + 1e-3)))
    const typed = t < postAt && count > 0
    hint.style.display = typed ? 'none' : 'block'
    typing.style.display = typed ? 'block' : 'none'
    for (const { node, until } of letters) node.hidden = until > count
    caret.style.display = Math.floor(t * 4) % 2 ? 'inline-block' : 'none'
    input.style.fontSize = `${Math.min(typed ? 26 * u : 20 * u, 500 * u / Math.max(1, typed ? count : [...placeholder].length))}px`
    input.style.color = typed ? '#f5f5f5' : '#a0a0a6'
    send.style.color = typed ? t >= postAt - .08 ? '#8cc8ff' : '#0095f6' : '#466ea0'
    empty.style.opacity = t < postAt ? '1' : '0'
    post.style.opacity = String(clamp(progress * 1.5))
    post.style.translate = `0 ${-20 * u * (1 - progress)}px`
    heart.style.scale = String(back((t - postAt - .25) / .3))
    response.style.opacity = String(clamp(replyIn * 1.5))
    response.style.translate = `0 ${16 * u * (1 - replyIn)}px`
    resource.style.scale = String(.6 + .4 * chipIn)
    resource.style.opacity = String(clamp(chipIn * 2))
    const lower = face.y - face.w * .35
    const scale = Math.min(.76 * width / sw, Math.max(.7, (lower - height * .08) / sh))
    const y = Math.max(height * safeArea.top + sh * scale / 2 + width * .009,
      lower - sh * scale / 2 + 3 * u * Math.sin(t * 3.2))
    centered(panel, width * .25 + face.x * .5, y, scale * (.85 + .15 * back(t / .3)), -1.2, fade(t, ctx.duration))
  })
}
