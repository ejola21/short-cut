import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { reelycutCues, reelycutCueEffects } from './reelycut-cues.mjs'

export async function checkReelyCutSounds(directory) {
  const sources = JSON.parse(await readFile(join(directory, 'sources.json'), 'utf8'))
  const entries = Object.entries(sources)
  const labels = new Set(entries.map(([, { label }]) => label))
  const expected = new Set(['sources.json', ...entries.map(([id]) => `${id}.wav`)])
  const files = await readdir(directory, { withFileTypes: true })
  if (entries.length !== 50 || labels.size !== 50 || files.length !== expected.size ||
      files.some((file) => !file.isFile() || !expected.has(file.name))) {
    throw new Error('릴리컷 효과음 목록과 파일이 일치하지 않습니다.')
  }
  for (const [id, entry] of entries) {
    const wav = await readFile(join(directory, `${id}.wav`))
    if (!/^reelycut-[a-z][a-z0-9-]*$/u.test(id) || !/^[가-힣0-9]+$/u.test(entry.label) ||
        entry.source !== '릴리컷 0.2.7(권리자 허락)' || createHash('sha256').update(wav).digest('hex') !== entry.sha256) {
      throw new Error(`릴리컷 효과음 출처 또는 SHA-256이 다릅니다. ${id}`)
    }
    if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
        wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(22) !== 2 || wav.readUInt32LE(24) !== 48_000 ||
        wav.readUInt16LE(34) !== 16) throw new Error(`효과음 형식을 확인해 주세요. ${id}`)
    let offset = 12
    while (offset + 8 <= wav.length && wav.toString('ascii', offset, offset + 4) !== 'data') {
      const size = wav.readUInt32LE(offset + 4)
      offset += 8 + size + size % 2
    }
    const length = offset + 8 <= wav.length ? wav.readUInt32LE(offset + 4) : 0
    if (!length || length % 4 || offset + 8 + length > wav.length || length / 192_000 !== entry.durationSec) {
      throw new Error(`효과음 길이가 다릅니다. ${id}`)
    }
    let squares = 0
    for (let i = offset + 8; i < offset + 8 + length; i += 2) squares += (wav.readInt16LE(i) / 32768) ** 2
    const rms = 20 * Math.log10(Math.sqrt(squares / (length / 2)))
    if (rms < -55 || rms > -5) throw new Error(`효과음 크기를 확인해 주세요. ${id} (${rms.toFixed(1)} dBFS)`)
  }
  for (const effect of reelycutCueEffects) reelycutCues(effect, {}, 6)
  return sources
}
