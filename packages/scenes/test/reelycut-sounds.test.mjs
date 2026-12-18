import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkReelyCutSounds } from '../_sfx/check.mjs'
import { reelycutCues } from '../_sfx/reelycut-cues.mjs'
import catalog from '../dist/catalog.json' with { type: 'json' }

test('릴리컷 효과음 원본 50개와 쇼트컷 효과음 42개를 함께 싣는다', async () => {
  const sources = await checkReelyCutSounds(fileURLToPath(new URL('../dist/_sfx/reelycut', import.meta.url)))
  assert.equal(catalog.sounds.filter(({ group }) => group === 'original').length, 42)
  assert.deepEqual(catalog.sounds.filter(({ group }) => group === 'reelycut').map(({ id, label }) => [id, label]),
    Object.entries(sources).map(([id, { label }]) => [id, label]))
  assert.ok(catalog.sounds.every(({ id }) => !id.startsWith('overseas-hon-bgm-')), 'MP3 배경음악은 WAV 효과음 카탈로그에서 제외')
  const motions = catalog.scenes.filter(({ category }) => category === 'motion')
  assert.equal(motions.length, 100)
  for (const motion of motions) assert.deepEqual(motion.sfx, reelycutCues('motion', {}, 1))
})

test('릴리컷 효과음의 순서와 크기는 글자 수 및 장면 길이를 따른다', () => {
  assert.deepEqual(reelycutCues('word-pop', { text: '한 줄|두 줄' }, 1), [
    { at: 0.1, sound: 'reelycut-pop', gain: 0.8 * 0.55 },
    { at: 0.4, sound: 'reelycut-pop', gain: 0.8 * 0.55 },
  ])
  assert.deepEqual(reelycutCues('focus-pull-in', {}, 1), [])
  assert.deepEqual(reelycutCues('R109', {}, 2), reelycutCues('pill-title', {}, 2))
  assert.deepEqual(reelycutCues('typewriter', { text: '한글 ABC', speed: 10 }, 1).map(({ at }) => at), [0, 0.2, 0.4])
})
