const assert = require('node:assert/strict')
const { execFile } = require('node:child_process')
const { access, mkdtemp, readFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { promisify } = require('node:util')
const Ajv = require('ajv')
const { trackerDeadline } = require('../src/main/engine/analysis/track-video.ts')

test('응답하지 않는 분석 창은 제한 시간에 종료하고 취소도 창을 닫는다', async () => {
  let closes = 0
  const fakeWindow = { analyze: () => new Promise(() => {}), close: () => { closes++ } }
  const controller = new AbortController()
  await assert.rejects(trackerDeadline(fakeWindow.analyze(), fakeWindow.close, controller.signal, 10), {
    code: 'tracker_unresponsive', retryable: true,
  })
  assert.equal(closes, 1)
  const pending = trackerDeadline(fakeWindow.analyze(), fakeWindow.close, controller.signal)
  const cancelled = Error('취소')
  controller.abort(cancelled)
  await assert.rejects(pending, cancelled)
  assert.equal(closes, 2)
})

test('같은 영상의 GPU·CPU 마스크가 IoU 0.99 이상이고 외부 요청은 성공하지 않는다', { timeout: 90_000 }, async (t) => {
  const root = join(__dirname, '..', '..', '..')
  const platform = `${process.platform}-${process.arch}`
  const native = join(root, 'native')
  const resources = [
    join(native, 'vision', 'vision_bundle.mjs'), join(native, 'models', 'face.tflite'),
    join(native, 'models', 'selfie.tflite'), join(native, platform, 'ffmpeg'),
  ]
  if (!(await Promise.all(resources.map((file) => access(file).then(() => true, () => false)))).every(Boolean)) {
    return t.skip('네이티브 도구와 오프라인 추적 모델을 준비하면 실제 추적을 시험합니다.')
  }

  const directory = await mkdtemp(join(tmpdir(), 'shortcut-tracker-test-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const run = promisify(execFile)
  await run(require('electron'), [join(__dirname, '../fixtures/tracker-harness.cjs'), directory, 'compare', '60'], {
    timeout: 85_000,
  })
  const metrics = JSON.parse(await readFile(join(directory, 'metrics.json'), 'utf8'))
  const validate = new Ajv().compile(require('../../../packages/schema/track.schema.json'))
  for (const delegate of ['GPU', 'CPU']) {
    const result = metrics[delegate]
    assert.equal(result.frames, 60)
    assert.equal(result.attempted - result.blocked, 0)
    const track = JSON.parse(await readFile(join(directory, `track-${delegate}.json`), 'utf8'))
    assert.ok(validate(track), JSON.stringify(validate.errors))
    assert.equal(track.frames.length, 60)
    assert.equal(track.fps, 30)
    assert.ok(track.frames.some(({ face }) => face))
  }
  const [gpu, cpu] = await Promise.all(['GPU', 'CPU'].map((delegate) => readFile(join(directory, `mask-${delegate}.gray`))))
  const pixels = 540 * 360
  assert.equal(gpu.length, 60 * pixels)
  assert.equal(gpu.length, cpu.length)
  for (const mask of [gpu, cpu]) {
    assert.equal(mask[0], 0, '합성 영상 왼쪽 위의 배경은 검정이어야 합니다.')
    assert.equal(mask[539], 0, '합성 영상 오른쪽 위의 배경은 검정이어야 합니다.')
  }
  let iouSum = 0
  let nonempty = 0
  for (let offset = 0; offset < gpu.length; offset += pixels) {
    let union = 0
    let intersect = 0
    for (let i = offset; i < offset + pixels; i++) {
      if (gpu[i] || cpu[i]) union++
      if (gpu[i] && cpu[i]) intersect++
    }
    if (union) {
      nonempty++
      iouSum += intersect / union
    }
  }
  assert.ok(nonempty > 0)
  const iou = iouSum / nonempty
  assert.ok(iou >= 0.99, `IoU ${iou}`)
  t.diagnostic(`IoU ${iou.toFixed(5)}, 외부 요청 성공 0건`)
})

test('60 fps 영상의 짝수 프레임만 추론하고 전체 프레임의 얼굴과 마스크를 보존한다', { timeout: 90_000 }, async (t) => {
  const root = join(__dirname, '..', '..', '..')
  const platform = `${process.platform}-${process.arch}`
  const required = ['vision/vision_bundle.mjs', 'models/face.tflite', 'models/selfie.tflite', `${platform}/ffmpeg`]
  if (!(await Promise.all(required.map((file) => access(join(root, 'native', file)).then(() => true, () => false)))).every(Boolean)) {
    return t.skip('네이티브 도구와 오프라인 추적 모델을 준비하면 60 fps 영상으로 시험합니다.')
  }

  const directory = await mkdtemp(join(tmpdir(), 'shortcut-tracker-stride-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  await promisify(execFile)(require('electron'), [
    join(__dirname, '../fixtures/tracker-harness.cjs'), directory, 'compare', '60', '60',
  ], { timeout: 85_000 })
  const metrics = JSON.parse(await readFile(join(directory, 'metrics.json'), 'utf8'))
  for (const delegate of ['GPU', 'CPU']) {
    assert.equal(metrics[delegate].frames, 60)
    assert.equal(metrics[delegate].inferredFrames, 30)
    const { fps, frames } = JSON.parse(await readFile(join(directory, `track-${delegate}.json`), 'utf8'))
    const masks = await readFile(join(directory, `mask-${delegate}.gray`))
    const frameBytes = 540 * 360
    assert.equal(fps, 60)
    assert.equal(frames.length, 60)
    assert.equal(masks.length, 60 * frameBytes)
    assert.ok(frames.some(({ face }) => face))
    for (let i = 0; i < frames.length; i += 2) {
      assert.deepEqual(frames[i + 1].face, frames[i].face)
      assert.equal(frames[i + 1].t, (i + 1) / 60)
      const start = i * frameBytes
      assert.ok(masks.subarray(start, start + frameBytes).equals(masks.subarray(start + frameBytes, start + 2 * frameBytes)))
    }
  }
})
