export function filters({ speed = 1.2 }) {
  return {
    region: { type: 'face-circle', speed, radius: 1.2, feather: 0.08 },
    filters: [{ name: 'hue', args: { s: 0 } }, { name: 'curves', args: { all: '0/0 0.5/0.51 1/1' } }],
  }
}
