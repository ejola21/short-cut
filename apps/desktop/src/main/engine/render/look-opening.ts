import type { Plan, PlanTheme } from '@short-cut/schema'
import type { Keyframe } from './camera.ts'
import originalCues from '../../../../../../packages/scenes/_sfx/cues.json' with { type: 'json' }

const openings = {
  'fast-open': { duration: 0.3, effect: 'zoom-blur-in' },
  'calm-open': { duration: 0.55, effect: 'focus-pull-in' },
  typewriter: { duration: 0.32, effect: 'blur-push-in' },
} as const

export function lookOpening(theme: PlanTheme | undefined) {
  const key = theme?.preset
  return key === 'fast-open' || key === 'calm-open' || key === 'typewriter' ? openings[key] : undefined
}
type Opening = NonNullable<ReturnType<typeof lookOpening>>
const remaining = ({ duration }: Opening, t: number) => Math.max(0, 1 - t / duration) ** 3

// The opening replaces ReelyCut's competing fast camera moves at the start.
export function withLookOpening(plan: Plan): Plan {
  if (!lookOpening(plan.theme)) return plan
  return { ...plan, items: plan.items.filter(({ sceneId, start }) =>
    !(sceneId === 'camera.punch-in' && start < 0.3) && !(sceneId === 'camera.shake' && start < 0.5)) }
}

export function openingCamera(opening: Opening, t: number, face: { cx: number; cy: number } | null): Keyframe | undefined {
  const { effect, duration } = opening
  if (effect === 'blur-push-in' || t >= duration + (effect === 'zoom-blur-in' ? 0.2 : 0)) return
  const k = remaining(opening, t)
  const q = Math.max(0, (t - duration) / 0.2)
  const scale = effect === 'zoom-blur-in' ? 1 + k + 0.025 * Math.sin(Math.PI * q) * (1 - q) : 1 + 0.06 * k
  return { t, scale, cx: face?.cx ?? .5, cy: (face?.cy ?? .5) + (.5 - .42) / scale, rotate: 0 }
}

export function openingShift(opening: Opening | undefined, height: number, t: number) {
  return opening?.effect === 'blur-push-in' ? 2 * Math.floor(Math.floor(height * .21) * remaining(opening, t)) : 0
}

export function openingBlurCommands(opening: Opening, width: number, height: number, t: number) {
  if (t >= opening.duration) return []
  const k = remaining(opening, t)
  if (opening.effect === 'blur-push-in') {
    // Match the second moment of the original vertical box blur.
    const radius = Math.floor(openingShift(opening, height, t) * .16)
    return [`gblur@look sigmaV ${(radius / Math.sqrt(3)).toFixed(4)}`]
  }
  const sigma = (opening.effect === 'zoom-blur-in' ? 0.018 : 0.02) * width * k
  const blur = `gblur@look sigma ${sigma.toFixed(4)}`
  if (opening.effect !== 'focus-pull-in') return [blur]
  const gain = (1 - .22 * k).toFixed(6)
  return [blur, `lutyuv@look-light y 16+(val-16)*${gain}`,
    `lutyuv@look-light u 128+(val-128)*${gain}`, `lutyuv@look-light v 128+(val-128)*${gain}`]
}

export function openingFilters(theme: PlanTheme | undefined, { width, height }: { width: number; height: number }, mask = false) {
  const opening = lookOpening(theme)
  if (!opening) return ''
  const decay = `pow(max(0\\,1-t/${opening.duration})\\,3)`
  const enable = `enable='lt(t,${opening.duration})'`
  const filters = []
  if (opening.effect === 'blur-push-in') {
    const shift = openingShift(opening, height, 0)
    if (!shift) return mask ? '' : `gblur@look=sigma=0:sigmaV=0:${enable},`
    // Keep the padded canvas chroma-aligned without dropping an odd preview row or column.
    filters.push(`pad=${width + width % 2}:${height + height % 2 + shift}:0:${shift}:black`)
    if (!mask) filters.push(`fillborders=top=${shift}:mode=reflect:${enable}`)
    filters.push(`crop=${width}:${height}:0:'${shift}-2*floor(${shift / 2}*${decay})':exact=1`)
    if (!mask) filters.push(`gblur@look=sigma=0:sigmaV=1:${enable}`)
  } else if (!mask) {
    filters.push(`gblur@look=sigma=1:steps=3:${enable}`)
    if (opening.effect === 'focus-pull-in') {
      filters.push(`lutyuv@look-light=${enable}`)
    }
  }
  return filters.length ? filters.join(',') + ',' : ''
}

export function openingSound(theme: PlanTheme | undefined) {
  const opening = lookOpening(theme)
  if (!opening) return []
  return originalCues.effects[opening.effect].map((cue) => ({
    time: Number(cue[0]), sound: String(cue[1]), gain: Number(cue[2]) * originalCues.gain,
  }))
}
