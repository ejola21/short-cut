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

export const plainEmphasis = (text) => emphasisRuns(text).map((run) => run.text).join('')

export function fittedEmphasis(source, lines) {
  const flags = emphasisRuns(source).flatMap(({ text, accent }) =>
    [...text].filter((character) => !/\s/u.test(character)).map(() => accent))
  let offset = 0
  return lines.map((line) => {
    const runs = []
    for (const character of line) {
      const accent = /\s/u.test(character) ? false : (flags[offset++] ?? false)
      const previous = runs.at(-1)
      if (previous?.accent === accent) previous.text += character
      else runs.push({ text: character, accent })
    }
    return runs
  })
}
