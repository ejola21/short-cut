const { execFile } = require('node:child_process')
const { mkdtemp, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { promisify } = require('node:util')

test('모션, 효과 프리셋, 세트, 카드뉴스의 편집 글자가 인스타그램 가림 영역을 피한다', { timeout: 300_000 }, async (t) => {
  const profile = await mkdtemp(join(tmpdir(), 'shortcut-safe-area-'))
  t.after(() => rm(profile, { recursive: true, force: true }))
  const { stdout } = await promisify(execFile)(require('electron'), [join(__dirname, 'safe-area.cjs'), profile],
    { timeout: 285_000 })
  t.diagnostic(stdout.trim())
})

test('보정한 모션 90편의 글자가 다른 글자와 그림을 새로 가리지 않는다', { timeout: 120_000 }, async (t) => {
  const profile = await mkdtemp(join(tmpdir(), 'shortcut-motion-overlap-'))
  t.after(() => rm(profile, { recursive: true, force: true }))
  const { stdout } = await promisify(execFile)(require('electron'), [join(__dirname, 'safe-area.cjs'), profile], {
    timeout: 110_000, env: { ...process.env, SHORTCUT_MOTION_OVERLAP: 'verify' },
  })
  t.diagnostic(stdout.trim())
})
