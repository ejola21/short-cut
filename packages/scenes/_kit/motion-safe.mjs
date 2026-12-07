import { safeArea } from './safe-area.mjs';

// Fields assembled by seek() rather than filled by M.slots(). Select the whole
// moving unit when letters, digits, or artwork travel together.
const generated = {
  m02: '#tx',
  m03: '#num,#plot,#note',
  m05: '#feed',
  m08: '#b1,#b2',
  m10: '#tks,#beat',
  m11: '#code',
  m12: '#rows',
  m14: '#q',
  m15: '#col',
  m18: '#big,#kl',
  m19: '#ty,#cnt',
  m21: '#tx',
  m22: '#num',
  m24: '#rc,#chip',
  m26: '#clk',
  m29: '#num,#rows',
  m30: '#rows',
  m31: '#xls,#gl,#bv',
  m32: '#na,#nb',
  m33: '#list',
  m46: '#b1,#b2',
  m48: '#q',
  m50: '#tr,#cnt',
  m52: '#a1',
  m54: '#sa,#sb,#ttl',
  m55: '#row,#t1',
  m56: '#num,#tkr,#tkl',
  m57: '#cmd,#scr',
  m58: '#rows,#big',
  m60: '#ed,#card',
  m61: '#sT,#sB,#fT,#fB',
  m63: '#cols,#seal',
  m65: '#band',
  m69: '#dnum,#grid',
  m70: '#nv',
  m76: '#nw1,#nw2',
  m77: '#num,#e1',
  m78: '#plot,#tag',
  m79: '#big',
  m80: '#cards',
  m81: '#txs',
  m82: '#rows',
  m86: '#board',
  m99: '#cp,#cm',
  m100: '#code,#btn,#bl',
}

const together = {
  m01: '#A .row,#C .c2',
  m05: '#pill',
  m49: '.pl',
  m52: '#arts',
  m53: '#lyrics',
  m55: '#player',
  m65: '.row,#band',
  m66: '#roll-window',
}

function textBounds(root, range, marquee) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  const tree = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (tree.nextNode()) {
    const node = tree.currentNode
    if (!node.data.trim() || !node.parentElement.checkVisibility({ opacityProperty: true })) continue
    range.selectNodeContents(node)
    const clips = []
    for (let element = node.parentElement; element; element = element.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(element)
      if (overflowX !== 'visible' || overflowY !== 'visible') {
        clips.push({ box: element.getBoundingClientRect(), overflowX, overflowY })
      }
      if (element === root) break
    }
    for (const rect of range.getClientRects()) {
      let { left: x1, right: x2, top: y1, bottom: y2 } = rect
      for (const { box, overflowX, overflowY } of clips) {
        if (overflowX !== 'visible') { x1 = Math.max(x1, box.left); x2 = Math.min(x2, box.right) }
        if (overflowY !== 'visible') { y1 = Math.max(y1, box.top); y2 = Math.min(y2, box.bottom) }
      }
      if (x2 <= x1 || y2 <= y1) continue
      left = Math.min(left, x1)
      right = Math.max(right, x2)
      top = Math.min(top, y1)
      bottom = Math.max(bottom, y2)
    }
  }
  if (marquee && root.matches(marquee) && right > left) {
    // Preserve the existing marquee reveal by moving its viewport as a unit.
    const viewport = root.getBoundingClientRect()
    if (viewport.width > 0 && viewport.height > 0) {
      left = viewport.left
      right = viewport.right
      if (root.id !== 'band') { top = viewport.top; bottom = viewport.bottom }
    }
  }
  return { left, right, top, bottom }
}

function move(root, stage, dx, dy) {
  let matrix = new DOMMatrix()
  for (let parent = root.parentElement; parent; parent = parent.parentElement) {
    const { transform } = getComputedStyle(parent)
    if (transform !== 'none') matrix = new DOMMatrix(transform).multiply(matrix)
    if (parent === stage) break
  }
  // CSS translate works in the parent's plane. Invert its projected axes
  // so the correction is measured along the reel's edges.
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c
  if (Math.abs(determinant) < 0.000001) return
  const x = (matrix.d * dx - matrix.c * dy) / determinant
  const y = (matrix.a * dy - matrix.b * dx) / determinant
  root.style.translate = `${x}px ${y}px`
}

export function motionTextSafeArea(stage, asset, size) {
  const selector = generated[asset]
  const groups = together[asset]
  const marquee = asset === 'm12' ? '#rows' : asset === 'm66' ? '#roll-window' : asset === 'm65' ? '#band' : ''
  const range = document.createRange()
  const corrected = new Set()
  const inset = 4 * size.width / 1080
  const limits = { left: 0, top: size.height * safeArea.top + inset,
    right: size.width * (1 - safeArea.right) - inset,
    bottom: size.height * (1 - safeArea.bottom) - inset }
  return (draw) => {
    for (const root of corrected) {
      root.style.removeProperty('translate')
      root.style.removeProperty('scale')
    }
    corrected.clear()
    draw()
    const matches = [...stage.querySelectorAll(['[data-slot]', selector].filter(Boolean).join(','))]
    const targets = new Set(matches.map((element) => {
      if (selector && element.matches(selector)) element.dataset.motionText = ''
      const group = groups && element.closest(groups)
      if (group) return group
      // Inline runs can't translate independently. Move their container.
      return getComputedStyle(element).display === 'inline' ? element.parentElement : element
    }))
    for (const root of targets) {
      if ([...targets].some((other) => other !== root && other.contains(root))) continue
      let bounds = textBounds(root, range, marquee)
      if (bounds.right <= bounds.left) continue
      const scale = Math.min(1, (limits.right - limits.left) / (bounds.right - bounds.left),
        (limits.bottom - limits.top) / (bounds.bottom - bounds.top))
      if (scale < 1) {
        root.style.scale = String(scale)
        corrected.add(root)
        bounds = textBounds(root, range, marquee)
      }
      const dx = Math.min(0, limits.right - bounds.right)
      const dy = Math.max(0, limits.top - bounds.top) + Math.min(0, limits.bottom - bounds.bottom)
      if (dx || dy) {
        move(root, stage, dx, dy)
        corrected.add(root)
      }
    }
  }
}
