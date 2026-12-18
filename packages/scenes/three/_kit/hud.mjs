// All values and fades come from seek(t); no clock or mutable animation state.
export function counterValue(t, keys) {
  if (t <= keys[0][0]) return keys[0][1]
  if (t >= keys.at(-1)[0]) return keys.at(-1)[1]
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [a, va] = keys[i - 1], [b, vb] = keys[i]
      return Math.exp(Math.log(va) + (Math.log(vb) - Math.log(va)) * (t - a) / (b - a))
    }
  }
}

export function paintCounter(element, value, unit) {
  element.textContent = Math.round(value).toLocaleString('ko-KR')
  const suffix = document.createElement('small')
  suffix.textContent = unit
  element.append(suffix)
}

export function paintCenterText(element, text, opacity = 1) {
  element.textContent = text.replace(/<br\s*\/?>/gu, '\n')
  element.style.whiteSpace = 'pre-line'
  element.style.opacity = opacity
}

export function paintCaption(element, t, lines) {
  const line = lines.find(([start, end]) => t >= start && t < end)
  const clamp = (x) => Math.max(0, Math.min(1, x))
  paintCenterText(element, line?.[2] ?? '', line
    ? Math.min(clamp((t - line[0]) / 0.12), clamp((line[1] - t) / 0.12)) : 0)
}
