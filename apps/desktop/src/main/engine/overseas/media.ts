import { copyFile, realpath, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative } from 'node:path'
import type { OverseasPlan } from '@short-cut/schema'
import { styles } from '../../../../../../packages/scenes/_kit/overseas.mjs'
import { expandOverseas, overseasSpans, overseasKeeps, overseasDuration } from './expand.ts'
import type { NativeTools, ToolContext } from '../native-tools.ts'
import { invalidInput } from '../errors.ts'
import { availableH264Encoders } from '../analysis/cut-video.ts'

export async function readNarrationDurations(tools: NativeTools, plan: OverseasPlan, projectDir: string, jobDir: string, ctx: ToolContext) {
  const durations: Record<string, number> = {}, files: Record<string, string> = {}
  for (const [i, n] of plan.narration.entries()) {
    if (!n.audio) throw invalidInput('먼저 해설 음성을 만들어 주세요.')
    const path = await realpath(n.audio), base = await realpath(projectDir), rel = relative(base, path)
    if (rel.startsWith('..') || isAbsolute(rel)) throw invalidInput('프로젝트의 해설 음성만 쓸 수 있어요.')
    const local = join(jobDir, `overseas-narration-${i}.wav`)
    await copyFile(path, local)
    const result = await tools.ffprobe(['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', local], ctx)
    durations[n.audio] = Number(JSON.parse(result.stdout).format.duration)
    files[n.audio] = local
  }
  return { durations, files }
}

/** Build the source-clock trim/tempo graph without a render worker. */
export function overseasMediaGraph(plan: OverseasPlan, sourceDuration: number, durations: Record<string, number>, hasAudio: boolean,
  narrationInputs: Record<string, number>, bgmInput?: number, sfxInputs: { input: number; t: number; gain: number }[] = [], sourceWide = false) {
  const expanded = expandOverseas(plan, sourceDuration, durations), { keeps, duration, mix } = expanded
  const style = styles[plan.template], filters: string[] = [], video: string[] = [], original: string[] = []
  const titleEnd = plan.titleSec ?? style.title_sec ?? duration
  let index = 0
  for (const keep of keeps) {
    const outEnd = keep.at + (keep.end - keep.start) / keep.speed
    const boundaries = [...new Set([keep.at, outEnd, ...expanded.zoom.flatMap((z) => [z.t0, z.t1]),
      ...(['haeseol_daesa', 'daesa'].includes(plan.template) ? [titleEnd] : [])])].filter((t) => t >= keep.at && t <= outEnd).sort((a, b) => a - b)
    for (let j = 0; j < boundaries.length - 1; j++) {
      const a = boundaries[j], b = boundaries[j + 1]
      if (b <= a) continue
      const s = keep.start + (a - keep.at) * keep.speed, e = keep.start + (b - keep.at) * keep.speed
      const boxed = plan.template === 'haeseol_daesa' && (plan.boxAll || a < titleEnd)
      const h = boxed ? 1008 : plan.layout === 'full' ? 1920 : plan.layout === 'tall1350' ? 1350 : 1080
      const y = boxed ? 547 : h === 1920 ? 0 : h === 1350 ? 285 : style.video_y ?? 420
      const zoom = expanded.zoom.find((z) => a >= z.t0 && a < z.t1)
      const prefix = `[0:v]trim=start=${s}:end=${e},setpts=(PTS-STARTPTS)/${keep.speed},fps=30`
      let image = `scale=1080:${h}:force_original_aspect_ratio=increase,crop=1080:${h}:(iw-1080)*${plan.cropX ?? .5}:(ih-${h})*${plan.cropY ?? .5}`
      if (sourceWide && h === 1920) {
        filters.push(`${prefix},split[widebg${index}][widefg${index}]`,
          `[widebg${index}]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:2,eq=brightness=-0.25[blur${index}]`,
          `[widefg${index}]scale=1080:-2[fg${index}]`, `[blur${index}][fg${index}]overlay=0:(H-h)/2[wide${index}]`)
        image = `[wide${index}]`
      } else image = prefix + ',' + image + ','
      const shift = plan.template === 'daesa' && plan.layout === 'full' && a < titleEnd ? 537 : 0
      filters.push(image + (zoom ? `crop=iw/${zoom.k}:ih/${zoom.k}:(iw-ow)*${zoom.x}:(ih-oh)*${zoom.y},scale=1080:${h},` : '') +
        `pad=1080:${1920 + shift}:0:${y + shift}:color=${plan.template === 'banung' ? '0x171717' : 'black'},${shift ? 'crop=1080:1920:0:0,' : ''}setsar=1,format=yuv420p[v${index}]`)
      video.push(`[v${index}]`)
      if (hasAudio && mix.orig !== 'off') {
        filters.push(`[0:a]atrim=start=${s}:end=${e},asetpts=PTS-STARTPTS,atempo=${keep.speed}[a${index}]`)
        original.push(`[a${index}]`)
      }
      index++
    }
  }
  filters.push(`${video.join('')}concat=n=${video.length}:v=1:a=0[video]`)
  const audio: string[] = []
  const narrSpans = plan.narration.flatMap((n) => overseasSpans(keeps, n.t, n.t + durations[n.audio!]))
  if (original.length) {
    const duck = narrSpans.map((s) => `between(t,${Math.max(0, s.t0 - .08)},${s.t1 + .1})`).join('+') || '0'
    filters.push(`${original.join('')}concat=n=${original.length}:v=0:a=1,loudnorm=I=${mix.origLufs}:TP=-2:LRA=11,volume='if(${duck},${mix.duck},1)':eval=frame[orig]`)
    audio.push('[orig]')
  }
  let nIndex = 0
  for (const n of plan.narration) for (const s of overseasSpans(keeps, n.t, n.t + durations[n.audio!])) {
    filters.push(`[${narrationInputs[n.audio!]}:a]atrim=start=${s.sourceStart - n.t}:end=${s.sourceEnd - n.t},asetpts=PTS-STARTPTS,atempo=${s.speed},loudnorm=I=${mix.narrLufs}:TP=-2:LRA=7,adelay=${Math.round(s.t0 * 1000)}:all=1[n${nIndex}]`)
    audio.push(`[n${nIndex++}]`)
  }
  if (bgmInput !== undefined) {
    filters.push(`[${bgmInput}:a]atrim=duration=${duration},asetpts=PTS-STARTPTS,loudnorm=I=${mix.bgmLufs}:TP=-3:LRA=11[bgm]`)
    audio.push('[bgm]')
  }
  for (const [i, cue] of sfxInputs.entries()) {
    filters.push(`[${cue.input}:a]volume=${cue.gain},adelay=${Math.round(cue.t * 1000)}:all=1[sfx${i}]`)
    audio.push(`[sfx${i}]`)
  }
  if (audio.length) filters.push(`${audio.join('')}amix=inputs=${audio.length}:normalize=0:duration=longest,apad=whole_dur=${duration},atrim=duration=${duration},aresample=48000,alimiter=limit=0.794328:level=0:latency=1[audio]`)
  else filters.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${duration}[audio]`)
  return filters.join(';\n')
}

export function overseasSfx(plan: OverseasPlan, sourceDuration: number) {
  const keeps = overseasKeeps(plan, sourceDuration), duration = overseasDuration(keeps)
  const auto = styles[plan.template].auto_sfx
  const cues: { t: number; name: string; gain: number }[] = []
  const put = (t: number, name: string | null | undefined, gain = .5) => { if (name && t < duration) cues.push({ t, name, gain }) }
  put(0, auto.start, plan.template === 'banung' ? 1.5 : 1.6)
  for (const k of keeps.slice(1)) put(k.at, auto.join)
  for (const z of plan.zoom ?? []) for (const s of overseasSpans(keeps, z.t0, z.t1)) put(s.t0, 'whoosh')
  for (const l of plan.lines) if (l.emphasis?.sfx) for (const s of overseasSpans(keeps, l.t0, l.t0 + l.emphasis.d)) put(s.t0, l.emphasis.sfx, 1.6)
  for (const cue of plan.sfx ?? []) for (const span of overseasSpans(keeps, cue.t, cue.t + .001)) put(span.t0, cue.name)
  put(Math.max(0, duration - .5), auto.end, .8)
  return cues
}
export async function prepareOverseasMedia(tools: NativeTools, plan: OverseasPlan, sourceDuration: number, source: string,
  output: string, soundDirectory: string, narration: Awaited<ReturnType<typeof readNarrationDurations>>, ctx: ToolContext, sfx = true) {
  const inputs = ['-i', source], indexes: Record<string, number> = {}
  let next = 1
  for (const [original, local] of Object.entries(narration.files)) { indexes[original] = next++; inputs.push('-i', local) }
  let bgm: number | undefined
  if (plan.bgm !== 'none') {
    bgm = next++
    const local = join(ctx.cwd, 'overseas-bgm.mp3')
    await copyFile(join(soundDirectory, `overseas-${plan.bgm.replaceAll('_', '-')}.mp3`), local)
    inputs.push('-stream_loop', '-1', '-i', local)
  }
  const cues = []
  for (const cue of sfx ? overseasSfx(plan, sourceDuration) : []) {
    if (!['ding', 'sparkle', 'bloop', 'whoosh', 'riser', 'pop', 'boom', 'k_dung', 'k_ppyong', 'k_ting'].includes(cue.name)) throw invalidInput('효과음 이름을 확인해 주세요.')
    const local = join(ctx.cwd, `overseas-sfx-${next}.wav`)
    await copyFile(join(soundDirectory, `overseas-${cue.name.replaceAll('_', '-')}.wav`), local)
    inputs.push('-i', local); cues.push({ ...cue, input: next++ })
  }
  const probe = JSON.parse((await tools.ffprobe(['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-of', 'json', source], ctx)).stdout) as { streams: { codec_type: string; width?: number; height?: number }[] }
  const video = probe.streams.find((s) => s.codec_type === 'video')!
  const graph = overseasMediaGraph(plan, sourceDuration, narration.durations, probe.streams.some((s) => s.codec_type === 'audio'), indexes, bgm, cues, video.width! > video.height!)
  const file = join(ctx.cwd, 'overseas-media.filter')
  await writeFile(file, graph)
  const encoder = (await availableH264Encoders(tools, ctx))[0]
  await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', ...inputs, '-/filter_complex', file, '-map', '[video]', '-map', '[audio]',
    '-c:v', encoder, '-b:v', '12M', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', String(expandOverseas(plan, sourceDuration, narration.durations).duration), output], ctx)
}
