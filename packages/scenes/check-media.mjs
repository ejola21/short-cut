import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

// The imported JPEGs use baseline or progressive Huffman coding (SOF0 or SOF2).
function jpegSize(bytes) {
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return {}
  for (let offset = 2; offset + 9 <= bytes.length && bytes[offset] === 0xff;) {
    const marker = bytes[offset + 1]
    const length = bytes.readUInt16BE(offset + 2)
    if (length < 2 || offset + 2 + length > bytes.length || marker === 0xda) break
    if ((marker === 0xc0 || marker === 0xc2) && length >= 8) {
      return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) }
    }
    offset += 2 + length
  }
  return {}
}

export async function checkMedia(directory) {
  const entries = JSON.parse(await readFile(join(directory, 'sources.json'), 'utf8'))
  const files = new Set((await Promise.all(['photos', 'broll'].map(async (folder) =>
    (await readdir(join(directory, folder))).map((name) => `${folder}/${name}`)))).flat())
  for (const { path, kind, reelycutId, origin, description, width, height, sha256 } of entries) {
    const pattern = kind === 'photo' ? /^photos\/(\d{3}|before|after)\.jpg$/u : /^broll\/(\d{3})\.jpg$/u
    if (!['photo', 'broll'].includes(kind) || pattern.exec(path)?.[1] !== reelycutId ||
        !files.delete(path) || !origin?.trim() || !description?.trim()) {
      throw new Error(`사진 출처를 확인해 주세요. ${path}`)
    }
    const bytes = await readFile(join(directory, path))
    if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
      throw new Error(`사진 SHA-256이 목록과 다릅니다. ${path}`)
    }
    const size = jpegSize(bytes)
    if (width !== 1080 || height !== 1920 || size.width !== width || size.height !== height) {
      throw new Error(`사진은 1080×1920 JPEG여야 합니다. ${path}`)
    }
  }
  if (files.size) throw new Error(`출처 목록에 없는 사진이 있습니다. ${[...files].join(', ')}`)
}
