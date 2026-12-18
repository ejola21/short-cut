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

// Both passes run on the existing ASCII job path. No frames are rendered here.
export async function finishWhatifAudio(tools: NativeTools, ctx: JobContext<unknown>, file: string, plan: Plan): Promise<WhatifChecks | undefined> {
  if (plan.source.kind !== 'whatif' || !plan.whatif || plan.sfx === false) return
  const native = { ...ctx, cwd: ctx.jobDir }
  const silence = whatifSilenceFilter(plan.whatif.reversal.at)
  const measure = async (path: string, filter: string) => {
    const result = await tools.ffmpeg(['-nostdin', '-v', 'info', '-i', path, '-vn', '-af', filter, '-f', 'null', '-'], native)
    return loudnessReport(result.stderr)
  }
  const first = await measure(file, `${silence},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json`)
  const normalized = join(ctx.jobDir, 'whatif-normalized.mp4')
  const correction = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${first.input_i}:measured_TP=${first.input_tp}:measured_LRA=${first.input_lra}:measured_thresh=${first.input_thresh}:offset=${first.target_offset}:linear=true`
  await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-i', file, '-map', '0:v:0', '-map', '0:a:0',
    '-c:v', 'copy', '-af', `${silence},${correction},${silence}`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-ac', '2', '-movflags', '+faststart', normalized], native)
  await rename(normalized, file)
  const measured = await measure(file, 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json')
  const quiet = await tools.ffmpeg(['-nostdin', '-v', 'info', '-ss', String(plan.whatif.reversal.at - 1.98),
    '-i', file, '-t', '1.96', '-vn', '-af', 'volumedetect', '-f', 'null', '-'], native)
  const maximum = /max_volume:\s*(-?[\d.]+) dB/u.exec(quiet.stderr)
  return { integratedLufs: measured.input_i, truePeakDbtp: measured.input_tp,
    silence: Boolean(maximum && Number(maximum[1]) <= -60) }
}
