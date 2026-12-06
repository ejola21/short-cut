export const comparisonColors = Object.freeze({
  surface: '#111827', right: '#22C55E', wrong: '#EF4444', text: '#FFFFFF', wrongOpacity: 0.7,
})

export function comparisonIcon(correct) {
  const { surface, right, wrong } = comparisonColors
  const template = document.createElement('template')
  template.innerHTML = `<svg aria-hidden="true" viewBox="0 0 64 64" width="100%" height="100%">
    ${correct ? `<circle cx="32" cy="32" r="30" fill="${right}"/>` : ''}
    <path d="${correct ? 'M18 32l10 10 18-20' : 'M17 17l30 30m0-30L17 47'}" fill="none"
      stroke="${correct ? surface : wrong}" stroke-width="${correct ? 6 : 8}" stroke-linecap="round"
      stroke-linejoin="round" pathLength="1"/>
  </svg>`
  const svg = template.content.firstElementChild
  return { svg, path: svg.querySelector('path') }
}
