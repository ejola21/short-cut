// The primary artwork for each reviewed motion. Backgrounds and the small
// ornaments layered over them do not represent competing content boxes.
const artwork = {
  M01: '.row', M02: '#card,#ph,#btn,.li', M03: '#plot,#tag,.bar', M04: '.node,.chipx',
  M05: '#ph,.cardv,#heart,#pill', M06: '#grid,#plate', M07: '#cv',
  M08: '#ch,#b1,#b2', M09: '#cards .pc', M10: '#np,#eq,#ring', M11: '#win,#toast',
  M12: '#stamp', M13: '#p1,#p2,#p3', M14: '#sheet', M15: '#win', M16: '#nw,.mini',
  M18: '#segs', M19: '#key', M20: '#bc,#ac', M22: '.nc,#bell', M23: '#panel,.row,#fin',
  M24: '#rc,#btn,#cir,#chip', M26: '#ph,.nt', M27: '#ph,#p1,#p2,#p3',
  M28: '.ph,#cd', M29: 'svg,#rows .row', M30: '#rows .row', M31: '#ag,#bub',
  M32: '#ca,#cb,#chip', M33: '#clock,#list', M34: '#qb,#r1,#r2', M35: '#n1,#n2,#n3',
  M36: '#sheet,#stamp', M37: '#gm', M39: '#disc', M40: '#pn,#blocks', M41: '#cb',
  M43: '#cv', M44: '#city', M45: '#head,#ledge', M46: '#c1,#c2,#b1,#b2',
  M47: '.stp,#ch', M48: '#bulb,#ch,#q,#sol', M49: '.pl,#cam', M50: '#grid,#band',
  M51: '#fr,#L,#R', M52: '#arts,#bd,#st', M53: '#deck,#rec', M54: '#cas,#side,#cnt',
  M55: '#wv,#rg,#row,#btn,#tag', M56: '#disc,#mt', M57: '#win,#okb', M58: '#sum,#rows .row',
  M59: '#p1,#p2,#nds', M60: '#ed,#card,#pill', M61: '#bd,#ring,#dt', M62: '#stk',
  M63: '#moon,#seal', M64: '.pl', M65: '#band,.bdg', M66: '#heart',
  M67: '#head', M68: '#ba,#bb,#pv,#gd', M69: '#cal,#ev,#dblk', M70: '#stars,#v1,#v2',
  M71: '#cp,#bk,#seal', M73: '#ph,#sheet', M74: '#ph,#offp', M75: '#ph,#hero',
  M76: '#ph,#img,.stats', M77: '#panel', M78: '#plot,#tag', M79: '#ppl',
  M80: '#cards>*', M81: '#fun', M82: '#card,#pw', M83: '#core,.pill',
  M84: '#marks .bd,#fp', M85: '#mk,#hl,#hr', M86: '#board,#subw', M88: '#cv',
  M92: '#cv', M93: '#ch,#bk', M94: '#ch,#mg,#note', M95: '#frog,#clock,#top',
  M96: '#bear,#fa,#fb', M97: '#disc,#band', M98: '#kb,#minis', M99: '#card',
  M100: '#ed,#pv,#btn',
}

function inspectMotionOverlap(selector, generated, time) {
  const stage = document.querySelector('#front .item')?.shadowRoot.querySelector('#stage')
  if (!stage) return []
  const width = 1080, height = 1920
  const cache = new Map()
  function painted(node) {
    if (cache.has(node)) return cache.get(node)
    const style = getComputedStyle(node)
    const bounds = node.getBoundingClientRect()
    const ancestor = node === stage ? null : painted(node.parentElement)
    const alpha = (ancestor?.alpha ?? 1) * Number(style.opacity)
    const visible = (ancestor?.visible ?? true) && !node.hidden && style.display !== 'none'
      && style.visibility === 'visible' && alpha >= 0.2
    const clip = ancestor?.clip.slice() ?? [0, 0, width, height]
    if (style.overflowX !== 'visible') {
      clip[0] = Math.max(clip[0], bounds.left)
      clip[2] = Math.min(clip[2], bounds.right)
    }
    if (style.overflowY !== 'visible') {
      clip[1] = Math.max(clip[1], bounds.top)
      clip[3] = Math.min(clip[3], bounds.bottom)
    }
    const inset = /^inset\(([^)]+)\)/u.exec(style.clipPath)?.[1]?.split(' round ')[0]?.split(' ')
    if (inset?.every((value) => /^-?[\d.]+(?:px|%)$/u.test(value))) {
      const [top, right = top, bottom = top, left = right] = inset
      const offset = (value, size) => parseFloat(value) * (value.endsWith('%') ? size / 100 : 1)
      clip[0] = Math.max(clip[0], bounds.left + offset(left, bounds.width))
      clip[1] = Math.max(clip[1], bounds.top + offset(top, bounds.height))
      clip[2] = Math.min(clip[2], bounds.right - offset(right, bounds.width))
      clip[3] = Math.min(clip[3], bounds.bottom - offset(bottom, bounds.height))
    }
    const result = { alpha, visible, clip, bounds }
    cache.set(node, result)
    return result
  }
  function clipRect(rect, clip) {
    return [Math.max(rect.left, clip[0]), Math.max(rect.top, clip[1]),
      Math.min(rect.right, clip[2]), Math.min(rect.bottom, clip[3])]
  }
  const valid = ([left, top, right, bottom]) => right - left >= 2 && bottom - top >= 2
  function identity(node) {
    if (node.id) return '#' + node.id
    const slot = node.dataset?.slot
    const part = slot ? '$' + slot : '.' + ([...node.classList].find((name) => name !== 'a' && name !== 'c') ?? node.localName)
    const owner = node.parentElement.closest('[id]')
    const siblings = [...node.parentElement.children].filter((other) =>
      slot ? other.dataset?.slot === slot : other.localName === node.localName &&
        (part === '.' + other.localName || other.classList.contains(part.slice(1))))
    return (owner && owner !== stage ? '#' + owner.id + ' ' : '') + part +
      (siblings.length > 1 ? ':' + siblings.indexOf(node) : '')
  }
  const text = new Map()
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (walker.nextNode()) {
    const node = walker.currentNode
    const parent = node.parentElement
    if (!node.data.trim() || parent.closest('style,script,defs') || !painted(parent).visible) continue
    const slot = parent.closest('[data-slot]')
    const dynamic = generated ? parent.closest(generated) : null
    const group = slot ?? (dynamic && parent.closest('[id],.cap,.who,.code,.lb,.label,.tx,.nm')) ??
      parent.closest('[id],[class]') ?? parent
    if (group === stage) continue
    if (!text.has(group)) text.set(group, { node: group, key: identity(group), editable: false, boxes: [] })
    const entry = text.get(group)
    entry.editable ||= Boolean(slot || dynamic)
    range.selectNodeContents(node)
    for (const rect of range.getClientRects()) {
      // Trim font line-box space above and below the actual ink.
      const box = clipRect({ left: rect.left, top: rect.top + rect.height * .12,
        right: rect.right, bottom: rect.bottom - rect.height * .12 }, painted(parent).clip)
      if (valid(box)) entry.boxes.push(box)
    }
  }
  const artNodes = [...stage.querySelectorAll(selector)]
  if (!artNodes.length) throw new Error('No motion artwork matches ' + selector)
  const pictures = artNodes.flatMap((node) => {
    const state = painted(node)
    const canvas = node.tagName === 'CANVAS'
    if (!state.visible || (!canvas && node.clientWidth >= width * .95 && node.clientHeight >= height * .9)) return []
    const box = clipRect(state.bounds, state.clip)
    if (!valid(box)) return []
    let alpha
    if (canvas) {
      // Transparent canvas art only competes with text where it has ink.
      const context = globalThis.overlapCanvasForTest ??= new OffscreenCanvas(54, 96)
        .getContext('2d', { willReadFrequently: true })
      context.clearRect(0, 0, 54, 96)
      context.drawImage(node, 0, 0, 54, 96)
      alpha = context.getImageData(0, 0, 54, 96).data
    }
    return [{ node, key: identity(node), boxes: [box], bounds: state.bounds, alpha }]
  })
  const found = new Map()
  const letters = [...text.values()].filter(({ boxes }) => boxes.length)
  for (const first of letters.filter(({ editable }) => editable)) {
    for (const second of [...letters, ...pictures]) {
      if (first.node.contains(second.node) || second.node.contains(first.node)) continue
      const isArtwork = pictures.includes(second)
      const key = isArtwork ? first.key + ' / 그림 ' + second.key : [first.key, second.key].sort().join(' / 글자 ')
      for (const a of first.boxes) for (const b of second.boxes) {
        const x = Math.min(a[2], b[2]) - Math.max(a[0], b[0])
        const y = Math.min(a[3], b[3]) - Math.max(a[1], b[1])
        if (x < 6 || y < 5) continue
        let area = x * y
        if (second.alpha) {
          const left = Math.max(a[0], b[0]), top = Math.max(a[1], b[1])
          const { bounds } = second
          let ink = 0
          for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
            const px = Math.floor((left + x * (col + .5) / 5 - bounds.left) * 54 / bounds.width)
            const py = Math.floor((top + y * (row + .5) / 5 - bounds.top) * 96 / bounds.height)
            if (second.alpha[(py * 54 + px) * 4 + 3] > 85) ink++
          }
          area *= ink / 25
        }
        const ratio = area / Math.min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))
        if (area < 100 || ratio < .12 || area <= (found.get(key)?.area ?? 0)) continue
        found.set(key, { key, time, area: Math.round(area), ratio: Math.round(ratio * 100) })
      }
    }
  }
  return [...found.values()]
}

module.exports = { artwork, inspectMotionOverlap }
