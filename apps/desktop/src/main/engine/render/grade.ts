import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { GradeFilter, GradeSettings, Plan, SceneCatalog, Track } from '@short-cut/schema'
import { smoothedFace } from '../../../shared/scene-face.mjs'
import { ApiError } from '../errors.ts'

type WipeMask = { coordinate: string; progress: string; outside: boolean; fixed: boolean; end: number }
type MixedGrade = { filters: string; mix: string; enable: string; mask?: string; wipe?: WipeMask; opacityCommand?: string }
export type GradeStage = string | MixedGrade
type Point = { t: number; value: number }
const num = (value: number) => value.toFixed(9)
const finite = (value: number) => Number.isFinite(value)
const unit = (value: number) => finite(value) && value >= 0 && value <= 1
const scalar = (value: number | string) => typeof value === 'number' ? finite(value) : /^[\w. +#/-]+$/u.test(value)

function progressExpression(points: Point[], time: string) {
  let expression = num(points.at(-1)!.value)
  for (let index = points.length - 2; index >= 0; index--) {
    const { t, value } = points[index]
    const next = points[index + 1]
    const fraction = `clip((${time}-(${num(t)}))/${num(next.t - t)},0,1)`
    expression = `if(lt(${time},${num(next.t)}),${num(value)}+(${num(next.value - value)})*${fraction},${expression})`
  }
  return expression
}

function faceExpression(track: Track | undefined, item: Plan['items'][number], length: number, axis: 'cx' | 'cy', time: string) {
  const count = Math.max(1, Math.ceil(length * 10))
  const points = Array.from({ length: count + 1 }, (_, index) => {
    const t = length * index / count
    return { t, value: smoothedFace(track, item.start + t)?.[axis] ?? (axis === 'cx' ? 0.5 : 0.42) }
  })
  const segment = (first: number, last: number): string => {
    if (last - first <= 1) {
      return points[first].value === points[last].value ? num(points[first].value)
        : progressExpression(points.slice(first, last + 1), time)
    }
    const middle = Math.floor((first + last) / 2)
    const left = segment(first, middle)
    const right = segment(middle, last)
    return left === right ? left : `if(lt(${time},${num(points[middle].t)}),${left},${right})`
  }
  return segment(0, count)
}

function wipeBoundary(region: Extract<NonNullable<GradeSettings['region']>, { type: 'wipe' }>, points: Point[],
  item: Plan['items'][number], time: string) {
  const { angle, from, to } = region
  if (!finite(angle) || !unit(from) || !unit(to)) throw new Error('색 보정이 지나가는 범위를 확인해 주세요.')
  const sin = Math.sin(angle * Math.PI / 180)
  const cos = Math.cos(angle * Math.PI / 180)
  const offset = Math.min(0, sin) + Math.min(0, cos)
  const coordinate = `((X/W*${num(cos)}+Y/H*${num(sin)}-(${num(offset)}))/${num(Math.abs(sin) + Math.abs(cos))})`
  const keyframes = [
    ...(points[0]?.t === 0 ? [] : [{ t: 0, value: from }]),
    ...points,
    ...(points.at(-1)?.t === item.end - item.start ? [] : [{ t: item.end - item.start, value: to }]),
  ]
  const progress = progressExpression(keyframes, time)
  const fixed = keyframes.every(point => point.value === keyframes[0].value)
  return { coordinate, progress, outside: Boolean(region.outside), end: item.end, fixed }
}

function gradeMix({ fadeIn = 0, fadeOut = 0, region }: GradeSettings, points: Point[], item: Plan['items'][number],
  track?: Track) {
  if (![fadeIn, fadeOut].every((value) => finite(value) && value >= 0)) throw new Error('색 보정 서서히 바꾸는 시간을 확인해 주세요.')
  const time = `(T-${num(item.start)})`
  const parts: string[] = []
  if (fadeIn) parts.push(`clip(${time}/${num(fadeIn)},0,1)`)
  if (fadeOut) parts.push(`clip((${num(item.end)}-T)/${num(fadeOut)},0,1)`)
  if (region?.type === 'rect') {
    const { x, y, w, h } = region
    if (![x, y, w, h, x + w, y + h].every(unit)) throw new Error('색 보정을 적용할 위치를 확인해 주세요.')
    parts.push(`gte(X/W,${num(x)})*lt(X/W,${num(x + w)})*gte(Y/H,${num(y)})*lt(Y/H,${num(y + h)})`)
  }
  if (region?.type === 'wipe') {
    const { coordinate, progress, outside } = wipeBoundary(region, points, item, time)
    parts.push(`${outside ? 'gte' : 'lt'}(${coordinate},${progress})`)
  }
  if (region?.type === 'face-band') {
    const { halfHeight, feather } = region
    if (!unit(halfHeight) || !unit(feather) || feather === 0) throw new Error('얼굴 주변의 흐림 범위를 확인해 주세요.')
    const center = faceExpression(track, item, item.end - item.start, 'cy', time)
    parts.push(`clip((abs(Y/H-(${center}))-${num(halfHeight)})/${num(feather)},0,1)`)
  }
  if (region?.type === 'face-circle') {
    const { speed, radius, feather } = region
    if (![speed, radius, feather].every((value) => finite(value) && value > 0)) throw new Error('색이 퍼지는 범위를 확인해 주세요.')
    const length = Math.min(speed, item.end - item.start)
    const x = faceExpression(track, item, length, 'cx', time)
    const y = faceExpression(track, item, length, 'cy', time)
    const distance = `hypot((X/W-(${x}))*W/H,Y/H-(${y}))`
    const size = `${num(radius)}*(1-pow(1-clip(${time}/${num(speed)},0,1),3))`
    parts.push(`clip((${distance}-${size})/(${num(feather)}*W/H),0,1)`)
  }
  return parts.join('*') || '1'
}

export async function buildGradeFilters(plan: Plan, catalog: SceneCatalog, directory: string, signal: AbortSignal,
  jobDir?: string, track?: Track, width = plan.output.width) {
  const grades = new Map(catalog.scenes.filter(({ kind }) => kind === 'grade').map((entry) => [entry.id, entry]))
  const result: GradeStage[] = []
  for (const [index, item] of plan.items.entries()) {
    const manifest = grades.get(item.sceneId)
    if (!manifest) continue
    signal.throwIfAborted()
    try {
      const module = await import(pathToFileURL(join(directory, manifest.directory, manifest.module)).href)
      const value: GradeFilter[] | GradeSettings = module.filters(item.params, { duration: item.end - item.start, width })
      const { filters, keys = [] } = Array.isArray(value) ? { filters: value } : value
      const duration = item.end - item.start
      const perProperty = new Map<string, Point[]>()
      const region: Point[] = []
      for (const { t, filter, values } of keys) {
        if (!finite(t) || t < 0 || t > duration) throw new Error('색 보정이 바뀌는 시간을 확인해 주세요.')
        for (const [property, val] of Object.entries(values)) {
          if (!/^[a-z][a-z0-9_]*$/u.test(property) || property === 'enable' || !finite(val)) throw new Error('색 보정 값을 확인해 주세요.')
          if (filter === 'region') {
            if (Array.isArray(value) || value.region?.type !== 'wipe' || property !== 'progress' || !unit(val)) throw new Error('색 보정 경계 값을 확인해 주세요.')
            region.push({ t, value: val })
          } else {
            if (!Number.isInteger(filter) || filter < 0 || filter >= filters.length) throw new Error('색 보정 번호를 확인해 주세요.')
            const key = `${filter}:${property}`
            const points = perProperty.get(key) ?? []
            points.push({ t, value: val })
            perProperty.set(key, points)
          }
        }
      }
      for (const points of [region, ...perProperty.values()]) {
        points.sort((a, b) => a.t - b.t)
        if (points.some(({ t }, point) => point > 0 && points[point - 1].t === t)) throw new Error('같은 시각에 색 보정 값이 겹쳐요.')
      }
      const chain = filters.map(({ name, args }, filter) => {
        if (!/^[a-z0-9_]+$/u.test(name) || !manifest.filterNames?.includes(name)) throw new Error('필터 이름이 등록되지 않았습니다.')
        const pairs = Object.entries(args).map(([key, val]) => {
          if (!/^[a-z][a-z0-9_]*$/u.test(key) || key === 'enable' || !scalar(val)) throw new Error('필터 값이 올바르지 않습니다.')
          return `${key}=${val}`
        })
        pairs.push(`enable='gte(t,${num(item.start)})*lt(t,${num(item.end)})'`)
        const dynamic = [...perProperty.keys()].some((key) => key.startsWith(`${filter}:`))
        return `${name}${dynamic ? `@grade${index}_${filter}` : ''}=${pairs.join(':')}`
      })
      if (perProperty.size) {
        if (!jobDir) throw new Error('색 보정 작업 폴더가 필요해요.')
        const file = `grade-${index}.cmd`
        const lines = [...perProperty].flatMap(([key, points]) => {
          const [filter, property] = key.split(':')
          const target = `${filters[Number(filter)].name}@grade${index}_${filter}`
          const padded = points[0].t > 0 ? [{ t: 0, value: points[0].value }, ...points] : points
          return padded.flatMap(({ t, value }, point) => {
            if (t === duration) return []
            const next = padded[point + 1]
            const end = item.start + (next?.t ?? duration)
            const expression = next ? `${num(value)}+(${num(next.value - value)})*TI` : num(value)
            const command = filters[Number(filter)].name === 'rgbashift' ? `trunc(${expression})` : expression
            return [`${num(item.start + t)}-${num(end)} [expr] ${target} ${property} '${command}';`]
          })
        })
        if (lines.length) {
          await writeFile(join(jobDir, file), lines.join('\n'))
          chain.unshift(`sendcmd=f=${file}`)
        }
      }
      if (!chain.length) continue
      if (Array.isArray(value) || (!value.fadeIn && !value.fadeOut && !value.region)) result.push(...chain)
      else {
        const shape = value.region
        const circle = shape?.type === 'face-circle'
        const end = circle ? Math.min(item.end, item.start + shape.speed) : item.end
        const enable = `gte(t,${num(item.start)})*lt(t,${num(end)})`
        const mix = gradeMix(value, region, item, track)
        const mask = circle || shape?.type === 'face-band'
          ? `255*if(gte(T,${num(item.start)})*lt(T,${num(end)}),${mix},0)` : undefined
        const stage: MixedGrade = { filters: chain.join(','), mix: `A+(B-A)*(${mix})`, enable, mask }
        if (shape?.type === 'wipe' && !value.fadeIn && !value.fadeOut) {
          stage.wipe = wipeBoundary(shape, region, item, `(T-${num(item.start)})`)
        } else if (!shape && jobDir) {
          const file = `grade-opacity-${index}.cmd`
          // blend's normal mode weights the first input (the original) by all_opacity.
          await writeFile(join(jobDir, file), `${num(item.start)}-${num(item.end)} [expr] blend@fade${result.length} all_opacity '1-(${mix})';`)
          stage.opacityCommand = `sendcmd=f=${file}`
        }
        result.push(stage)
      }
    } catch {
      signal.throwIfAborted()
      throw new ApiError(500, 'scene_error', `색 보정 장면 ${item.sceneId}을(를) 적용하지 못했습니다.`)
    }
  }
  return result
}

export function splitGrade(stages: GradeStage[], initial: string, { width, height }: { width: number; height: number }) {
  const branches: string[] = []
  let source = initial
  for (const [index, stage] of stages.entries()) {
    if (typeof stage === 'string') {
      source += ',' + stage
      continue
    }
    if (stage.opacityCommand) {
      branches.push(`${source},${stage.opacityCommand},split[original${index}][adjust${index}]`,
        `[adjust${index}]${stage.filters}[graded${index}]`,
        `[original${index}][graded${index}]blend@fade${index}=all_opacity=1:enable='${stage.enable}'[grade${index}]`)
    } else if (stage.wipe) {
      const { coordinate, progress, outside, fixed, end } = stage.wipe
      branches.push(`${source},split=3[original${index}][adjust${index}][shape${index}]`,
        `[adjust${index}]${stage.filters}[graded${index}]`)
      if (fixed) {
        branches.push(`[shape${index}]trim=end_frame=1,format=gray,geq=lum='255*${outside ? 'gte' : 'lt'}(${coordinate},${progress})'[mask${index}]`)
      } else {
        // Compare a full-size, fixed 16-bit coordinate map to one progress value per frame.
        // Adding one to the coordinate preserves the strict inequality at an exact boundary.
        branches.push(`[shape${index}]split[map${index}][time${index}]`,
          `[map${index}]trim=end_frame=1,format=gray16le,geq=lum='floor(65534*${coordinate})+1',tpad=stop_mode=clone:stop_duration=${num(end)},split=3[axis${index}][low${index}][high${index}]`,
          `[low${index}]lut=y=${outside ? 65535 : 0}[min${index}]`, `[high${index}]lut=y=${outside ? 0 : 65535}[max${index}]`,
          `[time${index}]scale=1:1,format=gray16le,geq=lum='floor(65534*${progress})',scale=${width}:${height}:flags=neighbor[level${index}]`,
          `[level${index}][axis${index}][min${index}][max${index}]threshold[mask${index}]`)
      }
      branches.push(`[mask${index}]format=gray[alpha${index}]`,
        `[graded${index}][alpha${index}]alphamerge[layer${index}]`,
        `[original${index}][layer${index}]overlay=format=auto:enable='${stage.enable}'[grade${index}]`)
    } else if (stage.mask) {
      // 부드러운 경계는 작은 마스크 한 장에서 계산하고 각 색 채널에 복사한다.
      const reduction = Math.max(1, Math.min(4, Math.floor(Math.min(width, height) / 128)))
      const lowWidth = Math.ceil(width / reduction)
      const lowHeight = Math.ceil(height / reduction)
      branches.push(`${source},format=gbrp,split=3[original${index}][adjust${index}][shape${index}]`,
        `[adjust${index}]${stage.filters},format=gbrp[graded${index}]`,
        `[shape${index}]scale=${lowWidth}:${lowHeight},format=gray,geq=lum='${stage.mask}',` +
          `scale=${width}:${height}:flags=bilinear,format=gbrp[region${index}]`,
        `[original${index}][graded${index}][region${index}]maskedmerge=enable='${stage.enable}'[grade${index}]`)
    } else {
      branches.push(`${source},split[original${index}][adjust${index}]`,
        `[adjust${index}]${stage.filters}[graded${index}]`,
        `[original${index}][graded${index}]blend=all_expr='${stage.mix}':enable='${stage.enable}'[grade${index}]`)
    }
    source = `[grade${index}]null`
  }
  return { branches, source }
}
