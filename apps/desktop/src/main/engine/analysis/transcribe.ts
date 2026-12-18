import { readFile, writeFile } from 'node:fs/promises'
import type { Transcript, TranscriptLanguage, TranscriptSegment, TranscriptWord } from '@short-cut/schema'
import { ApiError } from '../errors.ts'
import type { JobContext } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { isAsciiPath, isReadableFile } from '../paths.ts'
import type { enginePaths, WhisperModel } from '../paths.ts'
import type { Span } from './audio.ts'
import { analysisParams, whisperSignoffs } from './cut-params.ts'
import { rmsCurve, sampleRate, withPcm, writePcm } from './wav.ts'

const maxChunkSamples = analysisParams.chunkMaxSec * sampleRate
type Chunk = { start: number; end: number; joined?: true }

export function chunkAudio(samples: number, silences: Span[], maxSamples = maxChunkSamples): Chunk[] {
  const chunks: Chunk[] = []
  let start = 0
  function append(end: number) {
    while (start < end) {
      const next = Math.min(end, start + maxSamples)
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

export function mergeShortChunks(chunks: Chunk[], silences: Span[], maxSamples = maxChunkSamples): Chunk[] {
  const minSamples = analysisParams.minChunkSec * sampleRate
  const maxGap = analysisParams.chunkMergeGapSec * sampleRate
  const silenceAtBoundary = new Map(silences.map(({ start, end }) => [
    Math.round((start + end) / 2 * sampleRate), Math.round((end - start) * sampleRate),
  ]))
  const result: Chunk[] = []
  for (let index = 0; index < chunks.length; index++) {
    let chunk = chunks[index]
    while (chunk.end - chunk.start < minSamples && chunks[index + 1]) {
      const next = chunks[index + 1]
      // 조각 경계는 침묵의 가운데다. 인접 파일의 시간 차이보다 실제 침묵 길이를 쓴다.
      const gap = Math.max(next.start - chunk.end, silenceAtBoundary.get(chunk.end) ?? 0, silenceAtBoundary.get(next.start) ?? 0)
      if (gap >= maxGap || next.end - chunk.start > maxSamples) break
      chunk = { start: chunk.start, end: next.end, joined: true }
      index++
    }
    const previous = result.at(-1)
    if (previous && chunk.end - chunk.start < minSamples && chunk.end - previous.start <= maxSamples) {
      result[result.length - 1] = { start: previous.start, end: chunk.end, joined: true }
    } else {
      result.push(chunk)
    }
  }
  return result
}

type WhisperOutput = {
  transcription: {
    text: string
    offsets: { from: number; to: number }
    tokens: { text: string; p: number }[]
  }[]
}

export function parseWhisper(data: WhisperOutput, chunk: Chunk, id: string, language: TranscriptLanguage): TranscriptSegment | undefined {
  // v1.9.6의 -ml 1 -sow 출력에서는 각 조각 내부의 JSON 항목이 단어 단위다.
  const words: TranscriptWord[] = []
  const parts: string[] = []
  const originalTime = (milliseconds: number) =>
    Math.min(chunk.end / sampleRate, (chunk.start + Math.max(0, milliseconds) * sampleRate / 1000) / sampleRate)
  for (const entry of data.transcription) {
    const text = entry.text.trim()
    if (!text || text === '[BLANK_AUDIO]') continue
    parts.push(entry.text)
    const tokens = entry.tokens.filter((token) => !/^\[_.*\]$/.test(token.text) && token.text.trim())
    const start = originalTime(entry.offsets.from)
    const end = Math.max(start, originalTime(entry.offsets.to))
    const p = tokens.length ? tokens.reduce((sum, token) => sum + token.p, 0) / tokens.length : 0
    words.push({ start, end, text, p })
  }
  if (!words.length) return
  return {
    id, language, start: words[0].start, end: words[words.length - 1].end,
    text: parts.join('').trim(),
    words,
  }
}

export function splitMergedSegment(segment: TranscriptSegment, firstIndex: number): TranscriptSegment[] {
  const result: TranscriptSegment[] = []
  let first = 0
  for (const [index, word] of segment.words.entries()) {
    if (!/[.!?。！？]["'”’」)]*$/u.test(word.text) && index + 1 < segment.words.length) continue
    if (first === 0 && index + 1 === segment.words.length) return [segment]
    const words = segment.words.slice(first, index + 1)
    result.push({
      ...segment, id: `s${firstIndex + result.length}`, start: words[0].start, end: word.end,
      text: words.map(({ text }) => text).join(' '), words,
    })
    first = index + 1
  }
  return result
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

export function collectWhisperLanguage(line: string, choices: (TranscriptLanguage | undefined)[], sourceLanguage = false) {
  const detected = /auto-detected language: ([a-z]+) \(p = /.exec(line)?.[1]
  if (detected) choices.push(detected === 'ko' || detected === 'en' || (sourceLanguage && detected === 'ja') ? detected as TranscriptLanguage : undefined)
  const pair = /^shortcut_languages: ko=([\d.]+) en=([\d.]+)/.exec(line)
  if (!sourceLanguage && pair && choices.length) choices[choices.length - 1] = Number(pair[2]) > Number(pair[1]) ? 'en' : 'ko'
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
  sourceLanguage = false,
) {
  if (!isAsciiPath(modelPath) || !await isReadableFile(modelPath)) {
    throw new ApiError(503, 'runtime_missing', '받아쓰기 모델을 내려받아 주세요.', true)
  }
  const transcript = await withPcm(audio, async (pcm) => {
    const maxSamples = sourceLanguage ? 20 * sampleRate : maxChunkSamples
    const chunks = mergeShortChunks(chunkAudio(pcm.samples, silences, maxSamples), silences, maxSamples)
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
      const native = { cwd: jobDir, signal, log, trackChild }
      const choices: (TranscriptLanguage | undefined)[] = []
      const detectionShare = 0.35
      await tools.whisper(['-m', modelPath, '-dl', ...inputs.flatMap((input) => ['-f', input])], {
        ...native,
        onStderrLine(line) {
          collectWhisperLanguage(line, choices, sourceLanguage)
          if (line.includes('auto-detected language:')) progress(detectionShare * choices.length / chunks.length)
        },
      })
      if (choices.length !== chunks.length || choices.some((language) => language === undefined)) {
        throw new ApiError(503, 'runtime_missing', sourceLanguage ? '영어·일본어·한국어 원어를 감지하지 못했어요.' : '한국어·영어를 비교할 수 있는 받아쓰기 도구를 다시 빌드해 주세요.', true)
      }

      let processed = 0
      const total = chunks.reduce((sum, chunk) => sum + chunk.end - chunk.start, 0)
      const reportDecode = (samples: number) => progress(detectionShare + (1 - detectionShare) * samples / total)
      for (const language of (sourceLanguage ? ['ko', 'en', 'ja'] : ['ko', 'en']) as TranscriptLanguage[]) {
        const indices = choices.flatMap((selected, index) => selected === language ? [index] : [])
        if (!indices.length) continue
        let current = -1
        await tools.whisper([
          '-m', modelPath, '-l', language, '-mc', '0', '-ml', '1', '-sow', '-ojf', '-pp',
          ...indices.flatMap((index) => ['-f', inputs[index], '-of', outputs[index]]),
        ], {
          ...native,
          onStderrLine(line) {
            if (line.startsWith("main: processing '")) {
              const finished = chunks[indices[current++]]
              if (finished) processed += finished.end - finished.start
              reportDecode(processed)
            }
            const percent = /whisper_print_progress_callback: progress =\s*(\d+)%/.exec(line)
            const chunk = chunks[indices[current]]
            if (percent && chunk) reportDecode(processed + (chunk.end - chunk.start) * Number(percent[1]) / 100)
          },
        })
        const last = chunks[indices[current]]
        if (last) processed += last.end - last.start
        reportDecode(processed)
      }
      for (const [index, output] of outputs.entries()) {
        signal.throwIfAborted()
        const data = JSON.parse(await readFile(paths.jobFile(job.projectId, job.id, `${output}.json`), 'utf8')) as WhisperOutput
        const segment = parseWhisper(data, chunks[index], `s${segments.length}`, choices[index]!)
        if (segment) segments.push(...(chunks[index].joined ? splitMergedSegment(segment, segments.length) : [segment]))
      }
    }
    const raw: Transcript = {
      schemaVersion: 1, language: sourceLanguage ? segments[0]?.language ?? 'en' : 'ko', model, durationSec: pcm.samples / sampleRate, segments,
    }
    return segments.length ? cleanTranscript(raw, await rmsCurve(pcm, signal)) : raw
  })
  signal.throwIfAborted()
  await writeFile(target, JSON.stringify(transcript))
  return transcript
}
