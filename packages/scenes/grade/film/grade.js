import { filters as warm } from '../warm/grade.js'

export function filters() {
  return {
    fadeIn: 0.3, fadeOut: 0.3,
    filters: [...warm({}), { name: 'noise', args: { all_seed: 42, alls: 12, allf: 't' } },
      { name: 'vignette', args: { angle: 0.38 } }],
  }
}
