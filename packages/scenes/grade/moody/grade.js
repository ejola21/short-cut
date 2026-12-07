export function filters() {
  return {
    fadeIn: 0.35,
    filters: [
      { name: 'hue', args: { s: 0.6 } },
      { name: 'curves', args: { r: '0/0 0.25/0.14 0.50/0.38 1/0.96',
        g: '0/0.03 0.25/0.19 0.50/0.40 1/0.92', b: '0/0.05 0.25/0.21 0.50/0.40 1/0.86' } },
      { name: 'vignette', args: { angle: 0.36 } },
    ],
  }
}
