function channels(hex) {
  return hex.slice(1).match(/../gu).map((value) => Number.parseInt(value, 16) / 255)
}

export function filters({ color = '#181460', color2 = '#ff80b0' }) {
  const low = channels(color)
  const high = channels(color2)
  const names = ['r', 'g', 'b']
  const mapping = Object.fromEntries(names.map((channel, i) => [channel, `0/${low[i]} 1/${high[i]}`]))
  return {
    fadeIn: 0.3, fadeOut: 0.3,
    filters: [{ name: 'hue', args: { s: 0 } }, { name: 'curves', args: mapping }],
  }
}
