import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plan, SceneCatalog, Track } from '@short-cut/schema'
import { smoothedFace } from '../../../shared/scene-face.mjs'
import { buildGradeFilters, splitGrade } from './grade.ts'
import { enclose, headOnOutput } from './layout.ts'
import type { CameraCrop, Rect } from './layout.ts'

export const panelScene = 'full.compare-panels'
const gradeScenes = ['grade.vivid', 'grade.warm', 'grade.mono']

export async function prepareVideoPanels(plan: Plan, catalog: SceneCatalog, directory: string, signal: AbortSignal) {
  const spans = plan.items.filter(({ sceneId }) => sceneId === panelScene)
  if (!spans.length) return undefined
  // ReelyCut uses the same source band in each row. Use the K6 looks to distinguish the three rows.
  const grades = await Promise.all(gradeScenes.map((sceneId) => buildGradeFilters({
    ...plan, items: spans.map((item) => ({ ...item, sceneId, params: {} })),
  }, catalog, directory, signal)))
  return { spans, grades }
}
export type VideoPanels = NonNullable<Awaited<ReturnType<typeof prepareVideoPanels>>>

export async function writePanelCommands(plan: Plan, track: Track | undefined, crops: CameraCrop[],
  output: { width: number; height: number; fps: number }, jobDir: string, signal: AbortSignal,
  heads: (Rect | undefined)[] = []) {
  const { height, fps } = output
  const band = Math.floor(height / 3)
  const commands = []
  const guards: Record<string, (Rect | null)[]> = Object.create(null)
  for (const item of plan.items) {
    if (item.sceneId !== panelScene) continue
    const panelHeads: Rect[][] = [[], [], []]
    for (let frame = Math.ceil(item.start * fps - 1e-8); frame < Math.ceil(item.end * fps - 1e-8); frame++) {
      if ((frame & 255) === 0) {
        signal.throwIfAborted()
        await new Promise<void>((resolve) => setImmediate(resolve))
      }
      const face = smoothedFace(track, frame / fps)
      const center = face ? headOnOutput({ ...face, w: 0, h: 0 }, output, crops[frame]).y : 0.42
      const y = Math.max(0, Math.min(height - band, Math.floor(center * height - band / 2)))
      const time = Math.max(0, (frame - .25) / fps).toFixed(6)
      commands.push(`${time} crop@panels y ${y};`)
      const head = heads[frame]
      if (!head) continue
      const top = Math.max(0, head.y * height - y)
      const bottom = Math.min(band, (head.y + head.height) * height - y)
      if (top >= bottom) continue
      for (const [row, boxes] of panelHeads.entries()) {
        const scale = row === 2 ? (height - 2 * band) / band : 1
        boxes.push({ ...head, y: (row * band + top * scale) / height, height: (bottom - top) * scale / height })
      }
    }
    guards[item.id] = panelHeads.map((boxes) => enclose(boxes) ?? null)
  }
  if (commands.length) await writeFile(join(jobDir, 'panels.cmd'), commands.join('\n'))
  return guards
}

export function panelEnable(panels: VideoPanels, offset = 0) {
  const time = offset ? `(t+${offset.toFixed(9)})` : 't'
  return panels.spans.map(({ start, end }) =>
    `gte(${time},${(start - 1e-8).toFixed(9)})*lt(${time},${(end - 1e-8).toFixed(9)})`).join('+')
}

export function stackVideoPanels(panels: VideoPanels, { width, height }: { width: number; height: number }) {
  const band = Math.floor(height / 3)
  const rows = panels.grades.map((filters, index) => {
    const rowHeight = index === 2 ? height - 2 * band : band
    const { branches, source } = splitGrade(filters, `[scPanel${index}]scale=${width}:${rowHeight}`, { width, height: rowHeight })
    return [...branches, `${source}[scPanelRow${index}]`]
  })
  return [
    '[scFramed]split[scSingle][scPanelSource]',
    `[scPanelSource]format=yuv444p,sendcmd=f=panels.cmd,crop@panels=iw:${band}:0:0:exact=1,split=3[scPanel0][scPanel1][scPanel2]`,
    ...rows.flat(),
    '[scPanelRow0][scPanelRow1][scPanelRow2]vstack=inputs=3[scStack]',
    `[scSingle][scStack]overlay=shortest=1:format=auto:enable='${panelEnable(panels)}'[scPanelVideo]`,
  ]
}
