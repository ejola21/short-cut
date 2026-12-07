import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import { test } from 'node:test'
import { countUp } from '../_kit/numbers.mjs'
import { emojiUrl, unsupportedEmoji } from '../_kit/emoji/index.mjs'
import { headBox, placeByFace } from '../_kit/face-anchor.mjs'
import { safeArea } from '../_kit/safe-area.mjs'

test('숫자 표기는 같은 진행도에서 같은 천 단위, 축약, 백분율을 그린다', () => {
  assert.equal(countUp(0, '1,027', 1), '1,027')
  assert.equal(countUp(0, '12K', 0.5), '6K')
  assert.equal(countUp(0, '87%', 1), '87%')
  assert.equal(countUp('1,000', '12K', 1 / 11), '2K')
})

test('대응표의 이모지에는 SVG가 있으며 목록 밖 이모지는 경고할 수 있다', async () => {
  const emoji = ['🔥', '✅', '🎁', '💬', '👇', '⭐', '📩', '👁', '❤️']
  assert.deepEqual(unsupportedEmoji(emoji.join(' ')), [])
  assert.deepEqual(unsupportedEmoji('한글 🐙 👩‍🚀'), ['🐙', '👩‍🚀'])
  assert.equal(emojiUrl('🐙'), undefined)
  await Promise.all(emoji.map((glyph) => access(new URL(emojiUrl(glyph)))))
})

test('얼굴 기준 배치는 머리카락 여백과 인스타 가림 영역을 고려한다', () => {
  const face = { cx: 0.65, cy: 0.4, w: 0.2, h: 0.1 }
  assert.ok(Math.abs(headBox(face).y - 0.29) < 1e-8)
  const box = placeByFace(face, { width: 0.3, height: 1 })
  assert.equal(box.side, 'left')
  assert.ok(box.x >= safeArea.left && box.x + box.width <= 1 - safeArea.right)
  assert.ok(box.y >= safeArea.top && box.y + box.height <= 1 - safeArea.bottom + 1e-8)
})
