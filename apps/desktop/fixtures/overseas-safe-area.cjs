// AD-92 inherits bos.py's 1080-wide centred text with 40px side margins,
// not Instagram's 12% right margin. Only these four composite frame scenes.
const frameIds = new Set(['overseas.daesa', 'overseas.banung', 'overseas.haeseol', 'overseas.haeseol-daesa'])
const textParts = new Set(['dlg', 'narr', 'big'])
function overseasLimits(box, size, generic) {
  if (!frameIds.has(box.asset)) return generic
  if (box.overseasPart === 'title' || box.overseasPart === 'credit') {
    // AD-92: fixed title/credit bands belong to the frame, not editable overlays.
    return { top: 0, right: size.width, bottom: size.height }
  }
  if (!textParts.has(box.overseasPart)) return generic
  // Retain the Instagram top/bottom checks for dialogue, narration and emphasis.
  const limits = { ...generic, right: size.width }
  if (box.asset === 'overseas.haeseol-daesa' && box.overseasPart === 'narr' && box.overseasBoxed && box.overseasEntering) {
    // AD-92/bos.py: bottom=1530, 90px text, first 4 frames scale=1.22..1.
    // Centre-origin scaling adds half the extra text height below the anchor;
    // measure the actual wrapped block, so only this entrance overshoot is allowed.
    const scale = Math.min(1.22, Math.max(1, box.overseasScale || 1))
    const growth = Math.max(0, box.overseasTextHeight || 0) * (scale - 1) / 2
    limits.bottom = Math.max(generic.bottom, (1530 + growth) * size.height / 1920)
  }
  return limits
}
function auditOverseasPlan(plan, variant) {
  const text = variant === 'long' ? '오래 기억할 수 있도록 한 문장씩 천천히 읽어 보세요' : '한국어로 말해요'
  return { ...plan, items: plan.items.map((item) => !frameIds.has(item.sceneId) ? item : {
    ...item, params: { ...item.params, events: [0, 4].flatMap((offset) => ['dlg', 'narr', 'big'].map((kind, i) => ({
      kind, text, t0: offset + .05 + i * .6, t1: offset + .55 + i * .6,
    }))) },
  }) }
}
// Include entrances and settled text, before/after daesa and mixed title bands.
const auditTimes = [0, 4].flatMap((offset) => [.1, .3, .7, .9, 1.3, 1.5].map((t) => t + offset))
module.exports = { frameIds, overseasLimits, auditOverseasPlan, auditTimes }
