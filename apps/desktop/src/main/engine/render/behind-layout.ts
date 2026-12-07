import { open, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plan, SceneCatalog, Track, Transcript } from '@short-cut/schema'
import type { JobContext } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { faceUnion, intersectBoxes, occupiedBoxes, resolveLayouts, safe } from './layout.ts'
import type { CameraCrop, LayoutBox, Layouts } from './layout.ts'
import { renderFrames } from './frame-worker.ts'
import { cameraFilter } from './camera.ts'
import { openingFilters } from './look-opening.ts'

const sampleFps = 5
const fallback = '사람 뒤 글자를 둘 자리가 없어 앞에 표시했어요'
type FaceFrames = Parameters<typeof faceUnion>[0]
type Candidate = { position: string; box: LayoutBox }

function candidatesFor(face: ReturnType<typeof faceUnion>, preferredHeight: number): Candidate[] {
  const height = preferredHeight / 1920
  const right = safe.x + safe.width, bottom = safe.y + safe.height
  const head = face ?? { x: 0.36, y: 0.39, width: 0.28, height: 0.18 }
  const top = Math.max(safe.y, Math.min(bottom, head.y))
  const left = Math.max(safe.x, Math.min(right, head.x))
  const headRight = Math.max(safe.x, Math.min(right, head.x + head.width))
  const shoulders = Math.min(bottom, Math.max(safe.y, head.y + head.height + 0.08))
  function candidate(position: string, x: number, y: number, width: number, space: number): Candidate {
    const h = Math.min(height, space)
    return { position, box: { x, y, width, height: h, scale: Math.min(h / height, width / safe.width) } }
  }
  const sideY = Math.max(safe.y, Math.min(bottom - height, head.y + head.height / 2 - height / 2))
  return [
    candidate('top', safe.x, safe.y, safe.width, top - safe.y),
    candidate('left', safe.x, sideY, left - safe.x, bottom - sideY),
    candidate('right', headRight, sideY, right - headRight, bottom - sideY),
    candidate('shoulders', safe.x, Math.max(safe.y, shoulders - height), safe.width, shoulders - safe.y),
  ].filter(({ box }) => box.width > 0 && box.height > 0)
}

export function headroomCandidates(face: ReturnType<typeof faceUnion>, preferredHeight: number,
  occupied: ReturnType<typeof occupiedBoxes>): Candidate[] {
  const limit = Math.min(safe.y + safe.height, face?.y ?? 0.39)
  const ceiling = { ...safe, height: Math.max(0, limit - safe.y) }
  const blocked = occupied.filter((box) => intersectBoxes(box, ceiling)).sort((a, b) => a.y - b.y)
  const bands: { y: number; height: number }[] = []
  let start = safe.y
  for (const box of blocked) {
    if (box.y > start) bands.push({ y: start, height: box.y - start })
    start = Math.max(start, box.y + box.height)
  }
  if (start < limit) bands.push({ y: start, height: limit - start })
  const requested = preferredHeight / 1920
  return bands.sort((a, b) => b.height - a.height).flatMap(({ y, height }) => {
    const available = Math.min(requested, height)
    return [1, 0.74, 0.52].map((fraction) => {
      const fitted = available * fraction
      return { position: 'top', box: { x: safe.x, y, width: safe.width, height: fitted, scale: fitted / requested } }
    })
  })
}

export function inkVisibility(rgba: Buffer, mask: Buffer, head?: {
  box?: { x: number; y: number; width: number; height: number }; width: number; height: number
}) {
  const box = head?.box
  let ink = 0, visible = 0
  for (let i = 0; i < mask.length; i++) {
    if (rgba[i * 4 + 3] <= 127) continue
    ink++
    const x = head ? (i % head.width) / head.width : 0
    const y = head ? Math.floor(i / head.width) / head.height : 0
    if (mask[i] <= 127 || head && (!box || x < box.x || x >= box.x + box.width || y < box.y || y >= box.y + box.height)) visible++
  }
  return ink ? visible / ink : undefined
}

export async function resolveBehind(
  plan: Plan, catalog: SceneCatalog, transcript: Transcript | undefined, track: Track | undefined,
  faces: FaceFrames, output: { width: number; height: number; fps: number }, maskFile: string | undefined, crops: CameraCrop[],
  tools: NativeTools, worker: Parameters<typeof renderFrames>[0], ctx: JobContext<Record<string, unknown>>, layouts: Layouts,
  headBoxes?: FaceFrames, stills?: Record<string, string[]>,
) {
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const entries = plan.items.flatMap((item, index) => {
    const scene = scenes.get(item.sceneId)
    return item.layer === 'behind' && scene?.layout ? [{ item, index, size: scene.layout,
      headroom: item.behindMask === 'head' && (scene.category === 'title' || scene.category === 'chart') ||
        scene.id === 'title.pastel' || scene.id === 'title.article-cut' }] : []
  })
  const decisions: { id: string; position: string; ratio: number | null; candidates: { position: string; ratio: number | null }[] }[] = []
  if (!entries.length || !maskFile) return { warnings: [], decisions }

  // 렌더와 같은 카메라 시각을 먼저 적용하고, 그 프레임들 중 초당 다섯 장을 검사한다.
  const width = Math.min(540, output.width)
  const height = Math.round(output.height * width / output.width)
  const bytes = width * height
  const scratch = join(ctx.jobDir, 'layout-mask.gray')
  const camera = cameraFilter(crops, output, true)
  const step = output.fps / sampleFps
  const push = openingFilters(plan.theme, output, true)
  const filters = `fps=${output.fps},scale=${output.width}:${output.height},${camera}format=gray,${push}gblur=sigma=1,` +
    `select=not(mod(n\\,${step})),scale=${width}:${height}`
  const warnings = []
  try {
    await tools.ffmpeg(['-y', '-v', 'error', '-i', maskFile, '-vf', filters, '-fps_mode', 'passthrough',
      '-pix_fmt', 'gray', '-f', 'rawvideo', scratch], { ...ctx, cwd: ctx.jobDir })
    const file = await open(scratch, 'r')
    try {
      const frameCount = Math.floor((await file.stat()).size / bytes)
      const mask = Buffer.alloc(bytes)
      for (const { item, index, size, headroom } of entries) {
        const face = faceUnion(faces, item, output.fps)
        const first = Math.ceil(item.start * sampleFps - 1e-8)
        const end = Math.min(frameCount, Math.ceil(item.end * sampleFps - 1e-8))
        const count = Math.max(1, end - first)
        const start = end > first ? first / sampleFps : (item.start + item.end) / 2
        const reports = []
        let best: { candidate: Candidate; ratio: number; area: number } | undefined
        const occupied = occupiedBoxes(layouts.flatMap((spans) => spans ?? []), item)
        const candidates = headroom ? headroomCandidates(face, size.preferredHeight, occupied) : candidatesFor(face, size.preferredHeight)
        for (const candidate of candidates) {
          if (occupied.some((box) => intersectBoxes(box, candidate.box))) continue
          const measure = { ...plan, output: { width, height }, measureInk: true, stills,
            items: [{ ...item, layer: 'front' as const }], layouts: [[{ start: item.start, end: item.end, box: candidate.box }]] }
          let minimum: number | undefined
          if (frameCount) await renderFrames(worker, ctx, { plan: measure, transcript, track }, { fps: sampleFps, count, start },
            async ({ frame, rgba }) => {
              const index = Math.min(frameCount - 1, Math.round((start + frame / sampleFps) * sampleFps))
              const { bytesRead } = await file.read(mask, 0, bytes, index * bytes)
              if (bytesRead !== bytes) return
              const head = item.behindMask === 'head'
                ? { box: headBoxes?.[Math.round(index * output.fps / sampleFps)], width, height } : undefined
              const ratio = inkVisibility(rgba, mask, head)
              if (ratio !== undefined) minimum = Math.min(minimum ?? 1, ratio)
            })
          reports.push({ position: candidate.position, ratio: minimum ?? null })
          const area = candidate.box.width * candidate.box.height
          if (minimum !== undefined && minimum >= 0.7 && (!best || area > best.area)) {
            best = { candidate, ratio: minimum, area }
            if (headroom) break
          }
        }
        if (best) {
          layouts[index] = [{ start: item.start, end: item.end, box: best.candidate.box }]
          decisions.push({ id: item.id, position: best.candidate.position, ratio: best.ratio, candidates: reports })
        } else if (headroom) {
          layouts[index] = []
          warnings.push('머리 위에 글자를 넣을 자리가 없어 이 장면을 건너뛰었어요')
          decisions.push({ id: item.id, position: 'hidden', ratio: null, candidates: reports })
        } else {
          const { behindMask: _behindMask, ...front } = item
          plan.items[index] = { ...front, layer: 'front' }
          const moved = resolveLayouts(plan, catalog, transcript, faces, output.fps, layouts)
          layouts[index] = moved.layouts[index]
          warnings.push(fallback, ...moved.warnings)
          decisions.push({ id: item.id, position: 'front', ratio: null, candidates: reports })
        }
      }
    } finally { await file.close() }
  } finally { await rm(scratch, { force: true }) }
  return { warnings, decisions }
}
