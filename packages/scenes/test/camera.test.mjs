import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keyframes as zoom } from '../camera/zoom-in/camera.js'
import { keyframes as follow } from '../camera/follow-face/camera.js'

for (const [name, keyframes] of [['확대', zoom], ['얼굴 따라가기', follow]]) {
  test(`${name}는 두 경계에서 원래 구도로 돌아오고 초당 0.15배를 넘기지 않는다`, () => {
    const frames = keyframes({ scale: 2 }, { duration: 3, face: () => ({ cx: 0.7, cy: 0.6 }) })
    const identity = { scale: 1, cx: 0.5, cy: 0.5, rotate: 0 }
    assert.deepEqual(frames[0], { t: 0, ...identity })
    assert.deepEqual(frames.at(-1), { t: 3, ...identity })
    assert.ok(frames[45].scale > 1.1 && frames[45].scale <= 1.15)
    for (let i = 1; i < frames.length; i++) {
      assert.ok(Math.abs(frames[i].scale - frames[i - 1].scale) <= 0.15 * (frames[i].t - frames[i - 1].t) + 1e-9)
    }
    const short = keyframes({ scale: 2 }, { duration: 1, face: () => null })
    assert.ok(short.every(({ scale }) => scale === 1))
  })
}

test('얼굴 따라가기는 한 프레임씩 흔들리는 얼굴 위치를 평활화한다', () => {
  const frames = follow({ scale: 2 }, { duration: 3,
    face: (t) => ({ cx: Math.round(t * 30) % 2 ? 0.7 : 0.3, cy: 0.5 }) })
  const changes = frames.slice(1).map(({ cx }, index) => Math.abs(cx - frames[index].cx))
  assert.ok(Math.max(...changes) < 0.04)
})

test('짧은 확대와 흔들림은 시드로 재현되고 양 끝에서 원래 위치로 복귀한다', async () => {
  const modules = await Promise.all([import('../camera/punch-in/camera.js'), import('../camera/shake/camera.js')])
  for (const { keyframes } of modules) {
    const context = { duration: 2.4, seed: 42 }
    const frames = keyframes({}, context)
    assert.deepEqual(frames, keyframes({}, context))
    for (const { t, ...frame } of [frames[0], frames.at(-1)]) assert.deepEqual(frame, { scale: 1, cx: 0.5, cy: 0.5, rotate: 0 })
    assert.ok(frames.some(({ scale }) => scale > 1))
    assert.ok(frames.slice(1).every(({ t, scale }, i) => Math.abs(scale - frames[i].scale) <= 0.15 * (t - frames[i].t) + 1e-8))
  }
  assert.notDeepEqual(modules[1].keyframes({}, { duration: 2, seed: 7 }), modules[1].keyframes({}, { duration: 2, seed: 8 }))
})
