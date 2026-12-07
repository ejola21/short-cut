import assert from 'node:assert/strict'
import { test } from 'node:test'
import { presets, resolveTheme } from '../_kit/theme.mjs'

const rgb = (hex) => hex.slice(1).match(/../gu).map((part) => parseInt(part, 16) / 255)
function luminance(color) {
  return color.map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
}
const ratio = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)

test('카드 본문과 강조 글자는 모든 룩의 바탕과 상자에서 4.5 이상 대비를 낸다', () => {
  for (const name of Object.keys(presets)) {
    const theme = resolveTheme({ preset: name })
    const base = rgb(theme.surface)
    const accent = rgb(theme.accent)
    const panel = base.map((channel, i) => 0.94 * channel + 0.06 * accent[i])
    for (const foreground of [rgb(theme.text), rgb(theme.accentOnSurface)]) {
      assert.ok(ratio(foreground, base) >= 4.5, name)
      assert.ok(ratio(foreground, panel) >= 4.5, name)
    }
  }
})
