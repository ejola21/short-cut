const clean = {
  fontBody: 'Pretendard', fontDisplay: 'Pretendard', text: '#FFFFFF', textOnVideo: '#FFFFFF', accent: '#FFE14D',
  surface: '#0A0D12', surfaceOpacity: 0.84, stroke: '#101722', radius: 0.16,
}

export const lookNames = { clean: '클린', bold: '볼드', friendly: '프렌들리', mono: '화이트' }

export const presets = {
  clean,
  bold: { ...clean, fontDisplay: 'Black Han Sans', text: '#FFF7E6', textOnVideo: '#FFF7E6', accent: '#FC9B24',
    surface: '#21131F', surfaceOpacity: 0.94, stroke: '#161016', radius: 0.08 },
  friendly: { ...clean, fontBody: 'LINE Seed Sans KR', fontDisplay: 'LINE Seed Sans KR',
    text: '#24203B', textOnVideo: '#FFF1FA', accent: '#752AB9', surface: '#FFF1FA', surfaceOpacity: 0.94, stroke: '#24203B', radius: 0.48 },
  mono: { ...clean, fontBody: 'SUIT', fontDisplay: 'SUIT', text: '#17202B', textOnVideo: '#F5F5F5', accent: '#006D73',
    surface: '#F5F5F5', surfaceOpacity: 0.96, stroke: '#17202B', radius: 0.05 },
}

export function applyTheme(style, theme) {
  const colors = { ...(presets[theme?.preset] ?? clean), ...theme?.overrides }
  for (const [key, value] of Object.entries(colors)) {
    const name = key.replace(/[A-Z]/g, (character) => '-' + character.toLowerCase())
    const css = key.startsWith('font') ? `"${value}"${value === 'Pretendard' ? '' : ', "Pretendard"'}, sans-serif` : key === 'radius' ? `${value}em` : String(value)
    style.setProperty(`--sc-${name}`, css)
  }
  return colors
}
