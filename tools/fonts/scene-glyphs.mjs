// Pretendard는 모든 룩이 함께 쓰는 대체 글꼴이다. 파일 해시는 글꼴 빌드에서 검사한다.
const unsupported = /[^\t\r\n\x20-\x7e\u3131-\u3163\uac00-\ud7a3‘’“”…「」·–—→]/u

export function checkSceneGlyphs(source, file) {
  if (file.endsWith('.css')) source = source.replace(/\\([\da-f]{1,6})\s?/giu, '&#x$1;')
  const decoded = source.replace(/\\u(?:\{([\da-f]{1,6})\}|([\da-f]{4}))|&#(x[\da-f]+|\d+);/giu,
    (_, braced, fixed, entity) => {
      const code = entity && !entity.startsWith('x') && !entity.startsWith('X')
        ? Number(entity) : Number.parseInt(braced ?? fixed ?? entity.slice(1), 16)
      return code <= 0x10ffff ? String.fromCodePoint(code) : '\uFFFD'
    })
  const character = unsupported.exec(decoded)?.[0]
  const entity = /&(?!(?:amp|lt|gt|quot|apos|nbsp);)[a-z]+;/iu.exec(decoded)?.[0]
  if (character || entity) {
    const label = character ? `${character} (U+${character.codePointAt(0).toString(16).toUpperCase()})` : entity
    throw new Error(`동봉 글꼴 범위 밖 글자입니다. ${file}: ${label}. 그림은 SVG로 그려 주세요.`)
  }
}

export function verifyFallbackGlyphs(font) {
  const codes = Array.from({ length: 0xd7a3 - 0x20 + 1 }, (_, index) => index + 0x20)
    .filter((code) => !unsupported.test(String.fromCharCode(code)))
  verifyFontGlyphs(font, codes, '대체 글꼴')
}

export function verifyImportedGlyphs(font, file) {
  verifyFontGlyphs(font, [...'09Aa한글'].map((letter) => letter.codePointAt(0)).sort((a, b) => a - b), file)
}

export function verifyTextGlyphs(font, texts, label) {
  const codes = [...new Set(texts.flatMap((text) => [...text].map((letter) => letter.codePointAt(0))))].sort((a, b) => a - b)
  verifyFontGlyphs(font, codes, label)
}

function verifyFontGlyphs(font, codes, label) {
  const u16 = (offset) => font.readUInt16BE(offset)
  let cmap
  for (let i = 0; i < u16(4); i++) {
    const offset = 12 + i * 16
    if (font.toString('ascii', offset, offset + 4) === 'cmap') cmap = font.readUInt32BE(offset + 8)
  }
  let table
  for (let i = 0; cmap !== undefined && i < u16(cmap + 2); i++) {
    const record = cmap + 4 + i * 8
    const start = cmap + font.readUInt32BE(record + 4)
    if (u16(record) === 3 && u16(record + 2) === 1 && u16(start) === 4) table = start
  }
  if (table === undefined) throw new Error(`${label}의 유니코드 cmap을 찾을 수 없습니다.`)

  // BMP 형식 4의 끝점, 시작점, 델타, 글리프 배열 오프셋은 각각 별도 배열이다.
  const count = u16(table + 6) / 2
  const endCodes = table + 14
  const startCodes = endCodes + 2 * count + 2
  const deltas = startCodes + 2 * count
  const offsets = deltas + 2 * count
  let segment = 0
  for (const code of codes) {
    while (segment < count - 1 && u16(endCodes + 2 * segment) < code) segment++
    const start = u16(startCodes + 2 * segment)
    const delta = u16(deltas + 2 * segment)
    const range = offsets + 2 * segment
    const distance = u16(range)
    const index = code < start ? 0 : distance ? u16(range + distance + 2 * (code - start)) : code
    if (!index || !((index + delta) & 0xffff)) {
      throw new Error(`${label}에 글자가 없습니다. U+${code.toString(16).toUpperCase()}`)
    }
  }
}
