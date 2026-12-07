import type { Plan, SceneCatalog, Track, Transcript } from '@short-cut/schema'
import { behindEntries, behindPlacementCandidates, minBehindVisibility } from '../render/behind-layout.ts'
import { faceUnion, fixedTextSpans, frameHeads, occupiedBoxes, resolveLayouts } from '../render/layout.ts'
import type { CameraCrop } from '../render/layout.ts'
import type { ComposeInput } from './rules.ts'

export type ComposeLayoutInput = { transcript?: Transcript; track?: Track; hasMask?: boolean; crops?: CameraCrop[]; cuts?: number[] }

export function usableTrack(track?: Track) {
  return track && Array.isArray(track.frames) && track.fps > 0 ? track : undefined
}

function estimateWords({ text, start, end }: ComposeInput['lines'][number]) {
  const tokens = text.split(/\s+/u)
  const length = (end - start) / tokens.length
  return tokens.map((text, i) => ({ text, p: 1, start: start + length * i, end: start + length * (i + 1) }))
}

export function syntheticComposeLayout(input: ComposeInput): ComposeLayoutInput {
  const fps = 30
  const face = { cx: .5, cy: .30 + .27 * 9 / 32, w: .27, h: .27 * 9 / 16, score: 1 }
  const track: Track | undefined = input.hasTrack ? { schemaVersion: 1, analysisWidth: 540, fps,
    frames: Array.from({ length: Math.ceil(input.duration * fps) }, (_, i) => ({ t: i / fps, face })) } : undefined
  const transcript: Transcript = {
    schemaVersion: 1, durationSec: input.duration, model: 'medium', language: 'ko',
    segments: input.lines.map((line, index) => ({ ...line, id: String(index), words: estimateWords(line) })),
  }
  return { transcript, track, hasMask: input.hasTrack }
}

export function createLayoutAudit(plan: Plan, catalog: SceneCatalog, { transcript, track, hasMask, crops = [] }: ComposeLayoutInput) {
  const fps = plan.output.fps ?? 30
  const { durationSec } = plan.source
  const validTrack = usableTrack(track)
  const captions = transcript && { ...transcript, segments: transcript.segments.map((segment) =>
    Array.isArray(segment.words) ? segment : { ...segment, words: estimateWords(segment) }) }
  const faces = frameHeads(validTrack, fps, durationSec, plan.output, crops)
  const headBoxes = frameHeads(validTrack, fps, durationSec, plan.output, crops, 0)
  const foreheads = headBoxes.map((box) => box && { ...box, y: box.y + box.height * (.6 / 1.6), height: 0 })
  return (candidate: Plan) => {
    const { layouts, warnings, frontIssues } = resolveLayouts(candidate, catalog, captions, faces, fps)
    const occupied = [...fixedTextSpans(candidate, catalog), ...layouts.flatMap((spans) => spans ?? [])]
    const behindIssues: string[] = []
    if (validTrack && hasMask !== false) {
      for (const { item, size, topOnly } of behindEntries(candidate, catalog)) {
        const head = faceUnion(faces, item, fps)
        if (!head) continue
        const places = behindPlacementCandidates(head, faceUnion(foreheads, item, fps), size, topOnly, occupiedBoxes(occupied, item))
        if (!places.some(({ box }) => {
          // The compose preview has head boxes but no rendered text alpha. Estimate coverage with rectangles.
          const width = Math.max(0, Math.min(box.x + box.width, head.x + head.width) - Math.max(box.x, head.x))
          const height = Math.max(0, Math.min(box.y + box.height, head.y + head.height) - Math.max(box.y, head.y))
          return 1 - width * height / (box.width * box.height) >= minBehindVisibility
        })) behindIssues.push(item.id)
      }
    }
    return { front: warnings.length, behind: behindIssues.length, frontIssues, behindIssues }
  }
}
