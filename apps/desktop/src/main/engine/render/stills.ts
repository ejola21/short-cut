import { copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Plan, PlanItem, SceneCatalog, StillRequest, Track } from '@short-cut/schema'
import type { JobContext } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { smoothedFace } from '../../../shared/scene-face.mjs'
import { createEyePicker } from './eye-stills.ts'
import type { OpenEyeWindow } from './eye-stills.ts'

export function stillTimes(request: StillRequest, item: PlanItem, duration: number, fps: number) {
  const { at, count = 1, spread = 0 } = request
  const end = Math.max(0, duration - 1 / fps)
  const start = at === 'end' ? item.end : item.start + (typeof at === 'number' ? at : 0)
  return Array.from({ length: count }, (_, index) => {
    const fraction = count === 1 ? 0 : index / (count - 1)
    const time = at === undefined ? end * fraction : start + spread * fraction
    return Math.min(end, Math.floor((time + 1e-7) * fps) / fps)
  })
}

const imageFile = /\.(?:png|jpe?g|webp)$/iu

export async function prepareStills(
  plan: Plan, catalog: SceneCatalog, directory: string, source: string, duration: number, track: Track | undefined,
  tools: NativeTools, ctx: JobContext<unknown>, openEyeWindow?: OpenEyeWindow,
) {
  const scenes = new Map(catalog.scenes.filter(({ needs, presets }) =>
    needs.includes('stills') || presets?.some((preset) => preset.needs?.includes('stills')))
    .map(({ id, stillFallback }) => [id, stillFallback ?? 'photos']))
  if (!plan.items.some(({ sceneId, stills }) => stills?.length && scenes.has(sceneId))) return undefined
  const folders = new Set(plan.items.flatMap((item) => {
    const folder = scenes.get(item.sceneId)
    return folder && item.stills?.length ? [folder] : []
  }))
  const media = new Map(await Promise.all([...folders].map(async (folder) => {
    const files = (await readdir(join(directory, '_media', folder))).filter((name) => /^\d+\.jpg$/u.test(name)).sort()
    return [folder, files] as const
  })))
  const work = join(ctx.jobDir, 'stills')
  await mkdir(work, { recursive: true })
  const result: Record<string, string[]> = Object.create(null)
  const cache = new Map<string, string>()
  const native = { ...ctx, cwd: ctx.jobDir }
  const eyes = openEyeWindow && track && createEyePicker(openEyeWindow, tools, source, track, plan.output.fps, duration, native)

  try {
    for (const item of plan.items) {
      const fallbackFolder = scenes.get(item.sceneId)
      if (!fallbackFolder || !item.stills?.length) continue
      const photos = media.get(fallbackFolder)!
      const urls: string[] = []
      const folder = item.params.images === '_media/broll' ? join(directory, '_media', 'broll')
        : typeof item.params.images === 'string' && item.params.images ? resolve(item.params.images) : undefined
      const selected = folder ? (await readdir(folder, { withFileTypes: true }).catch(() => []))
        .filter((entry) => entry.isFile() && imageFile.test(entry.name)).map(({ name }) => name).sort() : []
      for (const request of item.stills) {
        const times = stillTimes(request, item, duration, plan.output.fps)
        for (const requested of times) {
          ctx.signal.throwIfAborted()
          const photo = photos[urls.length % photos.length]
          const fallback = `/scenes/_media/${fallbackFolder}/${photo}`
          const input = folder && selected.length && !request.crop ? join(folder, selected[urls.length % selected.length]) : undefined
          const isMontage = request.at === undefined && times.length > 1
          if (!input && ((fallbackFolder === 'broll' && item.params.images !== '') || plan.source.kind === 'graphic' || (duration < 3 && isMontage))) {
            urls.push(fallback)
            continue
          }

          const time = request.crop === 'face' && eyes ? await eyes.pick(requested) : requested
          const face = !input && request.crop === 'face' ? smoothedFace(track, time) : null
          if (!input && request.crop && !face) {
            urls.push(fallback)
            continue
          }
          const key = input ?? `${time}:${request.crop ?? ''}`
          const existing = cache.get(key)
          if (existing) {
            urls.push(existing)
            continue
          }
          const id = String(cache.size + 1).padStart(4, '0')
          const file = join(work, `still-${id}.png`)
          const staged = join(work, 'photo-input' + (input?.match(imageFile)?.[0]?.toLowerCase() ?? '.png'))
          const filter = [face && [
            'crop=w=iw*' + Math.min(1, face.w), 'h=ih*' + Math.min(1, face.h),
            'x=iw*' + Math.max(0, face.cx - face.w / 2), 'y=ih*' + Math.max(0, face.cy - face.h / 2),
          ].join(':'), isMontage || face || input ? "scale=w='min(iw,540)':h=-1" : undefined].filter(Boolean).join(',')
          try {
            // Work files keep user-selected folder names outside FFmpeg's argument list.
            if (input) await copyFile(input, staged)
            const args = input ? ['-i', staged] : ['-ss', time.toFixed(9), '-i', source]
            await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', ...args, ...(filter ? ['-vf', filter] : []),
              '-frames:v', '1', '-threads', '1', '-update', '1', file],
            native)
            if (!(await stat(file)).size) throw new Error('정지 화면을 준비하지 못했어요.')
            const url = `/stills/still-${id}.png`
            cache.set(key, url)
            urls.push(url)
          } catch {
            ctx.signal.throwIfAborted()
            cache.set(key, fallback)
            urls.push(fallback)
          } finally {
            if (input) await rm(staged, { force: true })
          }
        }
      }
      result[item.id] = urls
    }
    return result
  } finally {
    eyes?.close()
  }
}
