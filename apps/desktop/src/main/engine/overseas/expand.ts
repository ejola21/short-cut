import type { OverseasPlan, PlanItem } from '@short-cut/schema'
import { styles, colors } from '../../../../../../packages/scenes/_kit/overseas.mjs'
import { invalidInput } from '../errors.ts'

export type OverseasEvent = { t0: number; t1: number; text: string; kind: 'dlg' | 'narr' | 'big'; color?: string; animate?: boolean }
export type KeepSegment = { start: number; end: number; speed: number; at: number }
export function overseasKeeps(plan: OverseasPlan, sourceDuration: number): KeepSegment[] {
  let at = 0, previous = 0
  return plan.keep.map(([start, end, speed = 1]) => {
    if (![start, end, speed].every(Number.isFinite) || start < previous || end <= start || end > sourceDuration + 1e-6 || speed <= 0) {
      throw invalidInput('남길 구간과 배속을 확인해 주세요.')
    }
    const segment = { start, end, speed, at }
    at += (end - start) / speed
    previous = end
    return segment
  })
}
export function overseasSpans(keeps: KeepSegment[], start: number, end: number) {
  return keeps.flatMap((k) => {
    const a = Math.max(start, k.start), b = Math.min(end, k.end)
    return b > a ? [{ t0: k.at + (a - k.start) / k.speed, t1: k.at + (b - k.start) / k.speed, sourceStart: a, sourceEnd: b, speed: k.speed }] : []
  })
}
export const overseasDuration = (keeps: KeepSegment[]) => keeps.reduce((sum, k) => sum + (k.end - k.start) / k.speed, 0)

export function narrationParts(text: string, chunk: number | null) {
  if (text.includes('/')) return text.split('/').map((p) => p.trim()).filter(Boolean)
  if (!chunk) return [text]
  const parts: string[] = []
  for (const word of text.split(/\s+/u)) {
    const last = parts.at(-1)
    if (!last || (last + word).replaceAll(' ', '').length > chunk) parts.push(word)
    else parts[parts.length - 1] += ' ' + word
  }
  return parts
}

/** Source seconds enter here; all returned events/items use the kept output clock. */
export function expandOverseas(plan: OverseasPlan, sourceDuration: number, durations: Record<string, number> = {}) {
  const style = styles[plan.template]
  if (!style) throw invalidInput('꾸밈을 골라 주세요.')
  const keeps = overseasKeeps(plan, sourceDuration), duration = overseasDuration(keeps)
  if (!keeps.length || duration <= 0) throw invalidInput('남길 구간을 골라 주세요.')
  if (plan.lines.some((l) => !l.ko.trim() || l.t0 < 0 || l.t1 <= l.t0 || l.t1 > sourceDuration)) throw invalidInput('번역이 안 된 줄이나 잘못된 대사 시각을 확인해 주세요.')
  const who = [...new Set(plan.lines.map((l) => l.who))]
  const palette = plan.template === 'banung' ? ['whdlg', 'whred', 'whgreen'] : plan.template === 'haeseol' ? ['white'] : ['tyellow', 'tblue', 'torange']
  const color = (speaker: string) => colors[plan.speakers?.[speaker] ?? palette[who.indexOf(speaker) % palette.length]] ?? colors[palette[0]]
  const events: OverseasEvent[] = [], bigs: OverseasEvent[] = []
  for (const line of plan.lines) {
    for (const s of overseasSpans(keeps, line.t0, line.t1)) events.push({ t0: Math.max(0, s.t0 - .1), t1: s.t1, text: line.ko, kind: 'dlg', color: color(line.who) })
    if (line.emphasis) for (const s of overseasSpans(keeps, line.t0, line.t0 + line.emphasis.d)) {
      bigs.push({ t0: Math.max(0, s.t0 - .1), t1: s.t1, text: line.emphasis.text, kind: 'big', color: color(line.who) })
    }
  }
  for (const n of plan.narration) {
    const d = n.audio && durations[n.audio]
    if (!d || !Number.isFinite(d) || d <= 0) throw invalidInput('먼저 해설 음성을 만들어 주세요.')
    const parts = narrationParts(n.text, style.narr.chunk), lengths = parts.map((p) => Math.max(1, p.replaceAll(' ', '').length))
    const total = lengths.reduce((a, b) => a + b, 0)
    let t = n.t
    for (const [i, text] of parts.entries()) {
      const end = t + d * lengths[i] / total
      for (const s of overseasSpans(keeps, t, end)) events.push({ t0: Math.max(0, s.t0 - style.narr.lead), t1: s.t1, text, kind: 'narr' })
      t = end
    }
  }
  events.sort((a, b) => a.t0 - b.t0)
  for (const [i, e] of events.entries()) {
    const next = events[i + 1]?.t0 ?? e.t1 + .3
    e.t1 = Math.min(duration, next - e.t1 <= style.hold ? next : e.t1 + .3)
  }
  const visible = events.flatMap((e) => {
    let spans = [{ ...e }]
    for (const b of bigs) spans = spans.flatMap((s) => [
      { ...s, t1: Math.min(s.t1, b.t0) }, { ...s, t0: Math.max(s.t0, b.t1), animate: s.t0 >= b.t1 ? s.animate : false },
    ].filter((s) => s.t1 - s.t0 > .05))
    return spans
  })
  const sceneId = `overseas.${plan.template.replaceAll('_', '-')}`
  const items: PlanItem[] = [{ id: 'overseas-decoration', sceneId, start: 0, end: duration, layer: 'front', params: {
    titleBand: plan.titleBand, titleSec: plan.titleSec ?? style.title_sec ?? duration,
    layout: plan.layout, boxAll: plan.boxAll ?? false, events: [...visible, ...bigs],
    credit: `출처: ${plan.rights.author} · ${plan.rights.title} · ${plan.rights.license}`,
  } }]
  for (const z of plan.zoom ?? []) if (z.t1 <= z.t0 || z.t1 > sourceDuration || (z.k !== undefined && (z.k < 1.4 || z.k > 1.5))) throw invalidInput('확대 시각과 배율을 확인해 주세요.')
  return { items, keeps, duration, events: [...visible, ...bigs],
    zoom: (plan.zoom ?? []).flatMap((z) => overseasSpans(keeps, z.t0, z.t1).map((s) => ({ ...s, k: z.k ?? 1.45, x: z.x ?? .5, y: z.y ?? .35 }))),
    mix: { bgm: plan.bgm, bgmLufs: plan.bgmLufs ?? style.bgm_lufs, origLufs: plan.origLufs ?? style.orig_lufs,
      narrLufs: style.narr_lufs, duck: plan.duck ?? style.duck, orig: plan.orig ?? 'on' } }
}
