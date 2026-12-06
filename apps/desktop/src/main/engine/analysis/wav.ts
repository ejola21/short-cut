import { open, writeFile } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { analysisParams } from './cut-params.ts'

export const sampleRate = 16000
const sampleBytes = 2
const samplesPerWindow = sampleRate * analysisParams.rmsWindowSec

async function read(file: FileHandle, position: number, length: number) {
  const bytes = Buffer.alloc(length)
  let offset = 0
  while (offset < length) {
    const { bytesRead } = await file.read(bytes, offset, length - offset, position + offset)
    if (!bytesRead) throw new Error('오디오 파일이 중간에 끝났습니다.')
    offset += bytesRead
  }
  return bytes
}

async function pcmLayout(file: FileHandle) {
  const header = await read(file, 0, 12)
  if (header.toString('ascii', 0, 4) !== 'RIFF' || header.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('WAV 오디오 형식이 올바르지 않습니다.')
  }
  const { size } = await file.stat()
  let validFormat = false
  for (let offset = 12; offset + 8 <= size;) {
    const chunk = await read(file, offset, 8)
    const type = chunk.toString('ascii', 0, 4)
    const length = chunk.readUInt32LE(4)
    const position = offset + 8
    if (position + length > size) break
    if (type === 'fmt ' && length >= 16) {
      const format = await read(file, position, 16)
      validFormat = format.readUInt16LE(0) === 1 && format.readUInt16LE(2) === 1 &&
        format.readUInt32LE(4) === sampleRate && format.readUInt16LE(14) === 16
    }
    if (type === 'data' && validFormat && length % sampleBytes === 0) {
      return { position, samples: length / sampleBytes }
    }
    offset = position + length + (length % 2)
  }
  throw new Error('16 kHz 모노 PCM 오디오를 읽을 수 없습니다.')
}

export async function withPcm<T>(path: string, use: (pcm: {
  samples: number
  readSamples(start: number, end: number): Promise<Buffer>
}) => Promise<T>) {
  const file = await open(path, 'r')
  try {
    const { position, samples } = await pcmLayout(file)
    return await use({
      samples,
      readSamples: (start, end) => read(file, position + start * sampleBytes, (end - start) * sampleBytes),
    })
  } finally {
    await file.close()
  }
}

type Pcm = Parameters<Parameters<typeof withPcm>[1]>[0]

export async function rmsCurve(pcm: Pcm, signal: AbortSignal) {
  const rms: number[] = []
  const batchSamples = samplesPerWindow * 100
  for (let offset = 0; offset < pcm.samples; offset += batchSamples) {
    signal.throwIfAborted()
    const data = await pcm.readSamples(offset, Math.min(offset + batchSamples, pcm.samples))
    for (let window = 0; window < data.length; window += samplesPerWindow * sampleBytes) {
      const end = Math.min(window + samplesPerWindow * sampleBytes, data.length)
      let sum = 0
      for (let sample = window; sample < end; sample += sampleBytes) {
        sum += (data.readInt16LE(sample) / 32768) ** 2
      }
      rms.push(Math.sqrt(sum / ((end - window) / sampleBytes)))
    }
  }
  return rms
}

export async function writePcm(path: string, data: Buffer) {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate * sampleBytes, 28)
  header.writeUInt16LE(sampleBytes, 32)
  header.writeUInt16LE(sampleBytes * 8, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  await writeFile(path, Buffer.concat([header, data]))
}
