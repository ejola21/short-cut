const format = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 8 })
const formatted = /^([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,8})?)([KMB%]?)$/iu

export function countUp(from, to, progress) {
  const match = formatted.exec(String(to).trim())
  if (!match) return String(to)
  const initial = formatted.exec(String(from).trim())
  const number = (value) => Number(value?.[1].replaceAll(',', '') ?? 0)
  const scale = (value) => ({ K: 1e3, M: 1e6, B: 1e9 }[value?.[2]?.toUpperCase()] ?? 1)
  const start = number(initial) * scale(initial) / scale(match)
  const p = Math.max(0, Math.min(1, progress))
  const value = start + (number(match) - start) * p
  const decimals = match[1].split('.')[1]?.length ?? 0
  return format.format(Number(value.toFixed(decimals))) + match[2]
}
