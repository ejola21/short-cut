const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { mkdtemp, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { renderFrames } = require('../src/main/engine/render/frame-worker.ts')

test('오프스크린 워커가 60초 제목 계획을 1,800개의 중복 없는 RGBA 프레임으로 보낸다', { timeout: 240_000 }, async (t) => {
  const jobDir = await mkdtemp(join(tmpdir(), 'short-cut-frames-'))
  t.after(() => rm(jobDir, { recursive: true, force: true }))
  const width = 1080
  const height = 1920
  const fps = 30
  const count = 1800
  const plan = { seed: 77, output: { width, height }, items: [{
    id: 'frame-number', sceneId: 'fx.title-basic', start: 0, end: 60, params: { frameNumberFps: fps },
  }] }
  let tracking = 0
  let received = 0
  let retries = 0
  const rssSamples = []
  const hashes = new Set()
  const started = performance.now()
  await renderFrames({ executable: require('electron'), appPath: join(__dirname, '..') }, {
    jobDir, signal: t.signal, warn: (warnings) => assert.deepEqual(warnings, []),
    trackChild(child) {
      assert.ok(child.pid)
      tracking++
      return () => { tracking-- }
    },
  }, { plan }, { fps, count }, (frame) => {
    assert.equal(frame.frame, received++)
    assert.equal(frame.layer, 'front')
    assert.equal(frame.rgba.length, width * height * 4)
    assert.equal(frame.rgba.readUInt32LE(0), 0)
    const hash = createHash('sha256').update(frame.rgba.subarray(width * 400 * 4, width * 730 * 4)).digest('hex')
    assert.ok(!hashes.has(hash), `픽셀이 같은 프레임 ${frame.frame}`)
    hashes.add(hash)
    retries += frame.retries
    rssSamples.push(frame.rss)
  })
  const seconds = (performance.now() - started) / 1000
  assert.equal(tracking, 0)
  assert.equal(received, count)
  assert.equal(hashes.size, count)
  const mib = 1024 * 1024
  const peak = Math.max(...rssSamples)
  // Native image buffers and allocator reuse produce RSS spikes and troughs.
  // Compare the same percentile in equal-size windows once capture is warm.
  const windowSize = 240
  const percentiles = []
  for (let start = 120; start + windowSize <= count; start += windowSize) {
    const window = rssSamples.slice(start, start + windowSize).sort((a, b) => a - b)
    percentiles.push(window[Math.ceil(window.length * 0.9) - 1])
  }
  const growth = Math.max(...percentiles) - percentiles[0]
  t.diagnostic(JSON.stringify({ received, unique: hashes.size, retries, seconds, fps: count / seconds,
    frame119MiB: rssSamples[119] / mib, windowP90MiB: percentiles.map((rss) => rss / mib),
    growthMiB: growth / mib, peakMiB: peak / mib }))
  assert.ok(peak < 640 * mib, '최대 RSS가 640 MiB를 넘었습니다.')
  assert.ok(growth < 160 * mib, '준비 구간 이후 RSS 90백분위 증가가 160 MiB를 넘었습니다.')
})

test('같은 프레임 번호의 두 층을 구별하고 반투명 픽셀을 직선 알파 RGBA로 보낸다', { timeout: 30_000 }, async (t) => {
  const jobDir = await mkdtemp(join(tmpdir(), 'short-cut-layers-'))
  t.after(() => rm(jobDir, { recursive: true, force: true }))
  const frames = []
  const output = { width: 360, height: 640 }
  const items = [
    { id: 'front', sceneId: 'fx.title-basic', start: 0, end: 2, params: { text: '제목' } },
    { id: 'behind', sceneId: 'caption.basic', start: 0, end: 2, layer: 'behind', params: {} },
  ]
  const setup = {
    plan: { seed: 42, output, items },
    transcript: { segments: [{ words: [{ start: 0, end: 1, text: '자막', p: 1 }] }] },
    track: { fps: 30, frames: [] },
  }
  await renderFrames({ executable: require('electron'), appPath: join(__dirname, '..') }, {
    jobDir, signal: t.signal, warn: (warnings) => assert.deepEqual(warnings, []),
    trackChild: () => () => {},
  }, setup, { fps: 30, start: 0.5, count: 1 }, (frame) => frames.push(frame))
  assert.deepEqual(frames.map(({ frame, layer }) => [frame, layer]), [[0, 'front'], [0, 'behind']])
  assert.ok(!frames[0].rgba.equals(frames[1].rgba))
  const rgba = frames[1].rgba
  let match = false
  for (let i = 0; i < rgba.length; i += 4) {
    if (Math.abs(rgba[i + 3] - 214) > 1) continue
    if (Math.abs(rgba[i] - 10) <= 1 && Math.abs(rgba[i + 1] - 13) <= 1 && Math.abs(rgba[i + 2] - 18) <= 1) {
      match = true
      break
    }
  }
  assert.ok(match, '반투명 자막 배경의 RGBA 채널과 알파를 확인할 수 없습니다.')
})
