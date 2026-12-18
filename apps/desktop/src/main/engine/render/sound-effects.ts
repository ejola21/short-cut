import { reelycutCues } from '../../../../../../packages/scenes/_sfx/reelycut-cues.mjs'
import type { Plan, SceneCatalog, SceneSoundCue, Transcript } from '@short-cut/schema'
import whatifSounds from '../../../../../../packages/sounds/sources.json' with { type: 'json' }
import { openingSound } from './look-opening.ts'

export type TimedSoundCue = { time: number; sound: string; gain: number; duration?: number; loopSamples?: number }
const dedupeSeconds = 0.08
const sampleRate = 48_000

export function collectSoundCues(plan: Plan, catalog: SceneCatalog, duration: number, transcript?: Transcript): TimedSoundCue[] {
  if (plan.sfx === false) return []
  if (plan.source?.kind === 'whatif' && plan.whatif) return whatifSoundCues(plan, duration)
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const sounds = new Set(catalog.sounds?.map(({ id }) => id))
  const items = plan.items.flatMap((item) => {
    if (item.params.sfx === false) return []
    if (typeof item.params.sfx === 'string' && sounds.has(item.params.sfx) && item.start < duration) {
      return [{ time: item.start, sound: item.params.sfx, gain: 0.44 }]
    }
    const scene = scenes.get(item.sceneId)
    const options = scene?.options?.properties as Record<string, { default?: unknown }> | undefined
    const base = scene?.sfx
    const preset = scene?.presets?.find(({ id }) => id === item.presetId)?.sfx
    if (Array.isArray(preset) && preset.length === 0) return []
    const fixed = (sfx: typeof base) => Array.isArray(sfx) ? sfx : sfx?.fixed ?? []
    const reference = [preset, base].find((sfx) => sfx && !Array.isArray(sfx))
    const defaultParams = Object.fromEntries(Object.entries(options ?? {}).map(([key, { default: value }]) => [key, value]))
    const params: Record<string, unknown> = { ...defaultParams, ...item.params, start: item.start }
    if (reference && !Array.isArray(reference) && reference.reelycut === 'captions') {
      params.words = transcript?.segments.flatMap(({ words }) => words)
        .filter(({ start }) => start >= item.start && start < item.end) ?? []
      params.emph = Array.isArray(params.emphasis) ? params.emphasis.join('|') : ''
    }
    if (reference && !Array.isArray(reference) && reference.reelycut === 'numbered-list' && Array.isArray(params.items)) {
      params.text = params.items.join('|')
    }
    const imported = reference && !Array.isArray(reference)
      ? reelycutCues(reference.reelycut, params, item.end - item.start).filter(({ at }) => at >= 0) : []
    const baseCues = preset && !Array.isArray(preset) && Array.isArray(base) ? [] : fixed(base)
    const cues: (SceneSoundCue & { imported?: true })[] = [
      ...imported.map((cue) => ({ ...cue, imported: true as const })), ...baseCues, ...fixed(preset),
    ]
    if (!base && !preset && plan.source.kind === 'graphic') cues.push({ at: 'start', sound: 'whoosh-soft', gain: 0.6 })
    return cues.filter(({ when }) => !when || (item.params[when.param] ?? options?.[when.param]?.default) === when.equals)
      .map(({ at, sound, gain = 1, imported }) =>
      ({ time: at === 'end' ? item.end : item.start + (at === 'start' ? 0 : at), sound, gain, imported }))
      .filter(({ time, gain }) => time <= item.end && time < duration && gain > 0)
  })
  const candidates: (TimedSoundCue & { imported?: true })[] =
    [...openingSound(plan.theme).filter(({ time }) => time < duration), ...items].sort((a, b) => a.time - b.time)
  const last = new Map<string, number>()
  return candidates.filter(({ time, sound, imported }) => {
    if (imported) return true
    if ((last.get(sound) ?? -Infinity) + dedupeSeconds + 1e-9 >= time) return false
    last.set(sound, time)
    return true
  }).map(({ time, sound, gain }) => ({ time, sound, gain }))
}

export function buildEffectBus(cues: TimedSoundCue[], firstInput: number, duration: number, fullLevel = false) {
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('소리 길이가 올바르지 않아요.')
  const bySound = new Map<string, TimedSoundCue[]>()
  for (const cue of cues) {
    if (!bySound.has(cue.sound)) bySound.set(cue.sound, [])
    bySound.get(cue.sound)!.push(cue)
  }
  const filters: string[] = []
  const events: string[] = []
  for (const [input, bucket] of [...bySound.values()].entries()) {
    const base = `[${input + firstInput}:a:0]`
    const branches = bucket.map((_, index) => `[scS${input}_${index}]`)
    if (bucket.length > 1) filters.push(`${base}asplit=${bucket.length}${branches.join('')}`)
    for (const [index, cue] of bucket.entries()) {
      const label = `[scCue${input}_${index}]`
      const source = bucket.length === 1 ? base : branches[index]
      filters.push(`${source}${cue.loopSamples ? `aloop=loop=-1:size=${cue.loopSamples},` : ''}${cue.duration ? `atrim=duration=${cue.duration},` : ''}adelay=${Math.round(cue.time * sampleRate)}S:all=1,volume=${cue.gain}${label}`)
      events.push(label)
    }
  }
  const summed = events.length > 1 ? `${events.join('')}amix=inputs=${events.length}:normalize=0,` : events[0]
  // 효과음 버스만 채널 피크 0.04로 제한한다. 보정 이득을 끄고 지연을 보상한다.
  const bounded = `${summed}apad=whole_dur=${duration}`
  // The preview bus only needs sample-peak protection; true peaks are checked
  // after AAC in the final loudness pass.
  const limiter = fullLevel ? 'alimiter=limit=0.794328:level=0:attack=5:release=50:latency=1'
    : 'alimiter=limit=0.0625:level=0:level_out=0.64:attack=0.5:release=15:latency=1'
  filters.push(`${bounded},${limiter},atrim=duration=${duration}[scFX]`)
  return { filters, inputs: [...bySound.keys()] }
}

const ambience: Record<string, string> = {
  'three.gwanghwamun': 'city_wind', 'three.sejongdaero': 'city_wind',
  'three.underground-store': 'store_hum', 'three.office': 'room_tone',
  'three.cheonggyecheon': 'river_night', 'three.subway': 'subway_hum',
}
export function whatifSoundId(name: string) {
  const key = name.replace(/\.(?:mp3|wav)$/u, '').replace(/^whatif-/, '').replaceAll('_', '-')
  if (key === 'tick') return 'tick'
  const id = `whatif-${key}`
  return Object.hasOwn(whatifSounds, id) ? id : undefined
}
export function whatifSoundCues(plan: Plan, duration: number): TimedSoundCue[] {
  const cues: TimedSoundCue[] = []
  for (const item of plan.items) {
    const sound = whatifSoundId(ambience[item.sceneId] ?? 'city_wind')!
    const entry = whatifSounds[sound as keyof typeof whatifSounds]
    cues.push({ time: item.start, sound, gain: 0.22, duration: item.end - item.start,
      loopSamples: Math.round(entry.durationSec * sampleRate) })
  }
  const story = plan.whatif!
  for (const [index, beat] of story.beats.entries()) {
    const name = beat.sfx ?? (beat.t === story.reversal.at ? 'boom' : index > 0 && beat.centerTitle ? 'whoosh' : undefined)
    const sound = name && whatifSoundId(name)
    if (sound && beat.t < duration) cues.push({ time: beat.t, sound, gain: .6 })
  }
  return cues
}

// Bound both branches even when the original is shorter or longer than the plan.
export function effectAudioMix(duration: number, hasOriginal: boolean) {
  return hasOriginal
    ? `[0:a:0]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${duration},atrim=duration=${duration}[scOriginal];[scOriginal][scFX]amix=inputs=2:normalize=0:duration=first,atrim=duration=${duration}[audio]`
    : `[scFX]atrim=duration=${duration}[audio]`
}
