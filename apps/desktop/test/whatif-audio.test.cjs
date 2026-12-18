const assert = require('node:assert/strict')
const { test } = require('node:test')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { mkdtemp, rm, access, writeFile } = require('node:fs/promises')
const { join, resolve } = require('node:path')
const { tmpdir } = require('node:os')
const { finishWhatifAudio, whatifPeakLimiter } = require('../src/main/engine/render/whatif-audio.ts')
const { expandWhatif, whatifByRules } = require('../src/main/engine/compose/whatif.ts')

test('LGPL FFmpeg의 실제 AAC 출력이 음량·트루 피크·반전 무음 기준을 지킨다', { timeout: 60_000 }, async t => {
  const binary = resolve(__dirname, '../../../native/darwin-arm64/ffmpeg')
  try { await access(binary) } catch { return t.skip('동봉 macOS FFmpeg가 필요함') }
  const run = args => promisify(execFile)(binary, args, { timeout: 30_000, signal: t.signal, maxBuffer: 8 * 1024 * 1024 })
  const license = await run(['-hide_banner', '-L'])
  assert.match(license.stdout + license.stderr, /GNU Lesser General Public\s+License/u)
  const filters = await run(['-hide_banner', '-filters'])
  for (const filter of ['alimiter', 'aresample', 'loudnorm', 'silencedetect']) assert.ok(filters.stdout.includes(filter), filter)
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-peak-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const file = join(directory, 'mix.mp4')
  // Sustained ambience with sharp periodic transients stresses normalization and AAC overshoot.
  await run(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=64x64:r=30:d=60',
    '-f', 'lavfi', '-i', 'aevalsrc=0.08*sin(2*PI*440*t)+0.8*sin(2*PI*9000*t)*lt(mod(t\\,2)\\,0.005):s=48000:d=60',
    '-c:v', 'mpeg4', '-c:a', 'aac', '-ac', '2', '-shortest', file])
  const plan = expandWhatif(whatifByRules({ question: '만약 나만 남았다면?', firstSet: 'three.gwanghwamun', seconds: 60 }), 60)
  const checks = await finishWhatifAudio({ ffmpeg: run }, { jobDir: directory }, file, plan)
  assert.ok(checks.truePeakDbtp <= -1, JSON.stringify(checks))
  assert.ok(Math.abs(checks.integratedLufs + 14) <= 1, JSON.stringify(checks))
  assert.equal(checks.silence, true, JSON.stringify(checks))
  t.diagnostic(JSON.stringify(checks))
})

const { compositeGraph } = require('../src/main/engine/render/composite.ts')
const { buildEffectBus, collectSoundCues, effectAudioMix } = require('../src/main/engine/render/sound-effects.ts')

test('실제 프리뷰 그래프의 whatif·일반 릴스 소리가 계획 길이에 끝난다', { timeout: 180_000 }, async t => {
  const binary = resolve(__dirname, '../../../native/darwin-arm64/ffmpeg')
  const probe = resolve(__dirname, '../../../native/darwin-arm64/ffprobe')
  try { await access(binary); await access(probe) } catch { return t.skip('동봉 macOS FFmpeg·ffprobe가 필요함') }
  const run = promisify(execFile)
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-audio-end-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const story = expandWhatif(whatifByRules({ question: '만약 나만 남았다면?', firstSet: 'three.gwanghwamun', seconds: 60 }), 60)
  for (const [name, duration, originalDuration, fullLevel] of [
    ['whatif-short-original', 60, 1, true],
    ['whatif-no-original', 60, 0, true],
    ['reel-short-original', 6, 1, false],
    ['reel-long-original', 6, 9, false],
    ['reel-no-original', 6, 0, false],
  ]) {
    await t.test(name, { timeout: duration * 3000 }, async () => {
      const plan = structuredClone(story)
      plan.output = { ...plan.output, width: 64, height: 64, fps: 15 }
      if (!fullLevel) plan.source = { kind: 'graphic', durationSec: duration }
      const cues = fullLevel ? collectSoundCues(plan, { scenes: [] }, duration)
        : [{ time: .5, sound: 'cue', gain: 1 }, { time: duration - .1, sound: 'cue', gain: 1 }]
      const bus = buildEffectBus(cues, 2, duration, fullLevel)
      const graph = [
        compositeGraph({ setup: { plan }, crops: [], count: duration * 15, fps: 15 }, false, false),
        ...bus.filters, effectAudioMix(duration, originalDuration > 0),
      ].join(';')
      assert.doesNotMatch(graph, /apad(?:[,;[]|$)/u)
      if (!fullLevel) assert.match(graph, /alimiter=limit=0.0625:level=0:level_out=0.64:attack=0.5:release=15:latency=1/u)
      const filter = join(directory, name + '.filter')
      await writeFile(filter, graph)
      const output = join(directory, name + '.mp4')
      const source = `color=black:s=64x64:r=15:d=${duration}[out0]` +
        (originalDuration ? `;sine=frequency=440:sample_rate=48000:duration=${originalDuration}[out1]` : '')
      const started = performance.now()
      // Deliberately omit output -t/-shortest: the generated audio must end on its own.
      await run(binary, ['-nostdin', '-y', '-v', 'error', '-filter_complex_threads', '2',
        '-f', 'lavfi', '-i', source,
        '-f', 'lavfi', '-i', `color=black@0:s=64x64:r=15:d=${duration},format=rgba`,
        ...bus.inputs.flatMap(() => ['-f', 'lavfi', '-i', 'sine=frequency=9000:sample_rate=48000:duration=0.25']),
        '-/filter_complex', filter, '-map', '[video]', '-map', '[audio]',
        '-c:v', 'mpeg4', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', output],
      { timeout: duration * 3000, signal: t.signal, maxBuffer: 8 * 1024 * 1024 })
      const elapsed = (performance.now() - started) / 1000
      assert.ok(elapsed < duration * 3, `render took ${elapsed}s`)
      const result = await run(probe, ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,duration', '-of', 'json', output])
      const metadata = JSON.parse(result.stdout)
      for (const stream of [...metadata.streams, metadata.format]) {
        assert.ok(Math.abs(Number(stream.duration) - duration) <= .1, JSON.stringify(metadata))
      }
      if (!fullLevel && originalDuration > 0) {
        const legacy = [
          ...bus.filters.map(part => part.replace(`apad=whole_dur=${duration}`, 'apad').replace(`,atrim=duration=${duration}[scFX]`, '[scFX]')),
          '[0:a:0]aresample=48000,aformat=channel_layouts=stereo,apad[scOriginal];[scOriginal][scFX]amix=inputs=2:normalize=0[audio]',
        ].join(';')
        const current = [...bus.filters, effectAudioMix(duration, true)].join(';')
        // Trim only the comparison output so the legacy infinite bus can terminate.
        const pcm = async audioGraph => (await run(binary, ['-nostdin', '-v', 'error',
          '-f', 'lavfi', '-i', `sine=frequency=440:sample_rate=48000:duration=${originalDuration}`,
          '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo:d=0.1',
          ...bus.inputs.flatMap(() => ['-f', 'lavfi', '-i', 'sine=frequency=9000:sample_rate=48000:duration=0.25']),
          '-filter_complex', audioGraph.replace('[audio]', `,atrim=duration=${duration}[audio]`), '-map', '[audio]', '-t', String(duration),
          '-c:a', 'pcm_f32le', '-f', 'f32le', '-'],
        { encoding: 'buffer', timeout: duration * 3000, signal: t.signal, maxBuffer: 8 * 1024 * 1024 })).stdout
        const actual = await pcm(current), expected = await pcm(legacy)
        assert.equal(actual.length, expected.length)
        let maximumError = 0
        for (let offset = 0; offset < actual.length; offset += 4) {
          maximumError = Math.max(maximumError, Math.abs(actual.readFloatLE(offset) - expected.readFloatLE(offset)))
        }
        t.diagnostic(`${name}: maximum PCM difference from HEAD = ${maximumError}`)
        assert.equal(maximumError, 0, 'normal reel PCM must match HEAD audio')
      }
      t.diagnostic(`${name}: ${elapsed.toFixed(3)}s for ${duration}s; output ${metadata.format.duration}s`)
    })
  }
})

test('96kHz와 192kHz 제한기의 처리 비용을 실제 FFmpeg로 비교한다', { timeout: 60_000 }, async t => {
  const binary = resolve(__dirname, '../../../native/darwin-arm64/ffmpeg')
  try { await access(binary) } catch { return t.skip('동봉 macOS FFmpeg가 필요함') }
  for (const rate of [96000, 192000]) {
    const started = performance.now()
    await promisify(execFile)(binary, ['-nostdin', '-v', 'error', '-f', 'lavfi',
      '-i', 'sine=frequency=9000:sample_rate=48000:duration=60',
      '-af', whatifPeakLimiter.replace('aresample=96000', `aresample=${rate}`), '-f', 'null', '-'],
    { timeout: 30_000, signal: t.signal })
    t.diagnostic(`${rate}Hz limiter, 60s audio: ${((performance.now() - started) / 1000).toFixed(3)}s`)
  }
})
