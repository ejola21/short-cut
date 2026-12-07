const { execFile } = require('node:child_process')
const { tmpdir } = require('node:os')
const { mkdtemp, rm } = require('node:fs/promises')
const { join } = require('node:path')
const { test } = require('node:test')
const { promisify } = require('node:util')

test('모든 HTML 장면을 같은 시각에 다시 그리면 픽셀 해시가 같다', { timeout: 120_000 }, async (t) => {
  const profile = await mkdtemp(join(tmpdir(), 'short-cut-scenes-determinism-'))
  t.after(() => rm(profile, { recursive: true, force: true }))
  const { stdout } = await promisify(execFile)(require('electron'), [
    join(__dirname, '../fixtures/scene-determinism.cjs'), profile,
  ], { timeout: 115_000 })
  t.diagnostic(stdout.trim())
})

test('모션 장면 100편의 픽셀 재현, 글자 폭과 글꼴을 검사한다', { timeout: 180_000 }, async (t) => {
  const profile = await mkdtemp(join(tmpdir(), 'short-cut-motion-scenes-'))
  t.after(() => rm(profile, { recursive: true, force: true }))
  const { stdout } = await promisify(execFile)(require('electron'), [
    join(__dirname, '../fixtures/motion-scenes.cjs'), profile,
  ], { timeout: 175_000 })
  const { scenes } = JSON.parse(stdout)
  t.diagnostic(`장면 ${scenes.length}편, 글자 폭 ${scenes.reduce((count, scene) => count + scene.fits, 0)}칸`)
})
