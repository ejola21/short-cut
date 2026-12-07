import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { CutList, Plan, SceneCatalog, Track } from '@short-cut/schema'
import { smoothedFace } from '../../../shared/scene-face.mjs'
import { ApiError } from '../errors.ts'
import { lookOpening, openingBlurCommands, openingCamera, openingShift } from './look-opening.ts'
import type { CameraCrop } from './layout.ts'

export type CameraFill = 'blur' | 'none' | `color:#${string}`
export type Keyframe = { t: number; scale: number; cx: number; cy: number; rotate: number; fill?: CameraFill; blurX?: number }
export type CameraPadding = { left: number; right: number; top: number; bottom: number }
const minCameraScale = 0.25
const identity: Keyframe = { t: 0, scale: 1, cx: 0.5, cy: 0.5, rotate: 0 }
const keys = ['scale', 'cx', 'cy', 'rotate'] as const
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export function interpolateCamera(keyframes: Keyframe[], time: number): Keyframe {
  if (!keyframes.length) return { ...identity, t: time }
  if (time <= keyframes[0].t) return { ...keyframes[0], t: time }
  const last = keyframes.length - 1
  if (time >= keyframes[last].t) return { ...keyframes[last], t: time }
  let lo = 0
  let hi = last
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2)
    if (keyframes[mid].t <= time) lo = mid
    else hi = mid
  }
  const first = keyframes[lo], next = keyframes[hi]
  const fraction = (time - first.t) / (next.t - first.t)
  const result = { ...first, t: time }
  for (const key of keys) result[key] = first[key] + (next[key] - first[key]) * fraction
  if (first.blurX !== undefined || next.blurX !== undefined) {
    result.blurX = (first.blurX ?? 0) + ((next.blurX ?? 0) - (first.blurX ?? 0)) * fraction
  }
  return result
}

export function cameraCrop(camera: Keyframe, { width, height }: Plan['output'] | { width: number; height: number }) {
  const extended = camera.scale < 1 || camera.fill !== undefined ||
    camera.cx < 0 || camera.cx > 1 || camera.cy < 0 || camera.cy > 1
  const scale = Math.max(extended ? minCameraScale : 1, camera.scale)
  const w = Math.max(1, Math.round(width / scale))
  const h = Math.max(1, Math.round(height / scale))
  const x = Math.round(camera.cx * width - w / 2)
  const y = Math.round(camera.cy * height - h / 2)
  return {
    w, h, x: extended ? clamp(x, -w, width) : clamp(x, 0, width - w),
    y: extended ? clamp(y, -h, height) : clamp(y, 0, height - h),
    angle: camera.rotate.toFixed(8),
    ...(camera.fill !== undefined && { fill: camera.fill }),
    ...(camera.blurX !== undefined && { blurX: camera.blurX }),
  }
}

export function jumpcutBoundaries(cutlist: CutList | undefined, sourceFps: number) {
  const boundaries: number[] = []
  let elapsed = 0
  let previousEnd = 0
  let previousSourceEnd = 0
  for (const { start, end } of cutlist?.keeps ?? []) {
    elapsed += end - start
    // Match applyCuts: each segment ends on a rounded cumulative frame.
    const segmentEnd = Math.round(elapsed * sourceFps)
    if (segmentEnd <= previousEnd) continue
    if (previousEnd > 0 && start > previousSourceEnd + 1e-8) boundaries.push(previousEnd / sourceFps)
    previousEnd = segmentEnd
    previousSourceEnd = end
  }
  return boundaries
}

export async function projectCameraCrops(
  plan: Plan, catalog: SceneCatalog, sceneDirectory: string, track: Track | undefined,
  output: { width: number; height: number; fps: number }, duration: number, signal?: AbortSignal,
  cuts: number[] = [],
) {
  const manifests = new Map(catalog.scenes.filter((scene) => scene.kind === 'camera').map((scene) => [scene.id, scene]))
  const items = plan.items.filter((item) => manifests.has(item.sceneId)).sort((a, b) => a.start - b.start)
  const opening = lookOpening(plan.theme)
  const zoom = plan.jumpcut === 'strong' ? 1.22 : plan.jumpcut === 'light' ? 1.15 : 1
  const jumpcut = zoom > 1 && cuts.length > 0
  if (!items.length && !opening && !jumpcut) return []
  const scenes = new Map<string, { keyframes: (params: unknown, ctx: unknown) => Keyframe[] }>()
  const animations = []
  for (const item of items) {
    signal?.throwIfAborted()
    const scene = manifests.get(item.sceneId)!
    try {
      if (!scenes.has(scene.id)) scenes.set(scene.id, await import(pathToFileURL(join(sceneDirectory, scene.directory, scene.module)).href))
      const samples = scenes.get(scene.id)!.keyframes(item.params, {
        size: output, duration: item.end - item.start, seed: plan.seed, speed: item.speed,
        face: (t: number) => smoothedFace(track, item.start + t),
      })
      if (!Array.isArray(samples) || !samples.length || samples.some((keyframe, index) =>
        !Number.isFinite(keyframe.t) || keyframe.t < 0 || keyframe.t > item.end - item.start ||
        (index > 0 && samples[index - 1].t >= keyframe.t) || keys.some((key) => !Number.isFinite(keyframe[key])) ||
        keyframe.scale < minCameraScale || (keyframe.fill !== undefined && !/^(?:blur|none|color:#[a-f0-9]{6})$/iu.test(keyframe.fill)) ||
        (keyframe.blurX !== undefined && (!Number.isFinite(keyframe.blurX) || keyframe.blurX < 0 || keyframe.blurX > 1)))) {
        throw new Error('카메라 키프레임을 확인해 주세요.')
      }
      animations.push({ ...item, samples })
    } catch {
      throw new ApiError(500, 'scene_error', `장면 ${scene.id}의 ${item.start}초 카메라 움직임을 계산하지 못했습니다.`)
    }
  }
  let index = 0
  let cutIndex = 0
  let shot = identity
  const crops: CameraCrop[] = []
  for (let frame = 0; frame < Math.ceil(duration * output.fps); frame++) {
    if ((frame & 255) === 0) {
      signal?.throwIfAborted()
      // 긴 계획을 계산하는 동안 엔진의 API 응답을 양보한다.
      await new Promise<void>((resolve) => setImmediate(resolve))
    }
    const time = frame / output.fps
    // AD-39 limits animated zoom. A jumpcut switches directly to a fixed shot on the cut frame.
    while (jumpcut && cutIndex < cuts.length && Math.round(cuts[cutIndex] * output.fps) <= frame) {
      const face = smoothedFace(track, cuts[cutIndex++])
      shot = cutIndex % 2 ? { ...identity, scale: zoom, cx: face?.cx ?? 0.5, cy: face?.cy ?? 0.5 } : identity
    }
    while (animations[index] && animations[index].end <= time) index++
    const active = animations[index]
    const camera = active && active.start <= time ? interpolateCamera(active.samples, time - active.start)
      : jumpcut ? shot : opening ? openingCamera(opening, time, smoothedFace(track, time)) ?? identity : identity
    const crop = cameraCrop(camera, output)
    crops.push({ ...crop, shiftDown: openingShift(opening, output.height, time) })
  }
  return crops
}

export async function writeCameraCommands(
  plan: Plan, catalog: SceneCatalog, sceneDirectory: string, track: Track | undefined,
  output: { width: number; height: number; fps: number }, duration: number, file: string, signal: AbortSignal,
  cuts?: number[],
) {
  const crops = await projectCameraCrops(plan, catalog, sceneDirectory, track, output, duration, signal, cuts)
  if (!crops.length) return crops
  const opening = lookOpening(plan.theme)
  const commands: string[] = []
  const masks: string[] = []
  const fills: string[] = []
  const padding = cameraPadding(crops, output)
  const hasBlur = crops.some(({ blurX }) => blurX)
  const hasFill = crops.some(({ fill }) => fill && fill !== 'none')
  for (const [frame, crop] of crops.entries()) {
    const time = frame / output.fps
    const targets = (name: string) => [
      `rotate@${name} angle ${crop.angle}`,
      `crop@${name} w ${crop.w}`, `crop@${name} h ${crop.h}`,
      `crop@${name} x ${crop.x + padding.left}`, `crop@${name} y ${crop.y + padding.top}`,
    ]
    const trigger = Math.max(0, time - 0.25 / output.fps)
    const grade = opening ? openingBlurCommands(opening, output.width, output.height, time) : []
    const radius = (output.width * 0.07 * (crop.blurX ?? 0)).toFixed(4)
    const extra = hasBlur ? [`dblur@camera-video radius ${radius}`] : []
    const extraMask = hasBlur ? [`dblur@camera-mask radius ${radius}`] : []
    commands.push(`${trigger.toFixed(6)} ${[...targets('video'), ...grade, ...extra].join(',')};`)
    masks.push(`${trigger.toFixed(6)} ${[...targets('mask'), ...extraMask].join(',')};`)
    if (hasFill && (frame === 0 || crop.fill !== crops[frame - 1]?.fill)) {
      fills.push(`${trigger.toFixed(6)} drawbox@camera-fill color ${crop.fill?.startsWith('color:') ? crop.fill.slice(6) : '#000000'};`)
    }
  }
  signal.throwIfAborted()
  await Promise.all([
    writeFile(file, commands.join('\n') + '\n'),
    writeFile(join(dirname(file), 'camera-mask.cmd'), masks.join('\n') + '\n'),
    ...(hasFill ? [writeFile(join(dirname(file), 'camera-fill.cmd'), fills.join('\n') + '\n')] : []),
  ])
  return crops
}

export function cameraPadding(crops: CameraCrop[], { width, height }: { width: number; height: number }) {
  const padding: CameraPadding = { left: 0, right: 0, top: 0, bottom: 0 }
  for (const { x, y, w, h } of crops) {
    padding.left = Math.max(padding.left, -x)
    padding.right = Math.max(padding.right, x + w - width)
    padding.top = Math.max(padding.top, -y)
    padding.bottom = Math.max(padding.bottom, y + h - height)
  }
  for (const key of Object.keys(padding) as (keyof CameraPadding)[]) {
    padding[key] += padding[key] % 2
  }
  return padding
}

export function cameraFilter(crops: CameraCrop[], size: { width: number; height: number }, mask: boolean, transparent = false) {
  if (!crops.length) return ''
  const { width, height } = size
  const { left, right, top, bottom } = cameraPadding(crops, size)
  const target = mask ? 'mask' : 'video'
  const color = transparent ? 'black@0' : 'black'
  const pad = left || right || top || bottom
    ? `pad=${width + left + right}:${height + top + bottom}:${left}:${top}:${color},` : ''
  const blur = crops.some(({ blurX }) => blurX)
    ? `dblur@camera-${target}=angle=0:radius=0:enable='${frameRanges(crops, (crop) => !!crop.blurX)}',` : ''
  return `sendcmd=f=camera${mask ? '-mask' : ''}.cmd,` +
    `rotate@${target}=0:ow=iw:oh=ih:c=${color},${pad}crop@${target}=iw:ih:0:0:exact=1,scale=${width}:${height},setsar=1,${blur}`
}

export function frameRanges(crops: CameraCrop[], predicate: (crop: CameraCrop) => boolean) {
  const ranges: string[] = []
  for (let i = 0; i < crops.length; i++) {
    if (!predicate(crops[i])) continue
    const start = i
    while (i + 1 < crops.length && predicate(crops[i + 1])) i++
    ranges.push(`between(n,${start},${i})`)
  }
  return ranges.join('+') || '0'
}
