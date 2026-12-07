export function filters(_params, { width = 1080 } = {}) {
  return {
    fadeIn: 0.4, fadeOut: 0.3,
    region: { type: 'face-band', halfHeight: 0.165, feather: 0.3 },
    filters: [{ name: 'gblur', args: { sigma: width * 0.012, steps: 3 } }],
  }
}
