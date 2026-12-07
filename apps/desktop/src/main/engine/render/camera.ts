import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Plan, SceneCatalog, Track } from '@short-cut/schema'
import { smoothedFace } from '../../../shared/scene-face.mjs'
import { ApiError } from '../errors.ts'
import { lookOpening, openingBlurCommands, openingCamera, openingShift } from './look-opening.ts'
import type { CameraCrop } from './layout.ts'

export type Keyframe = { t: number; scale: number; cx: number; cy: number; rotate: number }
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
  return result
}

export function cameraCrop(camera: Keyframe, { width, height }: Plan['output'] | { width: number; height: number }) {
  const scale = Math.max(1, camera.scale)
  const w = Math.max(1, Math.round(width / scale))
  const h = Math.max(1, Math.round(height / scale))
  return {
    w, h, x: clamp(Math.round(camera.cx * width - w / 2), 0, width - w),
    y: clamp(Math.round(camera.cy * height - h / 2), 0, height - h),
    angle: camera.rotate.toFixed(8),
  }
}

export async function writeCameraCommands(
  plan: Plan, catalog: SceneCatalog, sceneDirectory: string, track: Track | undefined,
  output: { width: number; height: number; fps: number }, duration: number, file: string, signal: AbortSignal,
) {
  const manifests = new Map(catalog.scenes.filter((scene) => scene.kind === 'camera').map((scene) => [scene.id, scene]))
  const items = plan.items.filter((item) => manifests.has(item.sceneId)).sort((a, b) => a.start - b.start)
  const opening = lookOpening(plan.theme)
  if (!items.length && !opening) return []
  const scenes = new Map<string, { keyframes: (params: unknown, ctx: unknown) => Keyframe[] }>()
  const animations = []
  for (const item of items) {
    signal.throwIfAborted()
    const scene = manifests.get(item.sceneId)!
    try {
      if (!scenes.has(scene.id)) scenes.set(scene.id, await import(pathToFileURL(join(sceneDirectory, scene.directory, scene.module)).href))
      const samples = scenes.get(scene.id)!.keyframes(item.params, {
        size: output, duration: item.end - item.start, seed: plan.seed,
        face: (t: number) => smoothedFace(track, item.start + t),
      })
      if (!Array.isArray(samples) || !samples.length || samples.some((keyframe, index) =>
        !Number.isFinite(keyframe.t) || keyframe.t < 0 || keyframe.t > item.end - item.start ||
        (index > 0 && samples[index - 1].t >= keyframe.t) || keys.some((key) => !Number.isFinite(keyframe[key])))) {
        throw new Error('카메라 키프레임을 확인해 주세요.')
      }
      animations.push({ ...item, samples })
    } catch {
      throw new ApiError(500, 'scene_error', `장면 ${scene.id}의 ${item.start}초 카메라 움직임을 계산하지 못했습니다.`)
    }
  }
  let index = 0
  const commands: string[] = []
  const masks: string[] = []
  const crops: CameraCrop[] = []
  for (let frame = 0; frame < Math.ceil(duration * output.fps); frame++) {
    if ((frame & 255) === 0) {
      signal.throwIfAborted()
      // 긴 계획을 계산하는 동안 엔진의 API 응답을 양보한다.
      await new Promise<void>((resolve) => setImmediate(resolve))
    }
    const time = frame / output.fps
    while (animations[index] && animations[index].end <= time) index++
    const active = animations[index]
    const camera = active && active.start <= time ? interpolateCamera(active.samples, time - active.start)
      : opening ? openingCamera(opening, time, smoothedFace(track, time)) ?? identity : identity
    const crop = cameraCrop(camera, output)
    crops.push({ ...crop, shiftDown: openingShift(opening, output.height, time) })
    const targets = (name: string) => [
      `rotate@${name} angle ${crop.angle}`,
      ...(['w', 'h', 'x', 'y'] as const).map((key) => `crop@${name} ${key} ${crop[key]}`),
    ]
    const trigger = Math.max(0, time - 0.25 / output.fps)
    const grade = opening ? openingBlurCommands(opening, output.width, output.height, time) : []
    commands.push(`${trigger.toFixed(6)} ${[...targets('video'), ...grade].join(',')};`)
    masks.push(`${trigger.toFixed(6)} ${targets('mask').join(',')};`)
  }
  signal.throwIfAborted()
  await Promise.all([
    writeFile(file, commands.join('\n') + '\n'),
    writeFile(join(dirname(file), 'camera-mask.cmd'), masks.join('\n') + '\n'),
  ])
  return crops
}
