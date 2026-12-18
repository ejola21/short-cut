import { execFile } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createNativeTools } from '../../apps/desktop/src/main/engine/native-tools.ts'
import { nativePaths } from '../../apps/desktop/src/main/engine/paths.ts'
import { startEngine } from '../../apps/desktop/src/main/engine/service.ts'
import { renderCardPages } from '../../apps/desktop/src/main/engine/render/frame-worker.ts'
import { groups } from '../motion/copy.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const [mode, folder] = process.argv.slice(2)
const whatifOnly = mode === '--whatif-stills'
if (mode && !(whatifOnly && !folder) && (!['--preset-stills', '--motion-review'].includes(mode) || !folder || process.argv.length !== 4)) {
  throw new Error('사용법: pnpm build:previews [--whatif-stills | --preset-stills <저장 폴더> | --motion-review <저장 폴더>]')
}
const presetFolder = mode === '--preset-stills' ? folder : undefined
const motionFolder = mode === '--motion-review' ? folder : undefined
const appPath = join(root, 'apps/desktop')
const sceneDirectory = join(root, 'packages/scenes/dist')
const catalogPath = join(sceneDirectory, 'catalog.json')
const catalog = JSON.parse(await readFile(catalogPath, 'utf8'))
const electron = createRequire(join(appPath, 'package.json'))('electron')
const dataDirectory = await mkdtemp(join(tmpdir(), 'shortcut-scene-previews-'))
const output = join(dataDirectory, 'previews')
const manifest = []
let engine

try {
  const signal = AbortSignal.timeout(20 * 60_000)
  const tools = createNativeTools(nativePaths(dataDirectory, root))
  const ctx = { cwd: dataDirectory, signal, trackChild: () => () => {},
    log: { info() {}, error(message) { console.error(message) } } }
  await mkdir(output)
  engine = await startEngine({ dataDirectory, engineVersion: 'scene-previews', resourcesDirectory: root,
    rendering: { catalog, outputDir: join(dataDirectory, 'results'), sceneDirectory,
      soundDirectory: join(root, 'packages/sounds'), worker: { executable: electron, appPath } } })
  const info = JSON.parse(await readFile(join(dataDirectory, 'engine.json'), 'utf8'))

  async function request(route, body) {
    const result = await fetch(`http://127.0.0.1:${info.port}/v1/${route}`, {
      signal,
      headers: { authorization: `Bearer ${info.token}`, 'content-type': 'application/json' },
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    })
    const json = await result.json()
    if (!result.ok) throw new Error(JSON.stringify(json))
    return json
  }

  const project = await request('projects', { kind: 'reel' })
  const analysis = join(dataDirectory, 'projects', project.id, 'analysis')
  await mkdir(analysis, { recursive: true })
  const reelScenes = catalog.scenes.filter(({ kind, id, presets }) => (!whatifOnly || (kind === 'three' && id !== 'three.alien-seoul')) && kind !== 'card' && (!presetFolder || presets?.length))
  // Keep the shared analysis and ordinary previews at their original length.
  const duration = Math.max(0, ...reelScenes.filter(({ kind }) => kind !== 'three').map(({ sample }) => sample.source.durationSec))
  const fps = 30
  if (duration > 0) {
    const grid = 'drawgrid=w=45:h=45:t=1:c=0x354451'
    const figure = 'drawbox=x=177:y=339:w=99:h=108:c=0x8B675B:t=fill,drawbox=x=128:y=447:w=197:h=215:c=0x546D7D:t=fill'
    const colorSource = `color=c=0x24313D:s=540x960:r=${fps}:d=${duration}`
    await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i',
      `${colorSource},${grid},drawbox=x=26:y=250:w=94:h=22:c=0xFFB98B:t=fill,drawbox=x=387:y=620:w=115:h=28:c=0x47A69E:t=fill,${figure}[base];color=c=0xE8AD6B:s=32x32:r=${fps}:d=${duration}[mark];[base][mark]overlay=x=20+50*t:y=840:eval=frame`,
      '-c:v', 'mpeg4', '-q:v', '3', join(analysis, 'cut.mp4')], ctx)
    await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i',
      `color=black:s=540x960:r=${fps}:d=${duration},drawbox=x=177:y=339:w=99:h=108:c=white:t=fill,drawbox=x=128:y=447:w=197:h=215:c=white:t=fill`,
      '-pix_fmt', 'gray', '-c:v', 'ffv1', join(analysis, 'mask.mkv')], ctx)
    const track = { schemaVersion: 1, analysisWidth: 540, fps,
      frames: Array.from({ length: Math.ceil(duration * fps) }, (_, frame) => ({ t: frame / fps,
        face: { cx: 0.42, cy: 0.41, w: 0.18, h: 0.11, score: 1 } })) }
    const phrase = (start, language, words, step) => ({
      id: language, start, end: start + words.length * step, language, text: words.join(' '),
      words: words.map((text, index) => ({ text, start: start + index * step, end: start + (index + 1) * step, p: 1 })),
    })
    const transcript = { schemaVersion: 1, language: 'ko', model: 'medium', durationSec: duration, segments: [
      phrase(0.15, 'en', ['Practice', 'a', 'little', 'every', 'day.'], 0.24),
      phrase(1.45, 'ko', ['매일', '조금씩', '연습해요.'], 0.22),
    ] }
    await Promise.all([
      writeFile(join(analysis, 'track.json'), JSON.stringify(track)),
      writeFile(join(analysis, 'transcript.json'), JSON.stringify(transcript)),
    ])
  }

  async function renderJob(projectId, type, input, label) {
    const { id } = await request('jobs', { projectId, type, input })
    let current
    do {
      await delay(100, undefined, { signal })
      current = await request(`jobs/${id}`)
    } while (current.status === 'working')
    const unexpected = current.warnings?.filter((message) => !message.startsWith('얼굴이 커서 ') && message !== '사람 뒤 글자를 둘 자리가 없어 앞에 표시했어요') ?? []
    if (current.status !== 'completed' || unexpected.length) {
      throw new Error(`장면 미리보기를 확인해 주세요. ${label} ${JSON.stringify(current.error ?? unexpected)}`)
    }
    return current.artifacts
  }

  async function preview(scene, input, preset) {
    const sample = scene.sample
    let items = preset ? sample.items.map((item) => item.sceneId === scene.id
      ? { ...item, ...(preset.options?.speed === 'fast' && { end: Math.min(item.end, item.start + 1.5) }),
        ...(preset.layer && item.params.part !== 'front' && { layer: preset.layer, behindMask: preset.behindMask }),
        params: { ...(preset.options ?? preset.params), ...(item.params.part && { part: item.params.part }) },
        presetId: preset.id } : item) : sample.items
    if (whatifOnly) items = items.map(item => {
      const { counter: _counter, captions: _captions, center: _center, ...params } = item.params
      return { ...item, params }
    })
    return renderJob(project.id, 'preview',
      { ...input, plan: { ...sample, items, source: { ...sample.source, durationSec: scene.kind === 'three' ? sample.source.durationSec : duration } } }, scene.id)
  }

  if (folder) await mkdir(folder, { recursive: true })
  for (const scene of reelScenes) {
    signal.throwIfAborted()
    for (const preset of scene.presets ?? []) {
      const { end } = scene.sample.items.find(({ sceneId }) => sceneId === scene.id)
      const time = preset.options?.speed === 'fast' ? Math.min(scene.sampleAt, 1.4) : presetFolder ? (Math.ceil(end * fps) - 1) / fps : scene.sampleAt
      const [frame] = await preview(scene, { mode: 'stills', width: presetFolder ? 1080 : 270, times: [time] }, preset)
      const still = `${scene.id}.${preset.id}.png`
      await cp(frame.path, join(presetFolder ?? output, still))
      preset.still = `_previews/${still}`
      console.log(`미리보기 렌더 완료: ${scene.id} ${preset.id}`)
    }
    if (presetFolder) continue
    if (whatifOnly || scene.kind === 'three') {
      const [frame] = await preview(scene, { mode: 'stills', width: 360, times: [scene.sampleAt] })
      const still = `${scene.directory}/preview.png`
      await cp(frame.path, join(sceneDirectory, still))
      await cp(frame.path, join(root, 'packages/scenes', still))
      scene.preview = { still }
      console.log(`장소 미리보기 완료: ${scene.name}`)
      continue
    }
    const still = `${scene.id}.png`
    if (scene.category === 'motion') {
      const [frame] = await preview(scene, { mode: 'stills', width: 360, times: [scene.sampleAt] })
      await cp(frame.path, join(output, still))
      manifest.push({ id: scene.legacyId, still, group: scene.group, name: scene.name })
      scene.preview = { still: `_previews/${still}` }
      console.log(`미리보기 렌더 완료: ${scene.id}`)
      continue
    }
    const artifacts = await preview(scene, { mode: 'video', width: 540 })
    const video = artifacts.find(({ kind }) => kind === 'video').path
    const frames = join(dataDirectory, scene.id)
    await mkdir(frames)
    await tools.ffmpeg(['-y', '-v', 'error', '-i', video, '-vf',
      `select=eq(n\\,${Math.floor(scene.sampleAt * 15 + 1e-7)})`, '-frames:v', '1', '-update', '1', join(output, still)], ctx)
    const start = Math.max(0, Math.min(scene.sampleAt - 0.5, scene.sample.source.durationSec - 1))
    await tools.ffmpeg(['-y', '-v', 'error', '-ss', String(start), '-i', video,
      '-vf', 'fps=6', '-frames:v', '6', join(frames, '%02d.png')], ctx)
    manifest.push({ id: scene.id, still, frames })
    scene.preview = { still: `_previews/${still}`, motion: `_previews/${scene.id}.webp` }
    console.log(`미리보기 렌더 완료: ${scene.id}`)
  }
  if (whatifOnly) {
    await writeFile(catalogPath + '.part', JSON.stringify(catalog, null, 2) + '\n')
    await rename(catalogPath + '.part', catalogPath)
  }
  if (!presetFolder && !whatifOnly) {
    const manifestPath = join(dataDirectory, 'webp.json')
    const sheets = groups.map((group, index) => ({ group, file: `motion-${String(index + 1).padStart(2, '0')}.png` }))
    const cardPreviews = (catalog.templates ?? []).map((template) => {
      const name = template.id + '.png'
      template.thumbnail = '_previews/' + name
      return { name, deck: template.deck, index: 0, file: join(dataDirectory, name) }
    })
    if (cardPreviews.length) await renderCardPages({ executable: electron, appPath },
      { jobDir: dataDirectory, signal, trackChild: ctx.trackChild, warn: (warnings) => {
        if (warnings.length) throw new Error(warnings.join('\n'))
      } }, cardPreviews)
    await writeFile(manifestPath, JSON.stringify({ output, entries: manifest, sheets,
      cardPreviews: cardPreviews.map(({ name, file }) => ({ name, file })) }))
    await promisify(execFile)(electron, [join(import.meta.dirname, 'make-webp.cjs'), manifestPath], {
      signal, timeout: 120_000,
    })

    const destination = join(sceneDirectory, '_previews')
    await rm(destination, { force: true, recursive: true })
    await cp(output, destination, { recursive: true })
    await writeFile(catalogPath + '.part', JSON.stringify(catalog, null, 2) + '\n')
    await rename(catalogPath + '.part', catalogPath)
    const sizes = await Promise.all(manifest.map(async ({ id, still }) => ({
      png: (await stat(join(output, still))).size,
      webp: id.startsWith('M') ? 0 : (await stat(join(output, `${id}.webp`))).size,
    })))
    console.log(`정지 PNG ${sizes.reduce((sum, item) => sum + item.png, 0)} 바이트, 움직이는 WebP ${sizes.reduce((sum, item) => sum + item.webp, 0)} 바이트`)
    console.log(`모아보기: ${join(destination, 'contact.png')}`)

    if (motionFolder) {
      for (const { group, file } of sheets) await cp(join(output, file), join(motionFolder, group + '.png'))
      const selected = ['M01', 'M09', 'M02', 'M25', 'M29', 'M34', 'M41', 'M45', 'M53', 'M100']
      const length = 2.5
      const sampleDuration = selected.length * length
      const sample = await request('projects', { kind: 'reel' })
      const sampleAnalysis = join(dataDirectory, 'projects', sample.id, 'analysis')
      await mkdir(sampleAnalysis, { recursive: true })
      await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=black:s=540x960:r=${fps}:d=${sampleDuration}`,
        '-c:v', 'mpeg4', join(sampleAnalysis, 'cut.mp4')], ctx)
      const items = selected.map((legacyId, index) => {
        const scene = reelScenes.find((entry) => entry.legacyId === legacyId)
        if (!scene) throw new Error(`견본 장면을 확인해 주세요. ${legacyId}`)
        return { ...scene.sample.items[0], id: `sample-${index + 1}`, start: index * length, end: (index + 1) * length }
      })
      const plan = { ...reelScenes.find(({ legacyId }) => legacyId === 'M01').sample, items,
        source: { kind: 'analysis', path: 'cut.mp4', durationSec: sampleDuration }, output: { width: 1080, height: 1920, fps } }
      const [video] = await renderJob(sample.id, 'render', { plan, outputName: 'motion-sample' }, '모션 그래픽 견본')
      await cp(video.path, join(motionFolder, '모션 그래픽 견본.mp4'))
    }
  }
} finally {
  await engine?.stop()
  await rm(dataDirectory, { recursive: true, force: true })
}
