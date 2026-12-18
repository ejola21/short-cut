import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function validateSounds(directory = import.meta.dirname) {
  const sources = JSON.parse(await readFile(join(directory, 'sources.json'), 'utf8'))
  const files = new Set(['sources.json', 'build.mjs', 'LICENSE.whatif.txt', 'LICENSE.overseas.txt'])
  for (const [id, entry] of Object.entries(sources)) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || !['own', 'CC0-1.0'].includes(entry.license) ||
        !entry.url || !/^[a-f0-9]{64}$/.test(entry.originalSha256) || !entry.processing) {
      throw new Error(`효과음 출처 또는 라이선스가 잘못되었습니다. ${id}`)
    }
    const name = entry.kind === 'bgm' ? entry.file : `${id}.wav`
    if (entry.kind === 'bgm' && name !== `${id}.mp3`) throw new Error(`배경음악 파일 이름을 확인해 주세요. ${id}`)
    files.add(name)
    const data = await readFile(join(directory, name))
    if (data.length !== entry.bytes || createHash('sha256').update(data).digest('hex') !== entry.sha256) {
      throw new Error(`효과음의 SHA-256이 다릅니다. ${name}`)
    }
    if (entry.kind === 'bgm') continue
    if (data.length < 44 || data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
        data.readUInt16LE(20) !== 1 || data.readUInt16LE(22) !== 2 ||
        data.readUInt32LE(24) !== 48_000 || data.readUInt16LE(34) !== 16) {
      throw new Error(`효과음은 48 kHz 스테레오 PCM 16비트 WAV여야 합니다. ${name}`)
    }
  }
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !files.has(entry.name)) throw new Error(`목록에 없는 효과음 자원입니다. ${entry.name}`)
  }
  return sources
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await validateSounds(process.argv[2])
