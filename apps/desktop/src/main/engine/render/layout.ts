import type { Plan, PlanItem, SceneCatalog, SceneCatalogEntry, Track, Transcript } from '@short-cut/schema'
import { makeChunks, sampleCaptionChunks, timedCaptionChunks, transcriptWindow } from '../../../../../../packages/scenes/_kit/captions.mjs'
import { safeArea } from '../../../../../../packages/scenes/_kit/safe-area.mjs'
import type { cameraCrop } from './camera.ts'

type Range = { start: number; end: number }
export type Rect = { x: number; y: number; width: number; height: number }
export type LayoutBox = Rect & { scale: number }
export type LayoutSpan = Range & { box: LayoutBox }
export type Layouts = (LayoutSpan[] | undefined)[]
export type CameraCrop = ReturnType<typeof cameraCrop> & { shiftDown?: number }
type Size = { width: number; height: number }
export type FaceBox = NonNullable<Track['frames'][number]['face']>

const refHeight = 1920
const boxGap = { x: 24 / 1080, y: 24 / refHeight }
const rasterGap = 2 / refHeight
export const safe = { x: safeArea.left, y: safeArea.top, width: 1 - safeArea.left - safeArea.right, height: 1 - safeArea.top - safeArea.bottom }
const bottom = (box: Rect) => box.y + box.height
const right = (box: Rect) => box.x + box.width
const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end

export function intersectBoxes(a: Rect, b: Rect) {
  return a.x < right(b) - 1e-9 && right(a) > b.x + 1e-9 &&
    a.y < bottom(b) - 1e-9 && bottom(a) > b.y + 1e-9
}

export function occupiedBoxes(placed: LayoutSpan[], range: Range) {
  return placed.filter((other) => overlaps(other, range)).map(({ box }) => ({
    x: box.x - boxGap.x, y: box.y - boxGap.y,
    width: box.width + boxGap.x * 2, height: box.height + boxGap.y * 2,
  }))
}

export function fixedTextSpans(plan: Plan, catalog: SceneCatalog): LayoutSpan[] {
  const bands = new Map(catalog.scenes.map((scene) => [scene.id, scene.fixedTextBand]))
  return plan.items.flatMap(({ sceneId, params, start, end }) => {
    const band = bands.get(sceneId)
    const limit = band && params[band.bottomParam]
    if (typeof limit !== 'number' || limit <= safe.y) return []
    return [{ start, end, box: { ...safe, height: Math.min(safe.y + safe.height, limit) - safe.y, scale: 1 } }]
  })
}

export function headOnOutput(face: FaceBox, size: Size, crop?: CameraCrop, margin = 0.08): Rect {
  const { width, height } = size
  const horizontal = face.w * (0.5 + 0.20 + margin)
  const top = face.cy - face.h * (0.5 + 0.60 + margin)
  const bottom = face.cy + face.h * (0.5 + margin)
  const left = face.cx - horizontal, right = face.cx + horizontal
  if (!crop) return { x: left, y: top, width: right - left, height: bottom - top }
  const angle = Number(crop.angle)
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const points = [left, right].flatMap((x) => [top, bottom].map((y) => {
    const sx = (x - 0.5) * width
    const sy = (y - 0.5) * height
    return {
      x: (sx * cos - sy * sin + width * 0.5 - crop.x) / crop.w,
      y: (sx * sin + sy * cos + height * 0.5 - crop.y) / crop.h + (crop.shiftDown ?? 0) / height,
    }
  }))
  return enclose(points.map((point) => ({ ...point, width: 0, height: 0 })))!
}

export function enclose(boxes: Rect[]): Rect | undefined {
  if (!boxes.length) return undefined
  let x = Infinity, y = Infinity, x2 = -Infinity, y2 = -Infinity
  for (const box of boxes) {
    x = Math.min(x, box.x); y = Math.min(y, box.y)
    x2 = Math.max(x2, right(box)); y2 = Math.max(y2, bottom(box))
  }
  return { x, y, width: x2 - x, height: y2 - y }
}

export function frameHeads(track: Track | undefined, fps: number, duration: number, output: Size, crops: CameraCrop[], margin = 0.08) {
  return Array.from({ length: Math.ceil(duration * fps) }, (_, frame) => {
    const face = track?.frames[Math.min(track.frames.length - 1, Math.round(frame / fps * track.fps))]?.face
    return face ? headOnOutput(face, output, crops[frame], margin) : undefined
  })
}

function facesInRange(faces: (Rect | undefined)[], range: Range, fps: number) {
  const first = Math.max(0, Math.ceil(range.start * fps - 1e-8))
  const last = Math.ceil(range.end * fps - 1e-8)
  return faces.slice(first, last).filter((face): face is Rect => !!face)
}

export function faceUnion(faces: (Rect | undefined)[], range: Range, fps: number) {
  return enclose(facesInRange(faces, range, fps))
}

export function freeBands(start: number, end: number, obstacles: Rect[]) {
  if (end <= start) return [{ start, end: start }]
  let cursor = start
  const bands: Range[] = []
  for (const box of [...obstacles].sort((a, b) => a.y - b.y)) {
    if (bottom(box) <= cursor) continue
    if (box.y >= end) break
    if (box.y > cursor) bands.push({ start: cursor, end: box.y })
    cursor = Math.min(end, Math.max(cursor, bottom(box)))
  }
  if (cursor < end) bands.push({ start: cursor, end })
  return bands.length ? bands : [{ start, end: start }]
}

function locate(face: Rect | undefined, obstacles: Rect[], size: NonNullable<SceneCatalogEntry['layout']>, override: unknown) {
  const preferred = size.preferredHeight / refHeight
  if (face && (right(face) <= safe.x || face.x >= right(safe))) face = undefined
  const fixed = override === 'top' || override === 'bottom' ? override : undefined
  // 소수점 배치가 실제 픽셀로 반올림될 때 머리 영역으로 번지지 않게 한다.
  const topEnd = face && !fixed ? Math.max(safe.y, Math.min(bottom(safe), face.y - rasterGap)) : bottom(safe)
  const bottomStart = face && !fixed ? Math.min(bottom(safe), Math.max(safe.y, bottom(face) + rasterGap)) : safe.y
  const relevant = obstacles.filter((box) => box.x < right(safe) && right(box) > safe.x)
  const bands = {
    top: freeBands(safe.y, topEnd, relevant),
    bottom: freeBands(bottomStart, bottom(safe), relevant).reverse(),
  }
  const order: readonly ('top' | 'bottom')[] = fixed ? [fixed] : size.bandOrder ?? ['top', 'bottom']
  const candidates = order.flatMap((side) =>
    bands[side].map((band) => ({ ...band, side })))
  const fit = candidates.find((band) => band.end - band.start + 1e-9 >=
    preferred * (size.fitPreferredBand && band.side === order[0] ? size.minScale : 1))
  const band = fit ?? candidates.reduce((a, b) => b.end - b.start > a.end - a.start ? b : a)
  const available = band.end - band.start
  const scale = available + 1e-9 >= preferred ? 1 : Math.max(size.minScale, available / preferred)
  const height = preferred * scale
  const y = Math.max(safe.y, Math.min(bottom(safe) - height, band.side === 'top' ? band.start : band.end - height))
  const box = { x: safe.x, y, width: safe.width, height, scale }
  return { box, warning: Boolean(face && intersectBoxes(box, face)) }
}

// Keep the title still for the longest consecutive run that fits between the head and other text.
function movingTitleSpans(range: Range, faces: (Rect | undefined)[], fps: number, placed: LayoutSpan[],
  size: NonNullable<SceneCatalogEntry['layout']>) {
  const spans: LayoutSpan[] = []
  const last = Math.ceil(range.end * fps - 1e-8)
  let start = range.start
  while (start < range.end) {
    let low = Math.ceil(start * fps - 1e-8) + 1
    let high = last
    let best: LayoutSpan | undefined
    while (low <= high) {
      const frame = Math.floor((low + high) / 2)
      const interval = { start, end: frame === last ? range.end : frame / fps }
      const occupied = occupiedBoxes(placed, interval)
      const head = faceUnion(faces, interval, fps)
      const { box, warning } = locate(head, occupied, size, undefined)
      if (!warning && !occupied.some((other) => intersectBoxes(box, other))) {
        best = { ...interval, box }
        low = frame + 1
      } else high = frame - 1
    }
    if (!best) return
    spans.push(best)
    start = best.end
  }
  // Title artwork is measured once during scene setup. Keep that size across position changes.
  const scale = spans.reduce((smallest, { box }) => Math.min(smallest, box.scale), 1)
  const height = size.preferredHeight / refHeight * scale
  return spans.map(({ start, end, box }) => ({
    start, end, box: { ...box, y: box.y + (box.height - height) / 2, height, scale },
  }))
}

function captionRanges(item: PlanItem, transcript?: Transcript): Range[] {
  const parts = transcriptWindow(transcript, item)
  const limit = typeof item.params.wordsPerChunk === 'number' ? item.params.wordsPerChunk : 3
  const { maxChars, sampleText } = item.params
  let chunks: Range[]
  if (item.sceneId === 'caption.dual') {
    chunks = parts.segments.filter((segment: { language?: string }) => segment.language === 'en')
  } else if (item.sceneId === 'caption.pop' && typeof maxChars === 'number') {
    chunks = !parts.segments.length && typeof sampleText === 'string' ? sampleCaptionChunks(sampleText, item.end - item.start)
      : timedCaptionChunks(parts.segments, maxChars)
  } else {
    chunks = makeChunks(parts.words, limit)
  }
  return chunks.map(({ start, end }: Range) => ({ start: item.start + start, end: Math.min(item.end, item.start + end) }))
}

export function resolveLayouts(plan: Plan, catalog: SceneCatalog, transcript: Transcript | undefined,
  faces: (Rect | undefined)[], fps: number, assigned?: Layouts) {
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const entries = plan.items.flatMap((item, index) => {
    const scene = scenes.get(item.sceneId)
    const layout = layoutForItem(scene, item)
    return item.layer === 'front' && scene && layout && !assigned?.[index] ? [{ item, index, scene, layout }] : []
  })
  const captions = entries.filter(({ item }) => item.sceneId.startsWith('caption.')).map((entry) => ({
    ...entry, ranges: captionRanges(entry.item, transcript),
  }))
  // 자막이 보이는 구간 전체에서 사용할 기준 자리를 먼저 정한다.
  const captionHeads = captions.flatMap(({ ranges }) => ranges.map((range) => faceUnion(faces, range, fps)))
  const commonHead = enclose(captionHeads.filter((head): head is Rect => !!head))
  const ordered = [...captions, ...entries.filter(({ item }) => !item.sceneId.startsWith('caption.'))
    .map((entry) => ({ ...entry, ranges: [entry.item] }))]
  const layouts: Layouts = assigned ? [...assigned] : plan.items.map(() => undefined)
  const placed = [...fixedTextSpans(plan, catalog), ...layouts.flatMap((spans) => spans ?? [])]
  const warnings: string[] = []
  const frontIssues = new Set<string>()
  for (const { item, index, scene, layout, ranges } of ordered) {
    const anchor = item.sceneId.startsWith('caption.')
      ? locate(commonHead, [], { ...layout, fitPreferredBand: true }, item.params.position)
      : undefined
    const spans = ranges.flatMap(({ start, end }) => {
      const range = { start, end }
      const heads = facesInRange(faces, range, fps)
      const occupied = occupiedBoxes(placed, range)
      const placement = item.params.part === 'front' && layout.frontPreferredHeight
        ? { ...layout, preferredHeight: layout.frontPreferredHeight, fitPreferredBand: true }
        : layout
      const result = anchor && !heads.some((head) => intersectBoxes(head, anchor.box)) &&
        !occupied.some((box) => intersectBoxes(box, anchor.box))
        ? anchor : locate(enclose(heads), occupied, placement, item.params.position)
      if (result.warning && heads.some((face) => intersectBoxes(result.box, face))) {
        if (item.sceneId === 'title.hook' && item.params.position !== 'top' && item.params.position !== 'bottom') {
          const moving = movingTitleSpans(range, faces, fps, placed, placement)
          if (moving) return moving
        }
        frontIssues.add(item.id)
        const warning = `얼굴이 커서 ${scene.name} 장면이 얼굴과 겹칠 수 있어요`
        if (!warnings.includes(warning)) warnings.push(warning)
      }
      return { ...range, box: result.box }
    })
    layouts[index] = spans
    placed.push(...spans)
  }
  return { layouts, warnings, frontIssues: [...frontIssues] }
}

export function layoutForItem(scene: SceneCatalogEntry | undefined, item: PlanItem) {
  if (scene?.presets?.find(({ id }) => id === item.presetId)?.layout === false) return undefined
  const layout = scene?.layout
  return layout && Object.entries(layout.when ?? {}).every(([key, value]) => item.params[key] === value) ? layout : undefined
}
