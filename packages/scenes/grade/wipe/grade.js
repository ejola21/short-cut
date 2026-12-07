import { curveKeys, wipeBoundary, wipeSlope } from '../../_kit/grade-anim.mjs'
import { filters as moody } from '../moody/grade.js'
import { filters as warm } from '../warm/grade.js'

const looks = {
  pop: [
    { name: 'hue', args: { s: 1.35 } },
    { name: 'curves', args: { all: '0/0 0.25/0.20 0.75/0.82 1/1' } },
  ],
  bw: [{ name: 'hue', args: { s: 0 } }],
}

export function filters(params, { duration = 3 } = {}) {
  const before = params.part === 'before'
  const slope = wipeSlope * 16 / 9
  const progress = (p) => (1 - wipeBoundary(p) + slope / 2) / (1 + slope)
  const after = params.grade === 'moody' ? moody().filters : params.grade === 'warm' ? warm({}) : looks[params.grade] ?? looks.pop
  return {
    filters: before ? [
      { name: 'hue', args: { s: 0.55 } },
      { name: 'curves', args: { all: '0/0.05 1/0.93' } },
    ] : after,
    region: { type: 'wipe', angle: 180 - Math.atan(slope) * 180 / Math.PI,
      from: progress(0), to: progress(1), outside: before },
    keys: curveKeys(duration, 'region', (p) => ({ progress: progress(p) })),
  }
}
