// Chromium checks the font outlines before installation. Read the Unicode
// character map separately so the picker can name the missing characters.
export function fontCoverage(bytes: Buffer) {
  const u16 = (offset: number) => bytes.readUInt16BE(offset)
  const u32 = (offset: number) => bytes.readUInt32BE(offset)
  const tables = new Map<string, Buffer>()
  if (bytes.length < 12 || ![0x00010000, 0x4f54544f, 0x74727565].includes(u32(0))) throw new Error('sfnt')
  const directoryEnd = 12 + u16(4) * 16
  if (directoryEnd > bytes.length) throw new Error('directory')
  for (let entry = 12; entry < directoryEnd; entry += 16) {
    const offset = u32(entry + 8)
    const length = u32(entry + 12)
    if (offset < directoryEnd || offset + length > bytes.length) throw new Error('table')
    tables.set(bytes.toString('ascii', entry, entry + 4), bytes.subarray(offset, offset + length))
  }
  const cmap = tables.get('cmap')
  if (!cmap || cmap.length < 4 || cmap.readUInt16BE(0) !== 0) throw new Error('cmap')
  const glyphCount = tables.get('maxp')?.readUInt16BE(4) ?? 0
  if (!glyphCount || !tables.has('head') || !tables.has('hhea') || !tables.has('hmtx') ||
      !(tables.has('CFF ') || tables.has('CFF2') || tables.has('glyf') && tables.has('loca'))) throw new Error('outline')

  const read16 = (offset: number) => cmap.readUInt16BE(offset)
  const read32 = (offset: number) => cmap.readUInt32BE(offset)
  const maps: ((code: number) => number)[] = []
  const encodingEnd = 4 + read16(2) * 8
  if (encodingEnd > cmap.length) throw new Error('encodings')
  for (let record = 4; record < encodingEnd; record += 8) {
    const platform = read16(record), encoding = read16(record + 2)
    if (platform !== 0 && !(platform === 3 && [1, 10].includes(encoding))) continue
    const offset = read32(record + 4)
    if (offset < encodingEnd) throw new Error('subtable')
    const format = read16(offset)
    if (format === 12) {
      const count = read32(offset + 12)
      const end = offset + read32(offset + 4)
      if (end > cmap.length || offset + 16 + count * 12 > end) throw new Error('groups')
      maps.push((code) => {
        let lo = 0, hi = count
        while (lo < hi) {
          const mid = (lo + hi) >>> 1
          const group = offset + 16 + mid * 12
          const start = read32(group), end = read32(group + 4)
          if (code < start) hi = mid
          else if (code > end) lo = mid + 1
          else return read32(group + 8) + code - start
        }
        return 0
      })
    } else if (format === 4) {
      const count = read16(offset + 6) / 2
      const end = offset + read16(offset + 2)
      const ends = offset + 14, starts = ends + count * 2 + 2, deltas = starts + count * 2, ranges = deltas + count * 2
      if (!Number.isInteger(count) || count < 1 || end > cmap.length || ranges + count * 2 > end) throw new Error('segments')
      maps.push((code) => {
        if (code > 0xffff) return 0
        let lo = 0, hi = count
        while (lo < hi) {
          const mid = (lo + hi) >>> 1
          if (read16(ends + mid * 2) < code) lo = mid + 1
          else hi = mid
        }
        if (lo === count || code < read16(starts + lo * 2)) return 0
        const range = ranges + lo * 2
        const distance = read16(range)
        const glyphAt = range + distance + 2 * (code - read16(starts + lo * 2))
        const glyph = !distance ? code : glyphAt + 2 <= end ? read16(glyphAt) : 0
        return glyph ? (glyph + read16(deltas + lo * 2)) & 0xffff : 0
      })
    }
  }
  if (!maps.length) throw new Error('unicode')
  return (char: string) => maps.some((map) => {
    const glyph = map(char.codePointAt(0)!)
    return glyph > 0 && glyph < glyphCount
  })
}
