// https://developers.google.com/speed/webp/docs/riff_container
function chunk(name, data) {
  const header = Buffer.alloc(8)
  header.write(name)
  header.writeUInt32LE(data.length, 4)
  return Buffer.concat(data.length % 2 ? [header, data, Buffer.alloc(1)] : [header, data])
}

function bitstream(webp) {
  if (webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('WebP 프레임 형식을 확인해 주세요.')
  }
  for (let offset = 12; offset + 8 <= webp.length;) {
    const name = webp.toString('ascii', offset, offset + 4)
    const size = webp.readUInt32LE(offset + 4)
    const end = offset + 8 + size + size % 2
    if (end > webp.length) break
    if (name === 'VP8 ' || name === 'VP8L') return webp.subarray(offset, end)
    offset = end
  }
  throw new Error('WebP 프레임에 이미지 데이터가 없습니다.')
}

function animation(width, height, frames) {
  const extended = Buffer.alloc(10)
  extended[0] = 2
  extended.writeUIntLE(width - 1, 4, 3)
  extended.writeUIntLE(height - 1, 7, 3)
  const parts = [Buffer.from('WEBP'), chunk('VP8X', extended), chunk('ANIM', Buffer.alloc(6))]
  for (const [index, frame] of frames.entries()) {
    const header = Buffer.alloc(16)
    header.writeUIntLE(width - 1, 6, 3)
    header.writeUIntLE(height - 1, 9, 3)
    header.writeUIntLE(Math.round((index + 1) * 1000 / frames.length) - Math.round(index * 1000 / frames.length), 12, 3)
    header[15] = 2 // 이전 프레임과 섞지 않는다.
    parts.push(chunk('ANMF', Buffer.concat([header, bitstream(frame)])))
  }
  return chunk('RIFF', Buffer.concat(parts))
}

module.exports = { animation }
