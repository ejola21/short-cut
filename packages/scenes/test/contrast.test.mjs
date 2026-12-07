import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { lookNames, presets, resolveTheme } from '../_kit/theme.mjs'
import { comparisonColors } from '../_kit/compare.mjs'

function luminance(color) {
  const components = color.slice(1).match(/../g).map((hex) => {
    const channel = parseInt(hex, 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * components[0] + 0.7152 * components[1] + 0.0722 * components[2]
}

function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

test('열 가지 룩의 영상 위 제목은 밝은 바탕과 어두운 바탕에서 글자 경계 대비가 4.5 이상이다', async (t) => {
  const css = await readFile(new URL('../fx/title-basic/scene.css', import.meta.url), 'utf8')
  assert.match(css, /color: var\(--sc-text-on-video\)/)
  assert.match(css, /text-stroke: [^;]+var\(--sc-stroke\)/)
  for (const [preset, { textOnVideo, stroke }] of Object.entries(presets)) {
    const fillStroke = contrast(textOnVideo, stroke)
    assert.ok(fillStroke >= 4.5, preset)
    const edges = ['#101820', '#F2F2F2'].map((background) =>
      Math.max(contrast(textOnVideo, background), Math.min(fillStroke, contrast(stroke, background))))
    assert.ok(edges.every((value) => value >= 4.5), preset)
    t.diagnostic(`${preset} ${edges.map((value) => value.toFixed(2)).join(' / ')}`)
  }
})

test('카탈로그는 mono 식별자를 화이트로 표시하고 흑백 색 보정과 구분한다', async () => {
  const { looks, scenes } = JSON.parse(await readFile(new URL('../dist/catalog.json', import.meta.url), 'utf8'))
  assert.equal(looks.length, 10)
  assert.equal(looks.find(({ id }) => id === 'mono').name, lookNames.mono)
  assert.equal(lookNames.mono, '화이트')
  assert.equal(scenes.find(({ id }) => id === 'grade.mono').name, '흑백')
})

test('영상과 카드뉴스의 정오답 글자 및 아이콘 대비가 열 가지 룩에서 4.5 이상이다', (t) => {
  const { right, wrong, text, surface, wrongOpacity } = comparisonColors
  const dimmed = '#' + surface.slice(1).match(/../gu).map((channel, index) => Math.round(
    parseInt(channel, 16) * (1 - wrongOpacity) + parseInt(text.slice(index * 2 + 1, index * 2 + 3), 16) * wrongOpacity,
  ).toString(16).padStart(2, '0')).join('')
  for (const preset of Object.keys(presets)) {
    const ratios = [text, dimmed, right, wrong].map((foreground) => contrast(foreground, surface))
    assert.ok(ratios.every((ratio) => ratio >= 4.5), preset)
    t.diagnostic(`${preset} ${ratios.map((ratio) => ratio.toFixed(2)).join(' / ')}`)
  }
})

test('새 룩의 바탕 글자와 포인트색은 밝고 어두운 색을 지정해도 읽힌다', () => {
  for (const preset of Object.keys(presets)) {
    for (const accent of [undefined, '#FFFFFF', '#141416', '#1F4E79']) {
      const tokens = resolveTheme({ preset, overrides: accent ? { accent } : undefined })
      assert.ok(contrast(tokens.text, tokens.surface) >= 4.5, preset)
      assert.ok(contrast(tokens.textOnAccent, tokens.accent) >= 4.5, preset)
      if (tokens.captionStyle || accent) {
        assert.ok(contrast(tokens.accentOnSurface, tokens.surface) >= 4.5, preset)
        assert.ok(contrast(tokens.accentOnVideo, tokens.stroke) >= 4.5, preset)
      }
    }
  }
})
