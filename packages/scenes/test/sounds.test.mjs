import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { validateSounds } from '../../sounds/build.mjs'

test('효과음 42개·배경음악 3개 원본은 검증되고 출처가 없는 파일을 추가하면 빌드가 실패한다', async (t) => {
  const sounds = fileURLToPath(new URL('../../sounds/', import.meta.url))
  const sources = await validateSounds(sounds)
  assert.equal(Object.keys(sources).length, 45)
  assert.equal(Object.values(sources).filter(({ kind }) => kind !== 'bgm').length, 42)
  assert.deepEqual(Object.entries(sources).filter(([, entry]) => entry.kind === 'bgm').map(([id]) => id).sort(),
    ['overseas-hon-bgm-1', 'overseas-hon-bgm-2', 'overseas-hon-bgm-3'])
  const scratch = await mkdtemp(join(tmpdir(), 'shortcut-sounds-integrity-'))
  t.after(() => rm(scratch, { recursive: true, force: true }))
  await cp(sounds, scratch, { recursive: true })
  await writeFile(join(scratch, 'unlisted.wav'), Buffer.alloc(44))
  const build = spawnSync(process.execPath, [join(sounds, 'build.mjs'), scratch], { encoding: 'utf8', timeout: 10_000 })
  assert.notEqual(build.status, 0)
  assert.match(build.stderr, /목록에 없는 효과음 자원/)
})
