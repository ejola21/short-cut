import { createHash } from 'node:crypto'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const [directory, platform, whisperVersion, whisperSource, whisperFlags, ffmpegVersion, ffmpegSource, ffmpegFlags] =
  process.argv.slice(2)
const files = {
  'whisper-cli': { version: whisperVersion, source: whisperSource, flags: whisperFlags.split(' ') },
  ffmpeg: { version: ffmpegVersion, source: ffmpegSource, flags: ffmpegFlags.split(' ') },
  ffprobe: { version: ffmpegVersion, source: ffmpegSource, flags: ffmpegFlags.split(' ') },
}
const extension = platform.startsWith('win32-') ? '.exe' : ''
for (const [name, entry] of Object.entries(files)) {
  entry.sha256 = createHash('sha256').update(await readFile(join(directory, platform, name + extension))).digest('hex')
}
const manifest = join(directory, 'manifest.json')
const previous = await readFile(manifest, 'utf8').then(JSON.parse, (error) => {
  if (error.code !== 'ENOENT') throw error
  return {}
})
await writeFile(`${manifest}.part`, JSON.stringify({ ...previous, [platform]: files }, null, 2) + '\n')
await rename(`${manifest}.part`, manifest)
