import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createNativeTools } from '../../apps/desktop/src/main/engine/native-tools.ts'
import { enginePaths, isAsciiPath, isReadableFile, nativePaths, trackingPaths } from '../../apps/desktop/src/main/engine/paths.ts'
import { renderCardPages } from '../../apps/desktop/src/main/engine/render/frame-worker.ts'
import { renderHandler } from '../../apps/desktop/src/main/engine/render/render-job.ts'
import { collectSoundCues } from '../../apps/desktop/src/main/engine/render/sound-effects.ts'
import { applySet } from '../../packages/scenes/_sets/apply.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const appPath = join(root, 'apps/desktop')
const requireApp = createRequire(join(appPath, 'package.json'))
const { ulid } = requireApp('ulid')
const sceneDirectory = join(root, 'packages/scenes/dist')
const soundDirectory = join(root, 'packages/sounds')
const library = join(homedir(), 'Movies/short-cut')
const thirdReview = join(library, '_시험용/업그레이드 3차')
const setReview = join(thirdReview, '세트/쇼트컷 세트')
const defaultClip = join(thirdReview, '세트/비교에 사용한 말하기 영상.mp4')
export const pageName = '00 먼저 보세요.html'
export const videoNames = ['모션 그래픽 100.mp4', '화면 효과 117.mp4', '세트 23.mp4', '룩 10 비교.mp4']
const groupNames = { 카메라: '카메라', 색감: '색감', 글자: '글자', 그래프: '그래프', UI: '화면 UI', 카드: '소품' }
const effectSeconds = 2.5
const output = { width: 1080, height: 1920, fps: 30 }
const aiNames = ['영어 표현', '정리 요령', '자료 배포', '성과 숫자']
const aiDescriptions = [
  '헷갈리는 영어 표현을 제목으로 꺼내고 예문은 말풍선에 넣어요.',
  '정리 순서는 번호 푯말로, 기억할 물건은 포스트잇으로 보여 줘요.',
  '자료를 받는 순서를 세 단계 그림으로 보여 줘요.',
  '성과의 변화는 고리 그래프와 큰 숫자로 보여 줘요.',
]
const lookDescriptions = [
  '어두운 바탕에 노란색으로 중요한 말을 짚어요.', '짙은 자주색에 주황색으로 힘을 줘요.',
  '밝은 분홍색에 보라색으로 부드럽게 강조해요.', '밝은 바탕에 청록색으로 짧게 강조해요.',
  '흑백에 주황색을 더해 또렷하게 보여 줘요.', '갈색과 따뜻한 노란색으로 편안한 느낌을 줘요.',
  '짙은 남색에 하늘색으로 글자를 강조해요.', '화면이 빠르게 가까워졌다 풀리고 첫 말이 크게 보여요.',
  '화면이 차분하게 또렷해지고 제목이 아래에서 올라와요.', '제목이 한 글자씩 나타나고 자막이 크림색으로 강조돼요.',
]
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'))
const numeric = (a, b) => a.number.localeCompare(b.number, 'ko', { numeric: true })
const pad = (value, length = 2) => String(value).padStart(length, '0')
const safePath = (path) => path.split('/').map(encodeURIComponent).join('/')
const assetFolder = '미리보기'
const jump = '가까운 화면 비교.mp4'
const mediaPath = (file) => `${assetFolder}/${file}`
const setGroups = {
  '댓글·자료 안내': ['S1', 'S3', 'S5', 'S7', 'S9', 'S14', 'S15', 'S20'],
  '증거·비교': ['S2', 'S4', 'S8', 'S10', 'S12', 'S16', 'S17', 'S18', 'S24'],
  '연출·강조': ['S6', 'S11', 'S13', 'S19', 'S21', 'S22'],
}

function entries(catalog, effectsMap) {
  const definitions = new Map([...effectsMap.matchAll(/^\| (R\d+) \| (.*?) \| (.*?) \|.*? \| (카메라|색감|글자|그래프|UI|카드) \| [상중하] \|/gm)]
    .map(([, number, name, description, group]) => [number, { name, description, group: groupNames[group] }]))
  const motion = []
  const effects = []
  for (const scene of catalog.scenes) {
    if (scene.category === 'motion') motion.push({ number: scene.legacyId, name: scene.name,
      description: scene.description, group: scene.group, scene })
    for (const item of [scene, ...(scene.presets ?? [])]) {
      if (!item.legacyId?.startsWith('R')) continue
      const definition = definitions.get(item.legacyId)
      assert.ok(definition, item.legacyId)
      effects.push({ ...definition, number: item.legacyId, name: item.name, description: item.description
        ?? (item === scene ? scene.description : definition.description.replaceAll('프리셋', '모양')),
      scene, preset: item === scene ? undefined : item })
    }
  }
  const sets = catalog.sets.map((set) => ({
    ...set, number: set.id, group: Object.keys(setGroups).find((group) => setGroups[group].includes(set.id)),
  }))
  let nativeTemplate = 100
  const cards = catalog.templates.map((template) => ({ ...template,
    number: template.legacyId ?? `T${++nativeTemplate}`, group: template.group ?? '쇼트컷 기본' }))
  const looks = catalog.looks.map((look, i) => ({ ...look, number: `L${pad(i + 1)}`, description: lookDescriptions[i],
    group: i < 4 ? '기본 룩' : i < 7 ? '색감' : '시작 효과' }))
  const sounds = catalog.sounds.map((sound, i) => ({ ...sound, name: sound.label, number: `음${pad(i + 1)}` }))
  const ai = aiNames.map((name, i) => ({ number: `AI${pad(i + 1)}`, name, description: aiDescriptions[i],
    group: i < 2 ? '영어·생활' : '자료·성과',
    file: `${pad(i + 1)} ${name}.mp4` }))
  for (const [list, size] of [[motion, 100], [effects, 117], [sets, 23], [looks, 10], [cards, 105], [sounds, 62], [ai, 4]]) {
    assert.equal(list.length, size)
    assert.equal(new Set(list.map(({ number }) => number)).size, size)
    assert.ok(list.every(({ group }) => group))
    list.sort(numeric)
  }
  effects.sort((a, b) => Object.values(groupNames).indexOf(a.group) - Object.values(groupNames).indexOf(b.group))
  for (const entry of [...motion, ...effects, ...sets, ...looks, ...ai]) {
    entry.still = `${entry.number}.jpg`
    entry.loop = `${entry.number}.mp4`
  }
  for (const entry of cards) {
    entry.pages = entry.deck.slides.map((_, index) => `${entry.number}-${pad(index + 1)}.jpg`)
    entry.still = entry.pages[0]
  }
  for (const entry of ai) entry.video = `${entry.number} ${entry.name}.mp4`
  const groups = { motion, effects, sets, looks, cards, sounds, ai }
  describeSounds(catalog, groups)
  return groups
}

async function galleryEntries(catalog = undefined) {
  return entries(catalog ?? await readJson(join(sceneDirectory, 'catalog.json')),
    await readFile(join(root, '_bmad-output/upgrade-plan-reelycut/effects-map.md'), 'utf8'))
}

async function writeGalleryPage(destination, groups) {
  const stage = await mkdtemp(join(destination, '.gallery-'))
  try {
    const page = join(stage, pageName)
    await writeFile(page, galleryPage(groups, jump))
    await rename(page, join(destination, pageName))
  } finally {
    await rm(stage, { recursive: true, force: true })
  }
}

async function rebuildHtml(destination) {
  const groups = await galleryEntries()
  const folder = join(destination, assetFolder)
  const files = new Set([jump])
  for (const entry of Object.values(groups).flat()) {
    for (const file of [entry.still, entry.loop, entry.video, entry.audio, ...(entry.pages ?? [])]) {
      if (file) files.add(file)
    }
  }
  const required = [...videoNames.map((file) => join(destination, file)), ...[...files].map((file) => join(folder, file))]
  const availability = await Promise.all(required.map((file) => isReadableFile(file)))
  const missing = required.filter((_, index) => !availability[index])
  if (missing.length) throw new Error(`기존 검토 자료를 확인해 주세요. 찾을 수 없는 파일: ${missing[0]} (${missing.length}개)`)
  await writeGalleryPage(destination, groups)
  console.log(join(destination, pageName))
}

function effectPlan({ scene, preset }, duration) {
  const sample = scene.sample
  const own = sample.items.find(({ sceneId }) => sceneId === scene.id)
  const scale = duration / (own.end - own.start)
  const items = sample.items.map((item) => {
    const match = scene.id === item.sceneId
    const { part } = item.params
    const params = match && preset ? { ...(preset.options ?? preset.params), ...(part && { part }) } : { ...item.params }
    if (match && preset?.legacyId === 'R110') params.emphasis = ['연습해']
    const fast = item.speed === 'fast' || params.speed === 'fast'
    const start = Math.max(0, (item.start - own.start) * scale)
    const end = Math.min(duration, (item.end - own.start) * scale, fast ? start + 2 : Infinity)
    return { ...item, start, end, params, ...(match && preset && { presetId: preset.id }) }
  }).filter(({ start, end }) => end - start >= 0.15 - 1e-9)
  return { ...sample, items, output, source: { kind: 'analysis', path: 'cut.mp4', durationSec: duration }, sfx: false }
}

function captionSample(duration) {
  const words = ['오늘은', '이렇게', '연습해', '보세요'].map((text, i) => ({
    text, start: i * 0.5 + 0.12, end: i * 0.5 + 0.52, p: 1,
  }))
  return { schemaVersion: 1, language: 'ko', model: 'medium', durationSec: duration,
    segments: [{ id: 'sample', language: 'ko', start: words[0].start, end: words.at(-1).end,
      text: words.map(({ text }) => text).join(' '), words }] }
}

async function trackClip(worker, stage, sourcePath, signal) {
  const profile = join(stage, 'tracking')
  const ready = join(profile, 'engine.json')
  const app = spawn(worker.executable, [worker.appPath, `--user-data-dir=${profile}`, '--background'],
    { stdio: ['ignore', 'ignore', 'inherit'], signal })
  const stopped = new Promise((resolve) => {
    app.once('exit', resolve)
    app.once('error', resolve)
  })
  try {
    for (let i = 0; !await isReadableFile(ready); i++) {
      if (i === 100 || app.exitCode !== null || app.signalCode !== null) throw new Error('시험 영상의 얼굴을 찾는 앱이 시작되지 않았습니다.')
      await delay(100, undefined, { signal })
    }
    const { port, token } = await readJson(ready)
    const request = async (route, body) => {
      const response = await fetch(`http://127.0.0.1:${port}/v1/${route}`, { signal,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        method: body ? 'POST' : 'GET', body: body && JSON.stringify(body) })
      const result = await response.json()
      if (!response.ok) throw new Error(JSON.stringify(result))
      return result
    }
    const project = await request('projects', { kind: 'reel', sourcePath })
    const analysis = enginePaths(profile).project(project.id).analysis
    await mkdir(analysis, { recursive: true })
    await cp(sourcePath, join(analysis, 'cut.mp4'))
    const { id } = await request('jobs', { projectId: project.id, type: 'analyze', input: { steps: ['track'] } })
    for (;;) {
      const job = await request(`jobs/${id}`)
      if (job.status === 'completed') break
      if (job.status !== 'working') throw new Error(`얼굴 찾기 실패. ${JSON.stringify(job.error)}`)
      await delay(150, undefined, { signal })
    }
    const track = await readJson(join(analysis, 'track.json'))
    assert.ok(track.frames.some(({ face }) => face), '시험 영상에서 얼굴을 찾지 못했습니다.')
    return analysis
  } finally {
    app.kill()
    await stopped
  }
}

const runFile = promisify(execFile)
async function runtimeRoot(stage) {
  const ready = async (folder) => (await Promise.all([
    nativePaths(stage, folder).executable('ffmpeg'), trackingPaths(folder).bundle, join(folder, 'apps/desktop/out/main/index.js'),
  ].map((file) => isReadableFile(file)))).every(Boolean)
  if (await ready(root)) return root
  // A linked worktree can use the offline tracker and native tools already built in the primary checkout.
  const { stdout } = await runFile('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root })
  const primary = dirname(stdout.trim())
  if (await ready(primary)) return primary
  throw new Error('먼저 데스크톱 앱, LGPL FFmpeg, 오프라인 얼굴 분석 자료를 준비해 주세요.')
}

const encode = (encoder, rate) => ['-c:v', encoder, '-b:v', rate, '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
const bannerCode = `
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
folder, font = sys.argv[1:]
for number, title in json.loads(Path(folder, 'banners.json').read_text()):
    text = number + '  ' + title
    face = ImageFont.truetype(font, 36)
    width = int(face.getlength(text)) + 34
    image = Image.new('RGBA', (width, 56))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((0, 0, width - 1, 55), radius=12, fill=(14, 20, 31, 231))
    draw.text((17, 28), text, anchor='lm', font=face, fill='white')
    image.save(Path(folder, number + '.png'))
`

async function eachLimit(items, limit, task) {
  const queue = items.entries()
  const errors = []
  await Promise.all(Array.from({ length: limit }, async () => {
    for (const [index, item] of queue) {
      try { await task(item, index) } catch (error) {
        errors.push(error)
        console.error(item.number ?? item, error)
      }
    }
  }))
  if (errors.length) throw new AggregateError(errors, '일부 검토 자료를 만들지 못했습니다.')
}

async function buildGallery(destination, input) {
  const started = performance.now()
  const stage = await mkdtemp('/tmp/shortcut-upgrade-review-')
  const paths = enginePaths(join(stage, 'engine'))
  const raw = join(stage, 'raw')
  const labeled = join(stage, 'labeled')
  const banners = join(stage, 'banners')
  const previews = join(stage, 'previews')
  const signal = AbortSignal.timeout(90 * 60_000)
  try {
    await Promise.all([raw, labeled, banners, previews].map((folder) => mkdir(folder, { recursive: true })))
    const catalog = await readJson(join(sceneDirectory, 'catalog.json'))
    const groups = await galleryEntries(catalog)
    const { motion, effects, sets, looks, cards, sounds, ai } = groups
    const worker = { executable: requireApp('electron'), appPath }
    if (!await isReadableFile(join(appPath, 'out/main/index.js'))) throw new Error('먼저 pnpm --filter @short-cut/desktop build를 실행해 주세요.')
    const runtime = await runtimeRoot(stage)
    const native = nativePaths(stage, runtime)
    const tools = createNativeTools(native)
    const context = { cwd: stage, signal, trackChild: () => () => {}, log: { info() {}, error(message) { console.error(message) } } }
    const ffmpeg = (args) => tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-filter_threads', '2',
      '-filter_complex_threads', '2', ...args], context)
    const { stdout: config } = await tools.ffmpeg(['-buildconf'], context)
    assert.doesNotMatch(config, /--enable-(gpl|nonfree)\b/, 'LGPL FFmpeg를 지정해 주세요.')
    const { stdout: encoders } = await tools.ffmpeg(['-encoders'], context)
    const encoder = ['h264_videotoolbox', 'libopenh264'].find((name) => new RegExp(`\\b${name}\\b`).test(encoders))
    assert.ok(encoder, 'VideoToolbox 또는 OpenH264가 필요합니다.')
    const titleEntries = [...motion, ...effects, ...sets, ...looks, { number: 'M-6A', name: '같은 거리' },
      { number: 'M-6B', name: '가까운 화면을 번갈아' }]
    await writeFile(join(banners, 'banners.json'), JSON.stringify(titleEntries.map(({ number, name }) => [number, name])))
    await runFile('python3', ['-c', bannerCode, banners, join(sceneDirectory, '_fonts/pretendard/Pretendard-Bold.otf')], { signal })
    const source = join(stage, 'talking.mp4')
    const normalized = join(stage, 'base.mp4')
    await cp(input, source)
    await ffmpeg(['-i', source, '-t', '6', '-vf', 'fps=30,scale=540:960:force_original_aspect_ratio=increase,crop=540:960,setsar=1',
      ...encode(encoder, '4M'), '-c:a', 'aac', '-ar', '48000', '-ac', '2', normalized])
    const analysis = await trackClip({ ...worker, appPath: join(runtime, 'apps/desktop') }, stage, normalized, signal)
    const talking = await readJson(join(analysis, 'track.json'))
    const projects = new Map()
    for (const duration of [effectSeconds, 6]) {
      assert.ok(talking.frames.length >= duration * 30, '말하기 시험 영상은 6초 이상이어야 합니다.')
      const id = ulid()
      const folder = paths.project(id).analysis
      await mkdir(folder, { recursive: true })
      const trim = ['-t', String(duration)]
      await ffmpeg(['-i', normalized, ...trim, ...encode(encoder, '4M'), '-c:a', 'aac',
        '-ar', '48000', '-ac', '2', join(folder, 'cut.mp4')])
      await ffmpeg(['-i', join(analysis, 'mask.mkv'), ...trim, '-c:v', 'copy', join(folder, 'mask.mkv')])
      await writeFile(join(folder, 'track.json'), JSON.stringify({ ...talking, frames: talking.frames.slice(0, duration * 30) }))
      await writeFile(join(folder, 'transcript.json'), JSON.stringify(captionSample(duration)))
      projects.set(duration, id)
    }
    const motionProjects = new Map()
    for (const duration of new Set(motion.map(({ scene }) => scene.sample.source.durationSec))) {
      const id = ulid()
      const folder = paths.project(id).analysis
      await mkdir(folder, { recursive: true })
      await ffmpeg(['-f', 'lavfi', '-i', `color=black:s=540x960:r=30:d=${duration}`,
        ...encode(encoder, '2M'), join(folder, 'cut.mp4')])
      motionProjects.set(duration, id)
    }
    const handler = renderHandler(paths, tools, { worker, catalog, sceneDirectory, soundDirectory, outputDir: raw })
    async function render(entry, plan, projectId = ulid()) {
      const id = ulid()
      const { directory: jobDir, artifacts } = paths.job(projectId, id)
      await mkdir(artifacts, { recursive: true })
      try {
        const result = await handler.run({ ...context, job: { id, projectId }, jobDir,
          input: { plan, outputName: entry.number }, progress() {}, warn(warnings) {
            for (const warning of warnings) console.warn(entry.number, warning)
          } })
        assert.ok(result.exportPath, entry.number)
        return result.exportPath
      } finally {
        await rm(jobDir, { recursive: true, force: true })
      }
    }
    async function still(entry, video, time) {
      await ffmpeg(['-ss', String(time), '-i', video, '-frames:v', '1', '-vf', 'scale=360:-2',
        '-update', '1', join(previews, entry.still)])
      assert.ok(await isReadableFile(join(previews, entry.still)), entry.number)
    }
    async function loop(entry, video, duration) {
      await ffmpeg(['-i', video, '-an', '-t', String(duration), '-vf', 'fps=15,scale=360:-2',
        ...encode(encoder, '700k'), join(previews, entry.loop)])
    }
    const shorts = new Map()
    async function label(entry, video, duration, extra = 'null') {
      const clip = join(labeled, `${entry.number}.mp4`)
      const padSound = '[0:a]aresample=48000,aformat=channel_layouts=stereo,apad[a]'
      const { stdout } = await tools.ffprobe(['-v', 'error', '-select_streams', 'a:0', '-show_entries',
        'stream=index', '-of', 'csv=p=0', video], context)
      const options = stdout.trim() ? { filter: `;${padSound}`, map: '[a]' } : { filter: '', map: '2:a:0' }
      await ffmpeg(['-i', video, '-i', join(banners, `${entry.number}.png`), '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
        '-filter_complex', `[0:v]${extra},fps=30,scale=1080:1920,setsar=1[v];[v][1:v]overlay=36:164[out]${options.filter}`,
        '-map', '[out]', '-map', options.map, '-t', String(duration), '-c:a', 'aac', '-b:a', '128k',
        ...encode(encoder, '6M'), clip])
      shorts.set(entry.number, clip)
      return clip
    }
    async function reel(entry, plan, duration, moment, projectId) {
      const video = await render(entry, plan, projectId)
      await still(entry, video, moment)
      await loop(entry, video, duration)
      await label(entry, video, duration)
      console.log(entry.number, entry.name)
    }
    const deckPages = []
    const cardDirectory = join(stage, 'cards')
    await mkdir(cardDirectory)
    for (const entry of cards) {
      deckPages.push(...entry.pages.map((name, index) => ({ deck: entry.deck, index,
        file: join(cardDirectory, name.replace('.jpg', '.png')), name, entry })))
    }
    async function makeCards() {
      for (let index = 0; index < deckPages.length; index += 100) {
        const batch = deckPages.slice(index, index + 100)
        await renderCardPages(worker, { ...context, jobDir: cardDirectory, warn: (warnings) => {
          if (warnings.length) console.warn(warnings.join('\n'))
        } }, batch)
        await eachLimit(batch, 3, async ({ file, name }) => {
          await ffmpeg(['-i', file, '-vf', 'scale=720:-2', '-frames:v', '1', '-q:v', '3', '-update', '1', join(previews, name)])
          await rm(file)
        })
      }
    }
    const tasks = [
      ...effects.map((entry) => ({ entry, kind: 'effect' })),
      ...motion.map((entry) => ({ entry, kind: 'motion' })),
      ...sets.map((entry) => ({ entry, kind: 'set' })),
      ...looks.map((entry) => ({ entry, kind: 'look' })),
    ]
    const results = await Promise.allSettled([makeCards(), eachLimit(tasks, 4, async ({ entry, kind }) => {
      if (kind === 'effect') {
        const plan = effectPlan(entry, effectSeconds)
        const { sample, sampleAt, id } = entry.scene
        const active = sample.items.find(({ sceneId }) => sceneId === id)
        const moment = Math.min(1.95, Math.max(0.28, effectSeconds * (sampleAt - active.start) / (active.end - active.start)))
        await reel(entry, plan, effectSeconds, moment, projects.get(effectSeconds))
      } else if (kind === 'motion') {
        const { sample, sampleAt } = entry.scene
        const duration = sample.source.durationSec
        const plan = { ...sample, output, sfx: false, source: { kind: 'analysis', path: 'cut.mp4', durationSec: duration } }
        await reel(entry, plan, duration, sampleAt, motionProjects.get(duration))
      } else if (kind === 'set' && entry.id === 'S18') {
        const duration = 6
        const plan = applySet({ schemaVersion: 1, kind: 'reel', output, seed: 0, sfx: true, items: [],
          source: { kind: 'analysis', path: 'cut.mp4', durationSec: duration } }, entry, catalog.scenes)
        await reel(entry, plan, duration, 4, projects.get(duration))
      } else if (kind === 'set') {
        const video = join(raw, `${entry.number}.mp4`)
        const files = await readdir(setReview)
        const file = files.find((name) => name.startsWith(entry.number + ' ') && name.endsWith('.mp4'))
        if (!file) throw new Error(`${entry.number} 세트 견본을 찾지 못했습니다.`)
        await cp(join(setReview, file), video)
        await still(entry, video, 2.6)
        await loop(entry, video, 10)
        await label(entry, video, 10)
      } else {
        const plan = { ...effectPlan({ scene: catalog.scenes.find(({ id }) => id === 'title.hook') }, 6),
          theme: { preset: entry.id } }
        plan.items[0].params.text = '조금씩 매일 연습해요'
        plan.items.push(...effectPlan({ scene: catalog.scenes.find(({ id }) => id === 'caption.pop') }, 6).items
          .map((item) => ({ ...item, id: 'caption', start: 0 })))
        await reel(entry, plan, 6, 1.4, projects.get(6))
      }
    })])
    const failures = results.filter(({ status }) => status === 'rejected')
    if (failures.length) throw new AggregateError(failures.map(({ reason }) => reason), '그림이나 영상 제작에 실패했습니다.')
    for (const entry of ai) {
      const inputFile = join(raw, `${entry.number}.mp4`)
      await cp(join(thirdReview, 'AI 구성', entry.file), inputFile)
      await still(entry, inputFile, 1.2)
      await cp(inputFile, join(previews, entry.video))
      await loop(entry, inputFile, 5)
    }
    const jumpA = { number: 'M-6A' }
    const jumpB = { number: 'M-6B' }
    await label(jumpA, normalized, 2.5)
    await label(jumpB, normalized, 2.5, "zoompan=z='if(lt(mod(on,30),15),1.15,1.22)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=540x960:fps=30")
    async function concat(items, file) {
      const manifest = join(stage, 'concat.txt')
      await writeFile(manifest, items.map(({ number }) => `file '${shorts.get(number)}'`).join('\n') + '\n')
      await ffmpeg(['-f', 'concat', '-safe', '0', '-i', manifest, '-c', 'copy', '-movflags', '+faststart', file])
    }
    const jumpFile = join(stage, 'jump.mp4')
    await concat([jumpA, jumpB], jumpFile)
    await cp(jumpFile, join(previews, jump))
    const stats = []
    for (const [index, list] of [motion, effects, sets, looks].entries()) {
      const file = join(stage, `video-${index}.mp4`)
      await concat(list, file)
      const { stdout } = await tools.ffprobe(['-v', 'error', '-select_streams', 'v:0', '-show_entries',
        'stream=codec_name,width,height,r_frame_rate:format=duration,size', '-of', 'json', file], context)
      const { streams: [video], format } = JSON.parse(stdout)
      assert.deepEqual(video, { codec_name: 'h264', width: 1080, height: 1920, r_frame_rate: '30/1' })
      stats.push({ name: videoNames[index], bytes: Number(format.size), seconds: Number(format.duration) })
    }
    await Promise.all(sounds.map(async (entry) => {
      const sourceDirectory = entry.group === 'reelycut' ? join(sceneDirectory, '_sfx/reelycut') : soundDirectory
      await cp(join(sourceDirectory, entry.id + '.wav'), join(previews, entry.audio))
    }))
    // Keep existing notes and publish the page last. All media tools receive ASCII paths.
    assert.ok(isAsciiPath(stage))
    await mkdir(destination, { recursive: true })
    await cp(previews, join(destination, assetFolder), { recursive: true })
    for (const [index, name] of videoNames.entries()) await cp(join(stage, `video-${index}.mp4`), join(destination, name))
    await writeGalleryPage(destination, groups)
    console.log(JSON.stringify({ destination, seconds: (performance.now() - started) / 1000, videos: stats }, null, 2))
  } finally {
    await rm(stage, { recursive: true, force: true })
  }
}

function describeSounds(catalog, { effects, motion, sets, looks, sounds }) {
  const references = [...effects, ...motion].map((entry) => ({ entry,
    plan: effectPlan(entry, Math.max(entry.scene.sample.source.durationSec, 2)) }))
  references.push(...catalog.scenes.filter(({ category, sample, legacyId, presets }) => sample && category !== 'motion'
    && !legacyId && !presets?.some((preset) => preset.legacyId)).map((scene) => ({
    entry: scene, plan: effectPlan({ scene }, scene.sample.source.durationSec),
  })))
  references.push(...sets.map((entry) => ({ entry, plan: applySet({ sfx: true,
    source: { durationSec: entry.baseDurationSec }, items: [] }, entry, catalog.scenes) })))
  references.push(...looks.map((entry) => ({ entry, plan: { sfx: true, items: [], theme: { preset: entry.id } } })))
  const usage = new Map()
  for (const { entry, plan } of references) {
    const duration = plan.source?.durationSec ?? 6
    for (const { sound } of collectSoundCues({ ...plan, sfx: true }, catalog, duration, captionSample(duration))) {
      if (!usage.has(sound)) usage.set(sound, new Set())
      usage.get(sound).add(entry.number ? `${entry.number} ${entry.name}` : entry.name)
    }
  }
  for (const entry of sounds) {
    const uses = [...(usage.get(entry.id) ?? [])]
    const motionCount = uses.filter((use) => /^M\d+ /u.test(use)).length
    const namedUses = uses.filter((use) => !/^M\d+ /u.test(use))
    if (motionCount) namedUses.unshift(`모션 그래픽 ${motionCount}편의 시작`)
    entry.description = namedUses.length ? namedUses.join(' · ') : '장면에 원하는 소리로 직접 넣을 수 있어요.'
    entry.audio = `${entry.number}.wav`
  }
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const img = (file, label) => `<img src="${safePath(mediaPath(file))}" alt="${escapeHtml(label)}" loading="lazy">`
const anchor = (number, label = number) => `<a href="#${escapeHtml(number)}">${escapeHtml(label)}</a>`
const links = (...numbers) => numbers.map((number) => anchor(number)).join('·')

export function fontNotes() {
  return `<ul><li>옮겨온 카드뉴스 ${anchor('T001')}–${anchor('T100')}의 큰 제목과 순위에 검은고딕,
        배지에 프리텐다드, 쪽수와 계정 이름에 조금 덜 굵은 프리텐다드를 써요.</li>
        <li>${anchor('L06', '따뜻한 톤')} 자막과 ${anchor('L10', '또박또박')} 제목·강조 글자는 잘난체 고딕 대신 굵은 프리텐다드예요.</li>
        <li>Giants를 쓰던 ${links('R06', 'R64', 'R69', 'R74', 'R109')}의 큰 글자는 기본 룩에서 프리텐다드로,
        ${links('R62', 'R78')}의 큰 글자와 도장은 검은고딕으로 보여요.</li>
        <li>${links('R07', 'R52')} 제목은 본명조, ${links('R15', 'R16', 'R24', 'R30', 'R45')}는 프리텐다드예요.
        ${links('R03', 'R58', 'R59')}의 작은 글자는 갈무리, ${anchor('R14')}는 나눔손글씨펜이에요.</li>
        <li>ONE Mobile POP은 릴리컷에서 따로 고를 수 있던 글꼴이에요. 옮겨온 카드뉴스와 룩 6개의 기본 글꼴에는 쓰이지 않았어요.</li></ul>`
}

function itemReview(number, name) {
  return `<div class="feedback">
    <label class="check"><input type="checkbox" name="drop" aria-label="${escapeHtml(number + ' ' + name)} 빼기"> 빼기</label>
    <label>메모<textarea name="note" rows="2" placeholder="고칠 점이나 남길 이유"></textarea></label>
  </div>`
}

function itemCard(entry) {
  const { number, name, description, still, loop, audio, pages, video } = entry
  const label = escapeHtml(`${number} ${name}`)
  const image = still ? img(still, name) : ''
  const picture = loop ? `<div class="preview">${image}<video loop muted playsinline preload="none" hidden
    data-loop="${safePath(mediaPath(loop))}" aria-label="${label} 미리보기"></video>
    <button type="button" class="play" aria-pressed="false">움직임 보기</button></div>` : image
  const others = pages?.slice(1)
  const slides = others?.length ? `<details><summary>나머지 ${others.length}장 보기</summary>
    <ol class="slides">${others.map((page, i) => `<li>${img(page, `${name} ${i + 2}장`)}</li>`).join('')}</ol></details>` : ''
  return `<article class="item" id="${escapeHtml(number)}" data-title="${label}">
    ${picture}<div class="item-text"><h4><span>${escapeHtml(number)}</span> ${escapeHtml(name)}</h4>
    <p>${escapeHtml(description)}</p>
    ${audio ? `<audio controls preload="none" src="${safePath(mediaPath(audio))}" aria-label="${label} 재생"></audio>` : ''}
    ${video ? `<a class="full" href="${safePath(mediaPath(video))}">소리와 함께 전체 보기</a>` : ''}
    ${slides}${itemReview(number, name)}</div></article>`
}

function freeCopy(sets) {
  return sets.flatMap(({ number, name, items, baseDurationSec }) => items.flatMap(({ legacyId, start, end, params }) =>
    Object.values(params).filter((text) => typeof text === 'string' && /무료\s*배포/u.test(text))
      .map((text) => `<li>${anchor(number, number + ' ' + name)} ${start}–${end === 'end' ? baseDurationSec : end}초
        (${anchor(legacyId)}) <q>${escapeHtml(text.replaceAll('|', ' · '))}</q></li>`))).join('')
}

function decisions(groups, jump) {
  const deferred = [
    ['R117', '두 사람 대화 자막', '말하는 사람 쪽에 자막을 붙이는 효과예요.'],
    ['R118', '두 사람 글꼴 자막', '두 사람의 말에 서로 다른 글꼴을 쓰는 효과예요.'],
    ['S23', '두 사람 대화 세트', '두 사람의 대화 자막을 쓰는 세트예요.'],
  ]
  const decision = (number, title, body) => `<article class="decision" id="${number}" data-title="${escapeHtml(title)}">
    <h3>${escapeHtml(title)}</h3>${body}${itemReview(number, title)}</article>`
  return `<section id="decisions"><h2>결정이 필요한 것</h2>
    ${decision('M-8', '장식을 자동으로 넣을까요?', `<p>지금은 자동으로 넣지 않고 편집할 때 직접 고를 수 있어요.
      넣고 싶은 장식과 어울리는 영상이 있으면 메모에 적어 주세요.</p>
      <p>${['R95', 'R16', 'R107', 'R58', 'R59'].map((number) => {
        const entry = groups.effects.find((item) => item.number === number)
        return anchor(number, number + ' ' + entry.name)
      }).join(' · ')}</p>`)}
    ${decision('set-copy', '세트의 무료 배포 문구를 바꿀까요?', `<p>이 세트의 예시 글에 자료를 준다는 말이 남아 있어요.
      새로 넣을 문구가 있다면 세트 번호와 함께 적어 주세요.</p><ul>${freeCopy(groups.sets)}</ul>`)}
    <h3>아직 넣지 않은 화면 효과와 세트</h3>
    ${deferred.map(([number, name, description]) => decision(number, number + ' ' + name, `<p>${description}</p>`)).join('')}
    ${decision('M-6', '화면 거리를 순간적으로 바꿀까요?', `<p>5초 비교 영상에서 먼저 같은 거리를 보고, 다음에 가까운 화면 두 가지가 번갈아 나오는 모습을 볼 수 있어요.</p>
      <video class="jump" controls preload="none" src="${safePath(mediaPath(jump))}"></video>`)}
    ${decision('fonts', '바꿔 쓴 글꼴이 잘 읽히나요?', `<p>잘난체(Jalnan), Giants, ONE Mobile POP은 사용 허락을 확인하는 중이에요.</p>
      ${fontNotes()}`)}
  </section>`
}

export function galleryPage(groups, jump) {
  const sections = [
    ['motion', '모션 그래픽', 0], ['effects', '화면 효과', 1], ['sets', '세트', 2],
    ['looks', '룩', 3], ['cards', '카드뉴스 템플릿'], ['sounds', '효과음'], ['ai', 'AI 자동 구성 견본'],
  ]
  const label = (key, title) => `${title} ${groups[key].length}`
  const section = ([key, title, videoIndex]) => {
    const list = groups[key]
    const subgroups = Map.groupBy(list, ({ group }) => key === 'sounds'
      ? group === 'reelycut' ? '릴리컷에서 가져온 소리' : '쇼트컷에서 만든 소리'
      : group)
    const grid = (items) => `<div class="grid${key === 'sounds' ? ' listening' : ''}">${items.map(itemCard).join('')}</div>`
    return `<section id="${key}" data-gallery><h2>${label(key, title)}</h2>
      ${videoIndex === undefined ? '' : `<p><a class="full" href="${safePath(videoNames[videoIndex])}">영상으로 이어 보기</a></p>`}
      <div class="groups" role="group" aria-label="${title} 분류">
        <button type="button" data-filter="" aria-pressed="true">전체 ${list.length}</button>
        ${[...subgroups].map(([name, items]) => `<button type="button" data-filter="${escapeHtml(name)}" aria-pressed="false">${escapeHtml(name)} ${items.length}</button>`).join('')}
      </div>
      ${[...subgroups].map(([name, items], i) => `<div data-group="${escapeHtml(name)}">
        <h3 id="${key}-${i}">${escapeHtml(name)} <small>${items.length}</small></h3>${grid(items)}</div>`).join('')}</section>`
  }
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; media-src 'self' file:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>쇼트컷 업그레이드 검토</title>
<style>
:root{color-scheme:light;--ink:#17232d;--muted:#526471;--paper:#fbfaf7;--line:#dce1db;--link:#215645;--soft:#ecf3ee}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}
main,.toolbar-inner{max-width:1320px;margin:auto;padding-inline:clamp(16px,4vw,48px)}
header{padding-block:40px 22px}h1,h2,h3,h4,p{margin:0}h1{font-size:clamp(32px,6vw,54px);letter-spacing:-.045em;line-height:1.15}
header p{margin-top:14px;max-width:62ch;color:var(--muted)}nav,.groups{display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:18px}
a{color:var(--link);text-underline-offset:3px}nav a,.full,button{border-radius:7px}nav a{padding:5px 10px;background:var(--soft);text-decoration:none}
.toolbar{position:sticky;top:0;z-index:2;background:#fbfaf7f5;border-bottom:1px solid var(--line)}
.toolbar-inner{display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;padding-block:9px}
button{cursor:pointer;font:inherit;font-weight:650;border:1px solid var(--link);background:var(--link);color:white;padding:6px 10px}
.groups button{background:var(--soft);color:var(--ink);border-color:var(--line)}
.groups button[aria-pressed="true"]{background:#c5ff38;color:#000;border-color:#c5ff38}
.toolbar span{color:var(--muted);font-size:14px}section,article,[id]{scroll-margin-top:100px}section{margin-bottom:48px}
#decisions{margin-top:28px}h2{font-size:28px;letter-spacing:-.03em;margin-bottom:12px}
h3{font-size:20px;margin:18px 0 10px}h3 small{font-size:14px;color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(225px,100%),1fr));gap:14px;margin-top:12px}
.grid.listening{grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr))}
.item,.decision{background:white;border:1px solid var(--line);border-radius:11px;overflow:hidden;min-width:0}
.item:target,.decision:target{outline:3px solid #438267;outline-offset:2px}.item-text,.decision{padding:13px}
.decision{margin:9px 0}.decision h3{margin:0 0 8px}.decision p+p{margin-top:8px}.decision ul{margin:8px 0;padding-left:22px}
.item>img,.preview img,.preview video{width:100%;height:auto;aspect-ratio:9/16;object-fit:contain;background:#10171f;display:block}
.item>img{aspect-ratio:4/5}.preview{position:relative}.preview [hidden]{display:none}
.play{position:absolute;bottom:10px;left:10px;background:#17232df2;border-color:#ffffffa0}
.item h4{font-size:17px;line-height:1.3}.item h4 span{color:var(--link);font-size:14px;white-space:nowrap}
.item p{font-size:14px;color:var(--muted);margin:6px 0;overflow-wrap:anywhere}.full{display:inline-block;padding:4px 8px;background:var(--soft)}
.feedback{display:grid;grid-template-columns:auto 1fr;align-items:start;gap:12px;padding-top:10px;border-top:1px solid var(--line);margin-top:10px;font-size:14px}
.check{white-space:nowrap;display:flex;align-items:center;gap:4px}input{accent-color:var(--link);width:17px;height:17px;margin:2px 0}
textarea{display:block;width:100%;resize:vertical;font:inherit;color:inherit;border:1px solid #a6b3ac;border-radius:5px;margin-top:3px;padding:5px 7px}
audio{width:100%;height:40px;margin-top:6px}summary{cursor:pointer;color:var(--link);margin-top:7px}
.slides{margin:5px 0 0;padding-left:20px}.slides img{width:100%;height:auto;display:block;margin:4px 0 9px}
.jump{width:min(100%,280px);display:block;margin-top:8px}
@media(max-width:480px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.listening{grid-template-columns:1fr}.feedback{grid-template-columns:1fr;gap:5px}}
</style></head><body>
<main><header><h1>쇼트컷 업그레이드 검토</h1>
<p>릴리컷에서 가져와 다듬은 기능을 둘러보세요. 빼고 싶은 항목은 <strong>빼기</strong>에 표시하고, 바꾸고 싶은 점은 <strong>메모</strong>에 적어 주세요.</p>
<nav aria-label="검토 목록">${anchor('decisions', '결정이 필요한 것')}${sections.map(([key, title]) => anchor(key, label(key, title))).join('')}</nav></header></main>
<div class="toolbar"><div class="toolbar-inner"><button id="save" type="button">검토 결과 저장</button><span id="status" role="status">다 적으면 검토 결과.json으로 저장하세요.</span></div></div>
<main>${decisions(groups, jump)}${sections.map(section).join('')}</main>
<script>
const status = document.getElementById('status')
const storageKey = 'short-cut-upgrade-review-v1'
let notes = {}
function readStorage(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
try { notes = JSON.parse(readStorage(storageKey)) ?? {} } catch { /* Start with a blank review. */ }
for (const item of document.querySelectorAll('[data-title]')) {
  const drop = item.querySelector('[name=drop]')
  const note = item.querySelector('[name=note]')
  drop.checked = Boolean(notes[item.id]?.['빼기'])
  note.value = notes[item.id]?.['메모'] ?? ''
  function remember() {
    notes[item.id] = { '항목': item.dataset.title, '빼기': drop.checked, '메모': note.value }
    try {
      localStorage.setItem(storageKey, JSON.stringify(notes))
      status.textContent = '이 브라우저에 임시 저장했어요. 검토를 마치면 파일로 저장하세요.'
    } catch {
      status.textContent = '이 브라우저는 임시 저장을 지원하지 않아요. 페이지를 닫기 전에 파일로 저장하세요.'
    }
  }
  drop.addEventListener('change', remember)
  note.addEventListener('input', remember)
}
let playing
for (const button of document.querySelectorAll('.play')) {
  const video = button.previousElementSibling
  const poster = video.previousElementSibling
  const stop = () => {
    video.pause()
    video.hidden = true
    poster.hidden = false
    button.textContent = '움직임 보기'
    button.setAttribute('aria-pressed', 'false')
    if (playing?.stop === stop) playing = undefined
  }
  button.addEventListener('click', async () => {
    if (playing?.stop === stop) return stop()
    playing?.stop()
    playing = { video, stop }
    video.src ||= video.dataset.loop
    poster.hidden = true
    video.hidden = false
    button.textContent = '멈추기'
    button.setAttribute('aria-pressed', 'true')
    try { await video.play() } catch { stop() }
  })
}
for (const section of document.querySelectorAll('[data-gallery]')) {
  const buttons = [...section.querySelectorAll('[data-filter]')]
  const groups = section.querySelectorAll('[data-group]')
  const key = 'short-cut-upgrade-filter-v1:' + section.id
  function select(category) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === category))
    for (const group of groups) {
      const hide = category !== '' && group.dataset.group !== category
      if (hide && !group.hidden) {
        if (playing && group.contains(playing.video)) playing.stop()
        for (const media of group.querySelectorAll('audio, video')) if (!media.paused) media.pause()
      }
      group.hidden = hide
    }
  }
  const saved = readStorage(key)
  select(buttons.find((button) => button.dataset.filter === saved)?.dataset.filter ?? '')
  for (const button of buttons) button.addEventListener('click', () => {
    const category = button.dataset.filter
    select(category)
    try { localStorage.setItem(key, category) } catch { /* Filtering still works for this visit. */ }
  })
}
function revealLinkedItem(hash) {
  const group = document.getElementById(hash.slice(1))?.closest('[data-group]')
  if (!group?.hidden) return
  const section = group.closest('[data-gallery]')
  const button = [...section.querySelectorAll('[data-filter]')].find((item) => item.dataset.filter === group.dataset.group)
  button?.click()
}
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]')
  if (link) revealLinkedItem(link.hash)
})
window.addEventListener('hashchange', () => revealLinkedItem(location.hash))
document.getElementById('save').addEventListener('click', () => {
  const result = Object.entries(notes).filter(([, note]) => note['빼기'] || note['메모'].trim())
    .map(([number, note]) => ({ '번호': number, ...note }))
  const blob = new Blob([JSON.stringify({ '검토 결과': result }, null, 2) + '\\n'], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = '검토 결과.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  status.textContent = '검토 결과.json을 내려받았어요.'
})
</script></body></html>`
}

// 먼저 pnpm install --frozen-lockfile, node packages/sounds/build.mjs,
// pnpm --filter @short-cut/scenes build, pnpm --filter @short-cut/desktop build 실행.
// macOS LGPL FFmpeg, 오프라인 추적 자료, Python Pillow가 필요하다.
// node --experimental-strip-types tools/review/build-gallery.mjs [저장 폴더] [말하기 시험 영상]
// 기존 영상·그림으로 페이지 갱신: node --experimental-strip-types tools/review/build-gallery.mjs --html-only [저장 폴더]
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, folder] = process.argv.slice(2)
  const destination = join(library, '업그레이드 검토')
  if (mode === '--html-only') await rebuildHtml(resolve(folder ?? destination))
  else await buildGallery(resolve(mode ?? destination), resolve(folder ?? defaultClip))
}
