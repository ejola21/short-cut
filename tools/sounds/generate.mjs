import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'

const destination = new URL('../../packages/sounds/', import.meta.url)
const sampleRate = 48_000
const palette = {
  'whoosh-soft': { sec: 0.24, frequencies: [220, 360], sweep: 520, noise: 0.65, decay: 2 },
  'whoosh-fast': { sec: 0.16, frequencies: [480, 680], sweep: -420, noise: 0.62, decay: 3 },
  pop: { sec: 0.11, frequencies: [470, 790], sweep: -390, noise: 0.02, decay: 6 },
  ding: { sec: 0.20, frequencies: [1100, 1670], sweep: 0, noise: 0, decay: 4 },
  click: { sec: 0.055, frequencies: [820, 1400], sweep: -550, noise: 0.25, decay: 8 },
  tick: { sec: 0.08, frequencies: [1450, 2030], sweep: -310, noise: 0.08, decay: 7 },
  swipe: { sec: 0.18, frequencies: [730, 1040], sweep: -510, noise: 0.49, decay: 4 },
  'riser-short': { sec: 0.42, frequencies: [180, 350], sweep: 950, noise: 0.34, decay: 1 },
  'impact-soft': { sec: 0.20, frequencies: [140, 205], sweep: -110, noise: 0.13, decay: 5 },
  correct: { sec: 0.32, frequencies: [640, 960, 1280], sweep: 0, noise: 0, decay: 2.5, sequence: true },
  wrong: { sec: 0.28, frequencies: [440, 330, 235], sweep: -35, noise: 0.04, decay: 3, sequence: true },
  sparkle: { sec: 0.36, frequencies: [1100, 1490, 1900], sweep: 150, noise: 0.02, decay: 3, sequence: true },
}

function makeWave(spec, seed) {
  const count = Math.round(spec.sec * sampleRate)
  const wav = Buffer.alloc(44 + count * 4)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(2, 22)
  wav.writeUInt32LE(sampleRate, 24)
  wav.writeUInt32LE(sampleRate * 4, 28)
  wav.writeUInt16LE(4, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(count * 4, 40)
  let filteredNoise = 0
  for (let frame = 0; frame < count; frame++) {
    const t = frame / sampleRate
    const p = frame / count
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    filteredNoise = 0.68 * filteredNoise + 0.32 * ((seed >>> 0) / 2 ** 31 - 1)
    const edge = Math.min(1, t / 0.003, (spec.sec - t) / 0.015)
    const envelope = edge * Math.exp(-spec.decay * p) * (spec.sweep > 400 ? p : 1)
    for (let channel = 0; channel < 2; channel++) {
      const tone = spec.frequencies.reduce((mixed, frequency, index) => {
        const local = spec.sequence ? t - index * spec.sec / (spec.frequencies.length + 1) : t
        if (local < 0) return mixed
        const phase = 2 * Math.PI * ((frequency + channel * 2) * local + spec.sweep * local * local / (2 * spec.sec))
        const note = spec.sequence ? Math.min(1, local / 0.005) * Math.exp(-12 * local) : 1
        return mixed + note * Math.sin(phase)
      }, 0) / spec.frequencies.length
      const signal = envelope * 0.68 * (tone * (1 - spec.noise) + spec.noise * filteredNoise)
      wav.writeInt16LE(Math.round(signal * 32767), 44 + frame * 4 + channel * 2)
    }
  }
  return wav
}

await mkdir(destination, { recursive: true })
const sources = Object.entries(palette).map(([id, spec], index) => {
  const file = `${id}.wav`
  const seed = 42 + index
  const data = makeWave(spec, seed)
  const sha256 = createHash('sha256').update(data).digest('hex')
  return { id, file, data, entry: { url: '../../tools/sounds/generate.mjs', license: 'own', originalSha256: sha256,
    sha256, bytes: data.length, durationSec: spec.sec, seed, processing: '자체 합성, 48 kHz 스테레오 PCM 16비트 WAV 원본' } }
})
for (const { file, data } of sources) await writeFile(new URL(file, destination), data)
await writeFile(new URL('sources.json', destination),
  JSON.stringify(Object.fromEntries(sources.map(({ id, entry }) => [id, entry])), null, 2) + '\n')
