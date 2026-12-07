export function filters(_params, { width = 1080 } = {}) {
  const shift = Math.trunc(width * 0.006)
  return { fadeIn: 0.2, fadeOut: 0.2, filters: [
    { name: 'rgbashift', args: { rh: shift, bh: -shift } },
    { name: 'colorchannelmixer', args: { rr: 1.05, gg: 0.98, bb: 1 } },
  ] }
}
