// 줄바꿈은 한글 어절과 영문 단어 사이의 공백에서만 일어난다.
function wrap(text, width, measure) {
  return text.split(/\r?\n/u).flatMap((paragraph) => {
    const lines = []
    let line = ''
    for (const word of paragraph.trim().split(/\s+/u)) {
      const next = line ? `${line} ${word}` : word
      if (line && measure(next) > width) {
        lines.push(line)
        line = word
      } else {
        line = next
      }
    }
    return [...lines, line]
  })
}

export function canvasMeasure(context, family, weight = 400) {
  return (text, size) => {
    context.save()
    context.font = `${weight} ${size}px ${family}`
    const width = context.measureText(text).width
    context.restore()
    return width
  }
}

export function fitText(text, { width, height }, measure, { min = 12, max = 96, lineHeight = 1.2 } = {}) {
  const layout = (size) => {
    const atSize = (line) => measure(line, size)
    const lines = wrap(text, width, atSize)
    const fits = lines.length * size * lineHeight <= height && lines.every((line) => atSize(line) <= width)
    return { size, lines, fits }
  }
  let low = Math.ceil(min * 10)
  let high = Math.floor(max * 10)
  let best = layout(min)
  while (low <= high) {
    const middle = Math.floor((low + high) / 2)
    const candidate = layout(middle / 10)
    if (candidate.fits) {
      best = candidate
      low = middle + 1
    } else {
      high = middle - 1
    }
  }
  return best
}
