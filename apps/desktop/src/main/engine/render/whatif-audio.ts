import { rename } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plan } from '@short-cut/schema'
import type { JobContext } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import type { WhatifChecks } from '../../../shared/whatif-delivery.ts'

export function whatifSilenceFilter(at: number) {
  const begin = Math.max(0, at - 2)
  return `aeval=exprs='if(between(t,${begin},${at}),0,val(0))|if(between(t,${begin},${at}),0,val(1))':channel_layout=stereo`
}
export function loudnessReport(text: string) {
  const blocks = [...text.matchAll(/\{[^{}]*"input_i"[^{}]*\}/gu)]
  const raw = JSON.parse(blocks.at(-1)?.[0] ?? '{}') as Record<string, string>
  const values = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset']
  if (values.some((key) => !Number.isFinite(Number(raw[key])))) throw new Error('소리 크기를 확인하지 못했어요.')
  return Object.fromEntries(values.map((key) => [key, Number(raw[key])]))
}

// AAC and frame boundaries can move a silence edge by up to one frame.
export function hasWhatifSilence(text: string, at: number) {
  const tolerance = 0.05
  return [...text.matchAll(/silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/gu)].some(([, end, duration]) => {
    const finish = Number(end), length = Number(duration), start = finish - length
    return start <= at - 2 + tolerance && finish >= at - tolerance && length >= 2 - tolerance
  })
}
export const whatifPeakLimiter = 'aresample=96000,alimiter=limit=0.794328:level=0:attack=5:release=50:latency=1,aresample=48000'

// Both passes run on the existing ASCII job path. No frames are rendered here.
export async function finishWhatifAudio(tools: NativeTools, ctx: JobContext<unknown>, file: string, plan: Plan): Promise<WhatifChecks | undefined> {
  if (plan.source.kind !== 'whatif' || !plan.whatif || plan.sfx === false) return
  const native = { ...ctx, cwd: ctx.jobDir }
  const duration = String(plan.source.durationSec)
  const bounds = `apad=whole_dur=${duration},atrim=duration=${duration}`
  const silence = whatifSilenceFilter(plan.whatif.reversal.at)
  const measure = async (path: string, filter: string) => {
    const result = await tools.ffmpeg(['-nostdin', '-v', 'info', '-i', path, '-vn', '-af', filter, '-f', 'null', '-'], native)
    return loudnessReport(result.stderr)
  }
  const first = await measure(file, `${silence},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json`)
  const normalized = join(ctx.jobDir, 'whatif-normalized.mp4')
  const correction = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${first.input_i}:measured_TP=${first.input_tp}:measured_LRA=${first.input_lra}:measured_thresh=${first.input_thresh}:offset=${first.target_offset}:linear=true`
  await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-i', file, '-map', '0:v:0', '-map', '0:a:0',
    '-c:v', 'copy', '-af', `${silence},${correction},${whatifPeakLimiter},${silence},${bounds}`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-ac', '2', '-t', duration, '-movflags', '+faststart', normalized], native)
  await rename(normalized, file)
  let measured = await measure(file, 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json')
  // Verify the decoded AAC peak, including encoding overshoot. A rare peak
  // violation gets a further safety margin; reject files outside either target.
  if (measured.input_tp > -1) {
    const gain = -1.5 - measured.input_tp
    await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-i', file, '-map', '0:v:0', '-map', '0:a:0',
      '-c:v', 'copy', '-af', `volume=${gain}dB,${whatifPeakLimiter},${silence},${bounds}`, '-c:a', 'aac', '-b:a', '192k',
      '-ar', '48000', '-ac', '2', '-t', duration, '-movflags', '+faststart', normalized], native)
    await rename(normalized, file)
    measured = await measure(file, 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json')
  }
  if (measured.input_tp > -1 || Math.abs(measured.input_i + 14) > 1) {
    throw new Error('완성 소리의 크기가 기준을 벗어났어요. 다시 내보내 주세요.')
  }
  const quiet = await tools.ffmpeg(['-nostdin', '-v', 'info', '-i', file, '-vn',
    '-af', 'silencedetect=noise=-60dB:d=1.95', '-f', 'null', '-'], native)
  return { integratedLufs: measured.input_i, truePeakDbtp: measured.input_tp,
    silence: hasWhatifSilence(quiet.stderr, plan.whatif.reversal.at) }
}
