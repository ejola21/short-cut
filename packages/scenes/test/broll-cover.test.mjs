import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { verifyTextGlyphs } from '../../../tools/fonts/scene-glyphs.mjs'
import manifest from '../full/broll-cover/scene.json' with { type: 'json' }
import media from '../_media/sources.json' with { type: 'json' }

test('사진 위 제목 카드의 여섯 예시는 동봉한 바탕과 글꼴만 쓴다', async () => {
  const files = [
    'pretendard/Pretendard-ExtraBold.otf',
    'pretendard/Pretendard-SemiBold.otf',
    'nanum-pen/NanumPenScript-Regular.ttf',
  ]
  const [title, body, pen] = await Promise.all(files.map((file) => readFile(new URL(`../_fonts/${file}`, import.meta.url))))
  const defaults = Object.fromEntries(Object.entries(manifest.options.properties).map(([key, { default: value }]) => [key, value]))
  assert.deepEqual(manifest.presets.map(({ id }) => id), ['001', '014', '027', '041', '058', '073'])
  for (const { id, params } of manifest.presets) {
    const { background, badge, handle, nextLabel, sub, titleLines, titleFont, topLine, highlight } = { ...defaults, ...params }
    assert.ok(background.startsWith('#') || media.some(({ path }) => path === `${background}.jpg`), id)
    assert.ok(titleLines.some((line) => line.includes(highlight)), id)
    verifyTextGlyphs(titleFont === 'nanum-pen' ? pen : title, titleLines, `제목 ${id}`)
    verifyTextGlyphs(body, [badge, handle, nextLabel, sub, topLine], `안내 ${id}`)
  }
})
