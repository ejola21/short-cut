import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function checkFFmpeg(buildconf, decoders) {
  const flags = new Set(buildconf.match(/--[\w-]+(?:=[^\s'"]+)?/gu) ?? [])
  for (const flag of ['--enable-libdav1d', '--disable-gpl', '--disable-nonfree']) {
    if (!flags.has(flag)) throw new Error(`FFmpeg 빌드 설정이 필요합니다: ${flag}`)
  }
  if ([...flags].some((flag) => /^--enable-(?:gpl|nonfree|libx264|libx265)(?:=|$)/u.test(flag))) {
    throw new Error('FFmpeg에 GPL 또는 nonfree 구성이 들어 있습니다.')
  }
  if (!/^\s*V\S{5}\s+libdav1d\s/mu.test(decoders)) throw new Error('FFmpeg에 libdav1d 해독기가 없습니다.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const executable = process.argv[2]
    if (!executable) throw new Error('사용법: node tools/native/check-ffmpeg.mjs <ffmpeg 경로>')
    const run = (arg) => {
      const result = spawnSync(executable, ['-hide_banner', arg], { encoding: 'utf8' })
      if (result.error) throw result.error
      if (result.status !== 0) throw new Error(`FFmpeg 검사 명령에 실패했습니다: ${arg}`)
      return result.stdout + result.stderr
    }
    checkFFmpeg(run('-buildconf'), run('-decoders'))
    console.log('FFmpeg LGPL·dav1d 검사 통과')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
