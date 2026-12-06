import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fitText } from '../_kit/text-fit.mjs'
import { itemSeed, randomAt } from '../_kit/rng.mjs'
import { timeline } from '../_kit/timeline.mjs'

test('글자는 어절과 단어 사이에서 줄을 나누고 상자 안의 최대 크기를 찾는다', () => {
  const layout = fitText('우리 함께 go home', { width: 70, height: 30 },
    (text, size) => text.length * size, { min: 5, max: 18, lineHeight: 1 })
  assert.deepEqual(layout, { size: 10, lines: ['우리 함께', 'go home'], fits: true })
})

test('시드 난수와 등장·유지·퇴장 계산은 호출 순서에 의존하지 않는다', () => {
  const seed = itemSeed(42, 'title')
  const first = randomAt(seed, 0)
  assert.notEqual(randomAt(seed, 1), first)
  assert.equal(randomAt(seed, 0), first)
  assert.deepEqual([0, 0.5, 1.5, 2].map((time) => timeline(time, 2, 0.5, 0.5)), [
    { phase: 'enter', progress: 0 }, { phase: 'hold', progress: 1 },
    { phase: 'exit', progress: 0 }, { phase: 'outside', progress: 0 },
  ])
})
