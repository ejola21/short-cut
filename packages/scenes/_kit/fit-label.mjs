export function fittedLabelSize(text, size, width, lines) {
  const units = (part) => [...part].reduce((length, char) => length + (/[^\x00-\x7f]/u.test(char) ? 1 : .75), 0)
  const longestWord = Math.max(1, ...text.split(/\s+/u).map(units))
  const paragraphs = text.split(/\r?\n/u)
  const longestLine = Math.max(...paragraphs.map(units))
  const availableLines = Math.max(1, Math.floor(lines / paragraphs.length))
  return Math.min(size, width / Math.max(longestWord, longestLine / availableLines))
}
