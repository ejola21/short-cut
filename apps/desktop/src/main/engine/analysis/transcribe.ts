import { readFile, writeFile } from 'node:fs/promises'
import type { Transcript, TranscriptSegment, TranscriptWord } from '@short-cut/schema'
import { ApiError } from '../errors.ts'
import type { JobContext } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { isAsciiPath, isReadableFile } from '../paths.ts'
import type { enginePaths, WhisperModel } from '../paths.ts'
import type { Span } from './audio.ts'
import { analysisParams, whisperSignoffs } from './cut-params.ts'
import { rmsCurve, sampleRate, withPcm, writePcm } from './wav.ts'

const maxChunkSamples = analysisParams.chunkMaxSec * sampleRate
type Chunk = { start: number; end: number }

export function chunkAudio(samples: number, silences: Span[]): Chunk[] {
  const chunks: Chunk[] = []
  let start = 0
  function append(end: number) {
    while (start < end) {
      const next = Math.min(end, start + maxChunkSamples)
      chunks.push({ start, end: next })
      start = next
    }
  }
  for (const span of silences) {
    if (span.end - span.start + 1 / sampleRate < analysisParams.silenceMinSec) continue
    append(Math.min(samples, Math.round((span.start + span.end) / 2 * sampleRate)))
  }
  append(samples)
  let silence = 0
  return chunks.filter((chunk) => {
    while (silence < silences.length && Math.round(silences[silence].end * sampleRate) <= chunk.start) silence++
    const span = silences[silence]
    return !span || chunk.start < Math.round(span.start * sampleRate) || chunk.end > Math.round(span.end * sampleRate)
  })
}

type WhisperOutput = {
  transcription: {
    text: string
    offsets: { from: number; to: number }
    tokens: { text: string; p: number }[]
  }[]
}

export function parseWhisper(data: WhisperOutput, chunk: Chunk, id: string): TranscriptSegment | undefined {
  // v1.9.6의 -ml 1 -sow 출력에서는 각 조각 내부의 JSON 항목이 단어 단위다.
  const words: TranscriptWord[] = []
  const originalTime = (milliseconds: number) =>
    Math.min(chunk.end / sampleRate, (chunk.start + Math.max(0, milliseconds) * sampleRate / 1000) / sampleRate)
  for (const entry of data.transcription) {
    const text = entry.text.trim()
    if (!text) continue
    const tokens = entry.tokens.filter((token) => !/^\[_.*\]$/.test(token.text) && token.text.trim())
    const start = originalTime(entry.offsets.from)
    const end = Math.max(start, originalTime(entry.offsets.to))
    const p = tokens.length ? tokens.reduce((sum, token) => sum + token.p, 0) / tokens.length : 0
    words.push({ start, end, text, p })
  }
  if (!words.length) return
  return {
    id, start: words[0].start, end: words[words.length - 1].end,
    text: data.transcription.map((entry) => entry.text).join('').trim(),
    words,
  }
}

function quietThreshold(rms: number[]) {
  const { quietPercentile, quietMarginDb } = analysisParams
  const sorted = rms.slice().sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length * quietPercentile)] * 10 ** (quietMarginDb / 20)
}

export function correctWordEnds(transcript: Transcript, rms: number[], threshold = quietThreshold(rms)): Transcript {
  if (!rms.length) return transcript
  const { rmsWindowSec, minCorrectedWordSec } = analysisParams
  const words = transcript.segments.flatMap((segment) => segment.words)
  const corrected = words.map((word, index) => {
    const limit = words[index + 1]?.start ?? transcript.durationSec
    const minimum = Math.ceil((word.start - 1e-9) / rmsWindowSec)
    const last = Math.min(rms.length - 1, Math.ceil(limit / rmsWindowSec) - 1)
    for (let window = last; window >= minimum; window--) {
      const end = Math.min((window + 1) * rmsWindowSec, transcript.durationSec)
      if (end > limit + 1e-9) continue
      if (end - word.start + 1e-9 < minCorrectedWordSec) break
      if (rms[window] > threshold) return { ...word, end }
    }
    return word
  })
  let offset = 0
  return {
    ...transcript,
    segments: transcript.segments.map((segment) => {
      const words = corrected.slice(offset, offset + segment.words.length)
      offset += words.length
      return { ...segment, words, end: words[words.length - 1]?.end ?? segment.end }
    }),
  }
}

export function cleanTranscript(raw: Transcript, rms: number[]): Transcript {
  if (!rms.length) return raw
  const { rmsWindowSec, quietWordRatio, quietWordProbability, signoffProbability, signoffTailSec } = analysisParams
  const threshold = quietThreshold(rms)
  const corrected = correctWordEnds(raw, rms, threshold)
  const firstVoice = rms.findIndex((value) => value > threshold)
  let lastVoice = rms.length - 1
  while (lastVoice >= 0 && rms[lastVoice] <= threshold) lastVoice--
  const lastVoiceEnd = (lastVoice + 1) * rmsWindowSec

  function dropQuietWord({ start, end, p }: TranscriptWord) {
    const insideSpeech = firstVoice >= 0 && end > firstVoice * rmsWindowSec && start < lastVoiceEnd
    if (end <= start || (insideSpeech && p >= quietWordProbability)) return false
    let quiet = 0
    const last = Math.min(rms.length, Math.ceil(end / rmsWindowSec))
    for (let index = Math.floor(start / rmsWindowSec); index < last; index++) {
      if (rms[index] <= threshold) {
        quiet += Math.min(end, (index + 1) * rmsWindowSec) - Math.max(start, index * rmsWindowSec)
      }
    }
    return quiet + 1e-9 >= (end - start) * quietWordRatio
  }

  const segments = corrected.segments.flatMap((segment, index) => {
    const original = raw.segments[index]
    const normalized = original.text.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const probability = original.words.reduce((sum, word) => sum + word.p, 0) / original.words.length
    if (whisperSignoffs.some((pattern) => pattern.test(normalized)) &&
        (probability < signoffProbability || original.start >= raw.durationSec - signoffTailSec || original.start >= lastVoiceEnd)) return []
    const words = segment.words.filter((_, wordIndex) => !dropQuietWord(original.words[wordIndex]))
    if (!words.length) return []
    if (words.length === segment.words.length) return [segment]
    return [{ ...segment, words, start: words[0].start, end: words.at(-1)!.end, text: words.map(({ text }) => text).join(' ') }]
  })
  return { ...corrected, segments }
}

export async function transcribeAudio(
  tools: NativeTools,
  paths: ReturnType<typeof enginePaths>,
  { job, jobDir, signal, log, trackChild }: JobContext<unknown>,
  audio: string,
  silences: Span[],
  model: WhisperModel,
  modelPath: string,
  target: string,
  progress: (fraction: number) => void,
) {
  if (!isAsciiPath(modelPath) || !await isReadableFile(modelPath)) {
    throw new ApiError(503, 'runtime_missing', '받아쓰기 모델을 내려받아 주세요.', true)
  }
  const transcript = await withPcm(audio, async (pcm) => {
    const chunks = chunkAudio(pcm.samples, silences)
    const segments: TranscriptSegment[] = []
    if (chunks.length) {
      const inputs: string[] = []
      const outputs: string[] = []
      for (const [index, chunk] of chunks.entries()) {
        signal.throwIfAborted()
        const stem = `chunk-${index}`
        await writePcm(paths.jobFile(job.projectId, job.id, `${stem}.wav`), await pcm.readSamples(chunk.start, chunk.end))
        inputs.push(`${stem}.wav`)
        outputs.push(stem)
      }
      let current = -1
      let processed = 0
      const total = chunks.reduce((sum, chunk) => sum + chunk.end - chunk.start, 0)
      await tools.whisper([
        '-m', modelPath, '-l', 'ko', '-mc', '0', '-ml', '1', '-sow', '-ojf', '-pp',
        ...inputs.flatMap((input, index) => ['-f', input, '-of', outputs[index]]),
      ], {
        cwd: jobDir, signal, log, trackChild,
        onStderrLine(line) {
          if (line.startsWith("main: processing '")) {
            const finished = chunks[current]
            current++
            if (finished) processed += finished.end - finished.start
            progress(processed / total)
          }
          const percent = /whisper_print_progress_callback: progress =\s*(\d+)%/.exec(line)
          if (percent && chunks[current]) {
            const { start, end } = chunks[current]
            progress((processed + (end - start) * Number(percent[1]) / 100) / total)
          }
        },
      })
      for (const [index, output] of outputs.entries()) {
        signal.throwIfAborted()
        const data = JSON.parse(await readFile(paths.jobFile(job.projectId, job.id, `${output}.json`), 'utf8')) as WhisperOutput
        const segment = parseWhisper(data, chunks[index], `s${segments.length}`)
        if (segment) segments.push(segment)
      }
    }
    const raw: Transcript = {
      schemaVersion: 1, language: 'ko', model, durationSec: pcm.samples / sampleRate, segments,
    }
    return segments.length ? cleanTranscript(raw, await rmsCurve(pcm, signal)) : raw
  })
  signal.throwIfAborted()
  await writeFile(target, JSON.stringify(transcript))
  return transcript
}
