const assert = require('node:assert/strict')
const { mkdtemp, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { cameraCrop, interpolateCamera, jumpcutBoundaries, projectCameraCrops } = require('../src/main/engine/render/camera.ts')

test('카메라 키프레임은 양끝을 유지하고 중간을 선형 보간한다', () => {
  const first = { t: 0, scale: 1, cx: 0.5, cy: 0.5, rotate: 0 }
  const last = { t: 2, scale: 2, cx: 0.75, cy: 0.25, rotate: 0.2 }
  assert.deepEqual(interpolateCamera([first, last], 1), { t: 1, scale: 1.5, cx: 0.625, cy: 0.375, rotate: 0.1 })
  assert.deepEqual(interpolateCamera([first, last], -1), { ...first, t: -1 })
  assert.deepEqual(interpolateCamera([first, last], 3), { ...last, t: 3 })
  assert.deepEqual(interpolateCamera([], 1), { ...first, t: 1 })
})

test('얼굴이 가장자리에 있어도 프레임 밖으로 자르지 않는다', () => {
  assert.deepEqual(cameraCrop({ t: 0, cx: 0.99, cy: 0.01, scale: 2, rotate: 0 }, { width: 1080, height: 1920 }),
    { w: 540, h: 960, x: 540, y: 0, angle: '0.00000000' })
})

test('점프컷은 실제 컷 프레임에서 바로 바뀌고 중간에 확대가 움직이지 않는다', async () => {
  const boundaries = jumpcutBoundaries({ keeps: [{ start: 0.2, end: 1.22 }, { start: 2, end: 3 }, { start: 4, end: 5 }] }, 24)
  assert.deepEqual(boundaries, [1, 2])
  const output = { width: 1080, height: 1920, fps: 30 }
  const plan = { jumpcut: 'light', items: [] }
  const crops = await projectCameraCrops(plan, { scenes: [] }, '', undefined, output, 3, undefined, boundaries)
  assert.equal(crops[29].w, 1080)
  assert.equal(crops[30].w, Math.round(1080 / 1.15))
  assert.deepEqual(crops[30], crops[59])
  assert.deepEqual(crops[60], crops[29])
  assert.deepEqual(jumpcutBoundaries({ keeps: [{ start: 0, end: 1 }, { start: 1, end: 2 }] }, 30), [])
})

test('명시한 카메라 장면은 구간 동안 점프컷보다 우선한다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-jumpcut-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  await writeFile(join(directory, 'camera.mjs'),
    'export const keyframes = () => [{ t: 0, scale: 1.35, cx: 0.5, cy: 0.5, rotate: 0 }]')
  const catalog = { scenes: [{ id: 'camera.test', kind: 'camera', directory: '.', module: 'camera.mjs' }] }
  const plan = { jumpcut: 'strong', items: [{ sceneId: 'camera.test', start: 1.2, end: 1.8, params: {} }] }
  const output = { width: 1080, height: 1920, fps: 30 }
  const crops = await projectCameraCrops(plan, catalog, directory, undefined, output, 3, t.signal, [1, 2])
  assert.equal(crops[35].w, Math.round(1080 / 1.22))
  assert.equal(crops[36].w, Math.round(1080 / 1.35))
  assert.equal(crops[53].w, crops[36].w)
  assert.equal(crops[54].w, crops[35].w)
})

test('실제 추적 영상에서 확대와 복귀 중 모든 프레임에 도입 제목을 표시하고 머리와 자막을 피한다', async () => {
  const { frameHeads, intersectBoxes, resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const directory = join(__dirname, '../../../packages/scenes/dist')
  const catalog = require(join(directory, 'catalog.json'))
  const output = { width: 1080, height: 1920, fps: 30 }
  // First 75 output frames from the 03 자료 배포 recording, in output pixels.
  const frames = require('../fixtures/hook-track.json').map(([cx, cy, w, h], index) => ({
    t: index / 30, face: { cx: cx / 1080, cy: cy / 1920, w: w / 1080, h: h / 1920, score: 1 },
  }))
  const track = { fps: 30, frames }
  const words = '장을 볼 때 빠뜨리는 게 있다면 이 목록을 써 보세요.'.split(' ')
    .map((text, i) => ({ text, start: i / 4, end: (i + 1) / 4 }))
  const transcript = { segments: [{ start: 0, end: 2.5, words }] }
  const plan = { items: [
    { id: 'hook', sceneId: 'title.hook', start: 0, end: 2.5, layer: 'front', params: { position: 'auto' } },
    { id: 'caption', sceneId: 'caption.basic', start: 0, end: 2.5, layer: 'front', params: { wordsPerChunk: 3 } },
    { id: 'camera', sceneId: 'camera.punch-in', speed: 'fast', start: 0, end: 2, params: { scale: 1.45, rampSec: 0.18, speed: 'fast' } },
  ] }
  const crops = await projectCameraCrops(plan, catalog, directory, track, output, 2.5)
  assert.ok(crops[59].w < crops[60].w)
  const heads = frameHeads(track, 30, 2.5, output, crops)
  const { layouts: [title, captions], warnings } = resolveLayouts(plan, catalog, transcript, heads, 30)
  assert.deepEqual(warnings, [])
  assert.equal(new Set(title.map(({ box }) => box.scale)).size, 1)
  for (const [i, head] of heads.entries()) {
    const active = (span) => span.start <= i / 30 && i / 30 < span.end
    const box = title.find(active)?.box
    assert.ok(box, 'title frame ' + i)
    assert.ok(!intersectBoxes(box, head), 'head frame ' + i)
    assert.ok(!captions.some((s) => active(s) && intersectBoxes(box, s.box)), 'caption frame ' + i)
  }
})
