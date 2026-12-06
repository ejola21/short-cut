const assert = require('node:assert/strict')
const { test } = require('node:test')
const { collectSoundCues } = require('../src/main/engine/render/sound-effects.ts')

test('효과음은 기준 시각을 따르고 중복·무음 설정과 범위 밖 신호를 제거한다', () => {
  const catalog = { scenes: [{ id: 'fx.test', sfx: [
    { at: 'start', sound: 'pop', gain: 0.8 }, { at: 0.08, sound: 'pop' },
    { at: 0.2, sound: 'click', gain: 0 }, { at: 'end', sound: 'ding' }, { at: 3, sound: 'tick' },
  ] }] }
  const item = { start: 0.3, end: 1.2, sceneId: 'fx.test', params: {} }
  const plan = { items: [item, { ...item, start: 2, end: 2.5, params: { sfx: false } }] }
  assert.deepEqual(collectSoundCues(plan, catalog, 3), [
    { time: 0.3, sound: 'pop', gain: 0.8 }, { time: 1.2, sound: 'ding', gain: 1 },
  ])
  assert.deepEqual(collectSoundCues({ ...plan, sfx: false }, catalog, 3), [])
  assert.deepEqual(collectSoundCues(plan, catalog, 1.2), [{ time: 0.3, sound: 'pop', gain: 0.8 }])
})

test('표현 비교 효과음은 등장 순서를 따르며 두 등장의 간격은 0.6초다', () => {
  const scene = require('../../../packages/scenes/expr/compare/scene.json')
  const item = { sceneId: scene.id, start: 2, end: 4, params: {} }
  const cues = (params, end = item.end) => collectSoundCues({ items: [{ ...item, params, end }] }, { scenes: [scene] }, 5)
    .map(({ time, sound }) => [time, sound])
  assert.deepEqual(cues({}), [[2, 'wrong'], [2.6, 'correct']])
  assert.deepEqual(cues({ order: 'rightFirst' }), [[2, 'correct'], [2.6, 'wrong']])
  assert.deepEqual(cues({ order: 'wrongFirst' }, 2.5), [[2, 'wrong']])
  assert.deepEqual(cues({ sfx: false }), [])
})
