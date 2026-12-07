import { curveKeys } from '../../_kit/grade-anim.mjs'

export function filters({ speed = 0.6, amount = 0.03, mode }, { duration = 1.2, width = 1080 } = {}) {
  const deleting = mode === 'delete'
  const length = deleting ? duration : Math.min(speed, duration)
  const shift = Math.min(255, Math.trunc(width * (deleting ? 0.025 : amount)))
  const from = deleting ? 0 : shift
  return {
    filters: [{ name: 'rgbashift', args: { rh: from, bh: -from, edge: deleting ? 'wrap' : 'smear' } }],
    keys: curveKeys(length, 0, (p) => {
      const travel = shift * (deleting ? p ** 1.6 : (1 - p * length / speed) ** 3)
      return { rh: travel, bh: -travel }
    }),
  }
}
