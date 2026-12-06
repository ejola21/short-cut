import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { presets } from '../_kit/theme.mjs'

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

test('네 룩의 영상 위 제목은 밝은 바탕과 어두운 바탕에서 글자 경계 대비가 4.5 이상이다', async (t) => {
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
