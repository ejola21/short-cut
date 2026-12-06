import { readFile, writeFile } from 'node:fs/promises'
import { nativeImage } from 'electron'

const columns = 4
const thumbWidth = 270
const thumbHeight = Math.round(1350 * thumbWidth / 1080)
const gap = 12

export async function writeCardSheet(files: string[], output: string, signal: AbortSignal) {
  const rows = Math.ceil(files.length / columns)
  const width = columns * thumbWidth + (columns + 1) * gap
  const height = rows * thumbHeight + (rows + 1) * gap
  // 각 픽셀의 RGB는 #F0F0F0이고 알파는 완전 불투명이다.
  const background = Buffer.alloc(width * height * 4, Buffer.from([0xf0, 0xf0, 0xf0, 0xff]))
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted()
    const image = nativeImage.createFromBuffer(await readFile(file)).resize({ width: thumbWidth, height: thumbHeight, quality: 'best' })
    if (image.isEmpty()) throw new Error('한눈에보기용 카드 그림을 읽지 못했습니다.')
    const thumb = image.toBitmap()
    const rowBytes = thumbWidth * 4
    const x = gap + index % columns * (thumbWidth + gap)
    const y = gap + Math.floor(index / columns) * (thumbHeight + gap)
    for (let row = 0; row < thumbHeight; row++) {
      thumb.copy(background, ((y + row) * width + x) * 4, row * rowBytes, (row + 1) * rowBytes)
    }
  }
  signal.throwIfAborted()
  const sheet = nativeImage.createFromBitmap(background, { width, height, scaleFactor: 1 })
  await writeFile(output, sheet.toJPEG(88))
}
