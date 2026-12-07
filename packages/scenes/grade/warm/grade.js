export function filters({ filmLeak } = {}) {
  const filters = [{ name: 'colorchannelmixer', args: { rr: 1.12, gg: 1.025, bb: 0.88 } }]
  return filmLeak ? { filters, fadeIn: 0.4, fadeOut: 0.3 } : filters
}
