const clean = {
  fontBody: 'Pretendard', fontDisplay: 'Pretendard', text: '#FFFFFF', textOnVideo: '#FFFFFF', accent: '#FFE14D',
  surface: '#0A0D12', surfaceOpacity: 0.84, stroke: '#101722', radius: 0.16,
}

export const lookNames = {
  clean: '클린', bold: '볼드', friendly: '프렌들리', mono: '화이트',
  'plain-mono': '담백 흑백', warm: '따뜻한 톤', navy: '짙은 남색',
  'fast-open': '빠른 오프닝', 'calm-open': '차분한 시작', typewriter: '또박또박',
}

export const presets = {
  clean,
  bold: { ...clean, fontDisplay: 'Black Han Sans', text: '#FFF7E6', textOnVideo: '#FFF7E6', accent: '#FC9B24',
    surface: '#21131F', surfaceOpacity: 0.94, stroke: '#161016', radius: 0.08 },
  friendly: { ...clean, fontBody: 'LINE Seed Sans KR', fontDisplay: 'LINE Seed Sans KR',
    text: '#24203B', textOnVideo: '#FFF1FA', accent: '#752AB9', surface: '#FFF1FA', surfaceOpacity: 0.94, stroke: '#24203B', radius: 0.48 },
  mono: { ...clean, fontBody: 'SUIT', fontDisplay: 'SUIT', text: '#17202B', textOnVideo: '#F5F5F5', accent: '#006D73',
    surface: '#F5F5F5', surfaceOpacity: 0.96, stroke: '#17202B', radius: 0.05 },
  'plain-mono': { ...clean, fontBodyWeight: 800, fontDisplayWeight: 900, fontEmphasisWeight: 900, surface: '#141416', accent: '#FF7A59',
    surfaceOpacity: 238 / 255, radius: 0.224, captionStyle: 'box', captionEmphasis: 'color' },
  warm: { ...clean, fontBodyWeight: 900, fontDisplay: 'Noto Serif KR', fontDisplayWeight: 900,
    fontEmphasis: 'Noto Serif KR', fontEmphasisWeight: 900, surface: '#7A4B2E', accent: '#F6C177',
    text: '#FFF4E2', textOnVideo: '#FFF4E2', surfaceOpacity: 238 / 255, radius: 0.8,
    captionStyle: 'shadow', captionEmphasis: 'mark', captionScale: 1.2 },
  navy: { ...clean, fontBodyWeight: 900, fontDisplay: 'Do Hyeon', fontDisplayWeight: 400,
    fontEmphasis: 'Black Han Sans', fontEmphasisWeight: 400, surface: '#16264F', accent: '#8EC5FF',
    stroke: '#16264F', surfaceOpacity: 238 / 255, radius: 0, captionStyle: 'outline', captionEmphasis: 'pop', captionScale: 1.4 },
  'fast-open': { ...clean, fontBodyWeight: 800, fontDisplayWeight: 900, fontEmphasisWeight: 900,
    surface: '#101012', accent: '#DDF08A', surfaceOpacity: 238 / 255, radius: 0.24,
    captionStyle: 'shadow', captionEmphasis: 'color', hookCaption: 'word-swap', hookTitle: 'blur-slide', hookKeyword: 'scramble' },
  'calm-open': { ...clean, fontBodyWeight: 800, fontDisplay: 'Noto Serif KR', fontDisplayWeight: 900,
    fontEmphasis: 'Noto Serif KR', fontEmphasisWeight: 900, surface: '#2E3A35', accent: '#EAD9A8',
    surfaceOpacity: 238 / 255, radius: 0.8, captionStyle: 'shadow', captionEmphasis: 'color',
    hookTitle: 'rise', hookKeyword: 'underline', titleLayout: 'big-key' },
  typewriter: { ...clean, fontBodyWeight: 800, fontDisplayWeight: 900, fontEmphasisWeight: 900, surface: '#F3EFE6', text: '#161618',
    accent: '#FFC766', surfaceOpacity: 238 / 255, radius: 0.2, captionStyle: 'box', captionEmphasis: 'mark',
    captionReveal: 'words', hookTitle: 'type', hookKeyword: 'mark', titleLayout: 'left' },
}

const channels = (hex) => hex.slice(1, 7).match(/../g).map((channel) => parseInt(channel, 16))
const hex = (rgb) => '#' + rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')
const luminance = (color) => channels(color).map((channel) => channel / 255)
  .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
export const textOnColor = (color) => contrast(1, luminance(color)) >= contrast(0, luminance(color)) ? '#FFFFFF' : '#000000'

function readableAccent(color, background, panel = background) {
  const bound = luminance(background)
  const panelLuminance = luminance(panel)
  const original = channels(color)
  const target = textOnColor(background) === '#FFFFFF' ? 255 : 0
  for (let step = 0; step <= 20; step++) {
    const candidate = hex(original.map((channel) => channel + (target - channel) * step / 20))
    const luma = luminance(candidate)
    if (contrast(luma, bound) >= 4.5 && contrast(luma, panelLuminance) >= 4.5) return candidate
  }
  return hex([target, target, target])
}

export function resolveTheme(theme) {
  const tokens = { ...clean, ...(Object.hasOwn(presets, theme?.preset) ? presets[theme.preset] : clean), ...theme?.overrides }
  tokens.fontBodyWeight ??= 700
  tokens.fontDisplayWeight ??= 700
  tokens.fontEmphasis ??= tokens.fontBody
  tokens.fontEmphasisWeight ??= tokens.fontBodyWeight
  if (theme?.overrides?.fontBody) {
    tokens.fontBodyWeight = 700
    tokens.fontEmphasis = tokens.fontBody
    tokens.fontEmphasisWeight = 700
  }
  if (theme?.overrides?.fontDisplay) tokens.fontDisplayWeight = 700
  const accent = channels(tokens.accent)
  const panel = hex(channels(tokens.surface).map((channel, index) => channel * .94 + accent[index] * .06))
  tokens.accentOnSurface = tokens.captionStyle || theme?.overrides?.accent
    ? readableAccent(tokens.accent, tokens.surface, panel) : tokens.accent
  tokens.accentOnVideo = tokens.captionStyle || theme?.overrides?.accent
    ? readableAccent(tokens.accent, tokens.stroke) : tokens.accent
  tokens.textOnAccent = textOnColor(tokens.accent)
  tokens.customAccent = Boolean(theme?.overrides?.accent)
  return tokens
}

export function applyTheme(style, theme) {
  const colors = resolveTheme(theme)
  for (const [key, value] of Object.entries(colors)) {
    const name = key.replace(/[A-Z]/g, (character) => '-' + character.toLowerCase())
    const css = ['fontBody', 'fontDisplay', 'fontEmphasis'].includes(key)
      ? `"${value}"${value === 'Pretendard' ? '' : ', "Pretendard"'}, sans-serif` : key === 'radius' ? `${value}em` : String(value)
    style.setProperty(`--sc-${name}`, css)
  }
  return colors
}
