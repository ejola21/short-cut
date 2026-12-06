export function emphasisRuns(text) {
  const runs = []
  const pattern = /\{([^{}\r\n]+)\}/gu
  let cursor = 0
  for (const match of text.matchAll(pattern)) {
    if (match.index > cursor) runs.push({ text: text.slice(cursor, match.index), accent: false })
    runs.push({ text: match[1], accent: true })
    cursor = match.index + match[0].length
  }
  if (cursor < text.length) runs.push({ text: text.slice(cursor), accent: false })
  return runs
}
