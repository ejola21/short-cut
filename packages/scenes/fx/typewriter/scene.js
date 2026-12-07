import { art, element, fade, glyphSpans, lines, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const { text, speed = 14, size = 0.062, color } = ctx.params
  const writer = art(root, ctx, { height: 220 })
  const caption = writer.text(lines(text).join('\n'), { x: 0.025, width: 0.95, size: size * 1080, color })
  const rows = [...caption.children].map((row) => {
    const glyphs = glyphSpans(row)
    const cursor = element(row, { position: 'absolute', fontWeight: 400 }, 'span')
    cursor.textContent = '|'
    return { cursor, glyphs }
  })
  const count = rows.reduce((total, { glyphs }) => total + glyphs.length, 0)
  return scene((t) => {
    let remaining = Math.floor(t * speed)
    for (const { cursor, glyphs } of rows) {
      const shown = Math.min(Math.max(0, remaining), glyphs.length)
      glyphs.forEach((glyph, i) => { glyph.style.visibility = i < shown ? 'visible' : 'hidden' })
      cursor.style.visibility = remaining >= 0 && remaining < glyphs.length && t * speed < count && Math.floor(t * 3) % 2
        ? 'visible' : 'hidden'
      if (shown) glyphs[shown - 1].after(cursor)
      else glyphs[0]?.before(cursor)
      remaining -= glyphs.length
    }
    writer.stage.style.opacity = String(fade(ctx, t, 0.12))
  })
}
