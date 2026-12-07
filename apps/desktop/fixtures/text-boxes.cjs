function textBoxes(root, words = false) {
  const boxes = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const parent = node.parentElement
    if (!parent || !node.data.trim() || parent.closest('style,script') ||
      getComputedStyle(parent).visibility === 'hidden') continue
    let visible = true
    for (let ancestor = parent; ancestor; ancestor = ancestor.parentElement ?? ancestor.getRootNode().host) {
      const style = getComputedStyle(ancestor)
      if (style.display === 'none' || Number(style.opacity) < 0.03) visible = false
    }
    if (!visible) continue
    let owner = parent
    while (owner.parentElement && getComputedStyle(owner).display === 'inline') owner = owner.parentElement
    const tokens = words ? node.data.matchAll(/[가-힣]{2,}/gu) : [{ index: 0, 0: node.data }]
    for (const token of tokens) {
      const range = document.createRange()
      range.setStart(node, token.index)
      range.setEnd(node, token.index + token[0].length)
      const bounds = [...range.getClientRects()].filter(({ width, height }) => width > 0 && height > 0)
        .map(({ left, top, right, bottom }) => ({ left, top, right, bottom }))
      if (bounds.length) boxes.push({ owner, text: token[0], bounds })
    }
  }
  return boxes
}

function overlap(groups, tolerance = 1) {
  for (const [index, group] of groups.entries()) {
    for (const a of group) for (const other of groups.slice(index + 1)) for (const b of other) {
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > tolerance &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tolerance) return { a, b }
    }
  }
}

module.exports = { textBoxes, overlap }
