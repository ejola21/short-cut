import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { validateSounds } from '../../sounds/build.mjs'

test('효과음 원본은 모두 검증되고 출처가 없는 파일을 추가하면 빌드가 실패한다', async (t) => {
  const sounds = fileURLToPath(new URL('../../sounds/', import.meta.url))
  assert.equal(Object.keys(await validateSounds(sounds)).length, 12)
  const scratch = await mkdtemp(join(tmpdir(), 'shortcut-sounds-integrity-'))
  t.after(() => rm(scratch, { recursive: true, force: true }))
  await cp(sounds, scratch, { recursive: true })
  await writeFile(join(scratch, 'unlisted.wav'), Buffer.alloc(44))
  const build = spawnSync(process.execPath, [join(sounds, 'build.mjs'), scratch], { encoding: 'utf8' })
  assert.notEqual(build.status, 0)
  assert.match(build.stderr, /목록에 없는 효과음 자원/)
})
