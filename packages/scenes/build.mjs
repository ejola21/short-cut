import { spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import Ajv from 'ajv'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkSceneGlyphs, verifyFallbackGlyphs, verifyImportedGlyphs } from '../../tools/fonts/scene-glyphs.mjs'
import { stripSupportedEmoji } from './_kit/emoji/index.mjs'
import { lookNames, resolveTheme } from './_kit/theme.mjs'
import { layouts as cardLayouts, palettes as cardPalettes } from './_kit/card-gallery.mjs'
import { checkFonts } from '../../tools/fonts/fetch.mjs'
import { checkMedia } from './check-media.mjs'
import { checkComposeCandidates } from './_compose/check.mjs'
import { applySet } from './_sets/apply.mjs'
import { checkReelyCutSounds } from './_sfx/check.mjs'
import { reelycutCues, reelycutCueEffects } from './_sfx/reelycut-cues.mjs'
import ownSounds from '../sounds/sources.json' with { type: 'json' }
import ownSoundLabels from './_sfx/labels.json' with { type: 'json' }
import schema from '../schema/scene.schema.json' with { type: 'json' }
import deckSchema from '../schema/deck.schema.json' with { type: 'json' }

import planSchema from '../schema/plan.schema.json' with { type: 'json' }

const ajv = new Ajv().addSchema(planSchema, 'plan.schema.json')
const validate = ajv.compile(schema)
const identifier = /^[a-z][a-z\d-]*$/
const forbiddenJs = [
  /\bDate\s*(?:\?\.)?\s*(?:\.\s*now\b|\[\s*['"]now['"]\s*\])/,
  /\bperformance\s*(?:\?\.)?\s*(?:\.\s*now\b|\[\s*['"]now['"]\s*\])/,
  /\bMath\s*(?:\?\.)?\s*(?:\.\s*random\b|\[\s*['"]random['"]\s*\])/,
  /\b(?:setTimeout|setInterval|requestAnimationFrame|fetch|XMLHttpRequest)\b/,
  /['"`]\s*(?:https?:)?\/\//i,
]
const forbiddenCss = /(?:^|[;{])\s*(?:-webkit-)?(?:animation|transition)(?:-[\w-]+)?\s*:|@(?:-webkit-)?keyframes\b|(?:https?:)?\/\//i

async function readOptional(file) {
  return readFile(file, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error
    return ''
  })
}

async function names(path) {
  return (await readdir(path, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && identifier.test(entry.name) && entry.name !== 'dist' &&
      entry.name !== 'test' && entry.name !== 'node-modules')
    .map((entry) => entry.name).sort()
}

async function noSymlinks(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error(`장면 파일에 심볼릭 링크를 쓸 수 없습니다. ${entry.name}`)
    if (entry.isDirectory()) await noSymlinks(join(directory, entry.name))
  }
}

async function checkModuleImports(directory, label) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name)
    const name = `${label}/${entry.name}`
    if (entry.isDirectory()) await checkModuleImports(file, name)
    else if (/\.(?:mjs|js)$/u.test(entry.name)) {
      const source = (await readFile(file, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '')
      const jsonImport = /\b(?:import|export)\s+(?:[^;'"`]*?\bfrom\s*)?['"][^'"\n]+\.json(?:[?#][^'"\n]*)?['"]|\bimport\s*\(\s*['"`][^'"`\n]+\.json(?:[?#][^'"`\n]*)?['"`]/iu
      if (jsonImport.test(source)) {
        throw new Error(`장면과 도구 모음에서 JSON 모듈을 불러올 수 없습니다. JavaScript 모듈로 변환해 주세요. ${name}`)
      }
    }
  }
}

async function checkScene(root, category, name) {
  const id = `${category}.${name}`
  const directory = join(root, category, name)
  // Preserve the original motion symbols. The motion renderer also tests the fonts they use.
  const checkGlyphs = (value, file) => checkSceneGlyphs(
    category === 'motion' ? value.replace(/[−▲✓※○✔▶]/gu, '') : stripSupportedEmoji(value), file)
  await noSymlinks(directory)
  await checkModuleImports(directory, id)
  const manifestSource = await readFile(join(directory, 'scene.json'), 'utf8')
  checkGlyphs(manifestSource, `${id}/scene.json`)
  const manifest = JSON.parse(manifestSource)
  if (!validate(manifest) || manifest.id !== id || manifest.category !== category ||
      (category === 'motion' ? manifest.legacyId.toLowerCase() !== name : manifest.legacyId?.startsWith('M'))) {
    throw new Error(`장면 매니페스트가 올바르지 않습니다. ${id} ${ajv.errorsText(validate.errors)}`)
  }
  if ((manifest.kind === 'three') !== (category === 'three')) throw new Error(`3D 장면 종류를 확인해 주세요. ${id}`)
  if (manifest.kind === 'three') {
    const shots = JSON.parse(await readFile(join(directory, 'shots.json'), 'utf8'))
    if (!Array.isArray(shots) || !shots.length || new Set(shots.map(({ id }) => id)).size !== shots.length ||
        shots.some(({ id, start, end }) => !identifier.test(id ?? '') || !Number.isFinite(start) ||
          !Number.isFinite(end) || start < 0 || end <= start)) throw new Error(`3D 카메라 경로를 확인해 주세요. ${id}`)
  }
  const optionsValid = ajv.compile(manifest.options)
  const sampleItem = manifest.sample?.items.find(({ sceneId }) => sceneId === id)
  if (manifest.kind !== 'card' && (!sampleItem || !optionsValid(sampleItem.params) || manifest.sampleAt < sampleItem.start ||
      manifest.sampleAt >= sampleItem.end || manifest.sampleAt >= manifest.sample.source.durationSec)) {
    throw new Error(`견본 계획의 장면, 옵션, 대표 시각을 확인해 주세요. ${id}`)
  }
  for (const { sfx } of [manifest, ...(manifest.presets ?? [])]) {
    if (sfx && !Array.isArray(sfx) && !reelycutCueEffects.includes(sfx.reelycut)) {
      throw new Error(`효과음 이름을 확인해 주세요. ${id}/${sfx.reelycut}`)
    }
  }
  if (manifest.presets) {
    const defaults = Object.fromEntries(Object.entries(manifest.options.properties ?? {})
      .filter(([, field]) => Object.hasOwn(field, 'default')).map(([key, field]) => [key, field.default]))
    for (const preset of manifest.presets) {
      const key = preset.legacyId ? 'options' : 'params'
      preset[key] = { ...defaults, ...preset[key] }
    }
    if (new Set(manifest.presets.map(({ id }) => id)).size !== manifest.presets.length ||
        manifest.presets.some((preset) => !optionsValid(preset.options ?? preset.params))) {
      throw new Error(`장면 예시의 번호와 옵션을 확인해 주세요. ${id}`)
    }
  }
  for (const key of manifest.textSlots) {
    let field = manifest.options
    for (const part of key.split('.')) {
      const array = part.endsWith('[]')
      field = field?.properties?.[array ? part.slice(0, -2) : part]
      if (array) field = field?.items
    }
    if (field?.type !== 'string') throw new Error(`텍스트 옵션이 없습니다. ${id}/${key}`)
  }
  if (manifest.kind === 'card' && !manifest.textSlots.includes(manifest.summaryKey.replace(/\[\d+\]/gu, '[]'))) {
    throw new Error(`카드 요약 칸이 없습니다. ${id}/${manifest.summaryKey}`)
  }
  const module = { overlay: 'scene.js', three: 'scene.js', card: 'scene.js', camera: 'camera.js', grade: 'grade.js' }[manifest.kind]
  const js = (await readFile(join(directory, module), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '')
  const syntax = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: js, encoding: 'utf8' })
  if (syntax.status !== 0) throw new Error(`장면 모듈의 문법을 확인해 주세요. ${id}\n${syntax.stderr}`)
  const entrypoint = { overlay: 'create', three: 'create', card: 'create', camera: 'keyframes', grade: 'filters' }[manifest.kind]
  if (!new RegExp(`\\bexport\\s+function\\s+${entrypoint}\\s*\\(`).test(js) ||
      (js.match(/\bexport\s+(?:default\b|function\b|(?:const|let|var|class)\b|[{*])/g) ?? []).length !== 1) {
    throw new Error(`장면은 ${entrypoint} 함수 하나를 내보내야 합니다. ${id}`)
  }
  // SVG's namespace identifies a DOM element. It never makes a network request.
  const networkSource = js.replaceAll('"http://www.w3.org/2000/svg"', '""')
  const forbidden = forbiddenJs.find((pattern) => pattern.test(networkSource))
  if (forbidden) throw new Error(`금지 API를 발견했습니다. ${id}/${module} (${js.match(forbidden)[0]})`)
  const css = (await readOptional(join(directory, 'scene.css'))).replace(/\/\*[\s\S]*?\*\//g, '')
  checkGlyphs(js, `${id}/${module}`)
  checkGlyphs(css, `${id}/scene.css`)
  for (const file of await readdir(directory, { recursive: true })) {
    if (/\.(?:svg|html)$/iu.test(file)) checkSceneGlyphs(await readFile(join(directory, file), 'utf8'), `${id}/${file}`)
  }
  if (forbiddenCss.test(css)) throw new Error(`금지 CSS를 발견했습니다. ${id}/scene.css`)
  return { ...manifest, directory: `${category}/${name}`, module, ...(css.trim() && { css: 'scene.css' }) }
}

const root = process.argv[2] ?? import.meta.dirname
const scenes = []
for (const category of await names(root)) {
  for (const name of await names(join(root, category))) {
    if (category === 'card' && name === 'templates') continue
    scenes.push(await checkScene(root, category, name))
  }
}
const reelScenes = new Map(scenes.filter(({ kind }) => kind !== 'card').map((scene) => [scene.id, scene]))
for (const scene of scenes) {
  if (scene.companions?.some(({ sceneId, presetId }) => !reelScenes.has(sceneId) ||
      (presetId && !reelScenes.get(sceneId).presets?.some(({ id }) => id === presetId)))) {
    throw new Error(`함께 사용할 장면을 찾을 수 없습니다. ${scene.id}`)
  }
}
const reelNumbers = scenes.flatMap(({ legacyId, presets }) =>
  [legacyId, ...(presets ?? []).map((preset) => preset.legacyId)].filter((id) => id?.startsWith('R')))
if (new Set(reelNumbers).size !== reelNumbers.length) throw new Error('겹치는 릴리컷 효과 번호가 있습니다.')
const composeSource = await readOptional(join(root, '_compose', 'candidates.json'))
const compose = composeSource ? checkComposeCandidates(JSON.parse(composeSource), scenes) : undefined
const setDirectory = join(root, '_sets')
const sets = []
if (resolve(root) === import.meta.dirname) {
  const deferred = new Set(['R117', 'R118'])
  const expected = Array.from({ length: 119 }, (_, i) => `R${String(i + 1).padStart(2, '0')}`)
    .filter((id) => !deferred.has(id))
  const missing = expected.filter((id) => !reelNumbers.includes(id))
  const unexpected = reelNumbers.filter((id) => !expected.includes(id))
  if (missing.length || unexpected.length) {
    throw new Error(`릴리컷 효과 번호를 확인해 주세요. 누락: ${missing.join(', ')}. 추가: ${unexpected.join(', ')}`)
  }
  const files = (await readdir(setDirectory)).filter((file) => /^s\d+\.json$/u.test(file)).sort()
  const setNumbers = Array.from({ length: 24 }, (_, i) => i + 1).filter((i) => i !== 23)
  if (files.join() !== setNumbers.map((i) => `s${String(i).padStart(2, '0')}.json`).join()) {
    throw new Error('세트 파일 23개의 번호를 확인해 주세요.')
  }
  const plan = { schemaVersion: 1, kind: 'reel', seed: 0, output: { width: 1080, height: 1920, fps: 30 },
    source: { kind: 'analysis', path: '', durationSec: 10 }, items: [] }
  const checkPlan = ajv.getSchema('plan.schema.json')
  for (const [index, file] of files.entries()) {
    const source = await readFile(join(setDirectory, file), 'utf8')
    checkSceneGlyphs(stripSupportedEmoji(source), file)
    const set = JSON.parse(source)
    if (set.id !== `S${setNumbers[index]}` || typeof set.name !== 'string' || typeof set.description !== 'string' ||
        set.baseDurationSec !== 10 || !Array.isArray(set.items) || !set.items.length ||
        set.items.some(({ legacyId, start, end, params }) => !reelNumbers.includes(legacyId) || !Number.isFinite(start) ||
          !Number.isFinite(end) || start < 0 || end - start < .15 || end > 10 || !params ||
          typeof params !== 'object' || Array.isArray(params))) {
      throw new Error(`세트의 번호, 구간, 효과를 확인해 주세요. ${file}`)
    }
    const applied = applySet(plan, set, scenes)
    if (!checkPlan(applied)) throw new Error(`세트 계획 형식이 올바르지 않습니다. ${file}`)
    for (const item of applied.items) {
      if (!ajv.compile(reelScenes.get(item.sceneId).options)(item.params)) {
        throw new Error(`세트에서 쓸 효과 옵션을 확인해 주세요. ${file} ${item.sceneId}`)
      }
    }
    sets.push(set)
  }
  for (const file of (await readdir(setDirectory)).filter((file) => file.startsWith('overseas-') && file.endsWith('.json')).sort()) {
    const set = JSON.parse(await readFile(join(setDirectory, file), 'utf8'))
    if (set.id !== file.slice(0, -5) || set.baseDurationSec !== 10 || set.items.length !== 1) throw new Error(`해외 꾸밈 세트를 확인해 주세요. ${file}`)
    for (const item of set.items) {
      const scene = reelScenes.get(item.sceneId)
      if (!scene || !ajv.compile(scene.options)(item.params)) throw new Error(`해외 꾸밈 옵션을 확인해 주세요. ${file}`)
    }
    sets.push(set)
  }
}
const grades = scenes.filter(({ kind }) => kind === 'grade')
if (grades.length) {
  const ffmpeg = process.env.SHORTCUT_FFMPEG ?? resolve(import.meta.dirname, '../../native',
    `${process.platform}-${process.arch}`, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')
  const config = spawnSync(ffmpeg, ['-hide_banner', '-buildconf'], { encoding: 'utf8' })
  if (config.status !== 0 || /--enable-(?:gpl|nonfree|libx264)\b/u.test(config.stderr + config.stdout)) {
    throw new Error('색 보정 검사는 LGPL FFmpeg 빌드가 필요합니다.')
  }
  const result = spawnSync(ffmpeg, ['-hide_banner', '-filters'], { encoding: 'utf8' })
  if (result.status !== 0) throw new Error('색 보정 필터를 확인하려면 LGPL FFmpeg가 필요합니다.')
  const enabled = new Set([...result.stdout.matchAll(/^\s*T[.SC]*\s+(\w+)\s+V->V/gm)].map((match) => match[1]))
  for (const scene of grades) {
    const module = await import(pathToFileURL(resolve(root, scene.directory, scene.module)))
    const params = Object.fromEntries(Object.entries(scene.options.properties ?? {}).filter(([, value]) =>
      Object.hasOwn(value, 'default')).map(([key, value]) => [key, value.default]))
    const result = module.filters(params)
    if (!(Array.isArray(result) ? result : result.filters).every(({ name }) => scene.filterNames.includes(name))) {
      throw new Error(`매니페스트에 등록하지 않은 색 보정 필터입니다. ${scene.id}`)
    }
    for (const name of scene.filterNames) {
      if (!enabled.has(name)) throw new Error(`구간 적용을 지원하는 FFmpeg 필터가 없습니다. ${scene.id}/${name}`)
    }
  }
}
const shared = await readdir(root)
// The effect catalogue uses WAV cues. Looping MP3 music is selected by overseas.bgm.
const sounds = Object.keys(ownSounds).filter((id) => ownSounds[id].kind !== 'bgm').map((id) => {
  if (!ownSoundLabels[id]) throw new Error(`효과음 이름을 확인해 주세요. ${id}`)
  return { id, label: ownSoundLabels[id], group: 'original' }
})
const importedSounds = join(root, '_sfx', 'reelycut')
const hasSounds = shared.includes('_sfx')
if (hasSounds) {
  const sources = await checkReelyCutSounds(importedSounds)
  sounds.push(...Object.entries(sources).map(([id, { label }]) => ({ id, label, group: 'reelycut' })))
  for (const scene of scenes.filter(({ category }) => category === 'motion')) scene.sfx ??= reelycutCues('motion', {}, 1)
}
const soundIds = new Set(sounds.map(({ id }) => id))
for (const scene of scenes) {
  for (const { sfx } of [scene, ...(scene.presets ?? [])]) {
    const fixed = Array.isArray(sfx) ? sfx : sfx?.fixed
    if (fixed?.some(({ sound }) => !soundIds.has(sound))) throw new Error(`목록에 없는 장면 효과음입니다. ${scene.id}`)
  }
}
const media = join(root, '_media')
if (shared.includes('_media')) {
  await noSymlinks(media)
  await checkMedia(media)
}
// Populate a private tree so overlapping builds never copy into a directory
// another process is recursively removing.
const stage = await mkdtemp(join(root, '.scene-build-'))
const output = join(stage, 'dist')
const destination = join(root, 'dist')
try {
  await mkdir(output, { recursive: true })
  if (hasSounds) await cp(importedSounds, join(output, '_sfx', 'reelycut'), { recursive: true })
  if (shared.includes('_media')) await cp(media, join(output, '_media'), { recursive: true })
  const hasKit = shared.includes('_kit')
  if (hasKit) {
    const kit = join(root, '_kit')
    await noSymlinks(kit)
    await checkModuleImports(kit, '_kit')
    for (const file of await readdir(kit)) {
      if (!file.endsWith('.mjs')) continue
      const source = await readFile(join(kit, file), 'utf8')
      checkSceneGlyphs(source, `_kit/${file}`)
      const networkSource = source.replaceAll('"http://www.w3.org/2000/svg"', '""')
      if (forbiddenJs.some((pattern) => pattern.test(networkSource))) throw new Error(`장면 도구 모음에 금지 API가 있습니다. ${file}`)
    }
    await cp(kit, join(output, '_kit'), { recursive: true })
  }
  if (scenes.some(({ kind }) => kind === 'three')) {
    const kit = join(root, 'three', '_kit')
    await noSymlinks(kit)
    await checkModuleImports(kit, 'three/_kit')
    for (const file of await readdir(kit)) {
      if (!file.endsWith('.mjs')) continue
      const source = await readFile(join(kit, file), 'utf8')
      checkSceneGlyphs(source, `three/_kit/${file}`)
      if (forbiddenJs.some((pattern) => pattern.test(source))) throw new Error(`3D 도구 모음에 금지 API가 있습니다. ${file}`)
    }
    await cp(kit, join(output, 'three', '_kit'), { recursive: true })
  }
  for (const scene of scenes) {
    const folder = join(output, scene.directory)
    await cp(join(root, scene.directory), folder, { recursive: true })
    if (scene.kind === 'three') {
      if (await readOptional(join(folder, 'preview.png'))) scene.preview = { still: `${scene.directory}/preview.png` }
      const shots = JSON.parse(await readFile(join(folder, 'shots.json'), 'utf8'))
      const topics = await readOptional(join(folder, 'topics.json'))
      if (topics) await writeFile(join(folder, 'topics.mjs'), `export default ${JSON.stringify(JSON.parse(topics))};\n`)
      await writeFile(join(folder, 'shots.mjs'), `export default ${JSON.stringify(shots)};\n`)
    }
    if (hasKit && scene.kind !== 'three') {
      await cp(join(root, '_kit'), join(folder, '_kit'), { recursive: true })
      const entry = join(folder, scene.module)
      const source = await readFile(entry, 'utf8')
      await writeFile(entry, source.replace(/(['"])\.\.\/\.\.\/_kit\//g, '$1./_kit/'))
    }
  }
  if (shared.includes('_fonts')) {
    await noSymlinks(join(root, '_fonts'))
    const fonts = await checkFonts(pathToFileURL(join(root, '_fonts') + '/'))
    const fallback = fonts.pretendard.files.find(({ weight }) => weight === 700)
    verifyFallbackGlyphs(await readFile(join(root, '_fonts', 'pretendard', fallback.file)))
    for (const [id, family] of Object.entries(fonts)) {
      for (const file of family.files.filter(({ source }) => source)) {
        verifyImportedGlyphs(await readFile(join(root, '_fonts', id, file.file)), file.file)
      }
    }
    await cp(join(root, '_fonts'), join(output, '_fonts'), { recursive: true })
    const css = Object.entries(fonts).flatMap(([id, family]) => family.files.map(({ file, weight }) =>
      `@font-face{font-family:"${family.family}";src:url("./${id}/${basename(file)}");font-weight:${weight};font-style:normal;font-display:block;}`))
    await writeFile(join(output, '_fonts', 'fonts.css'), css.join('\n') + '\n')
  }
  const templates = []
  const templateDir = join(root, 'card', 'templates')
  const files = await readdir(templateDir).catch((error) => {
    if (error.code !== 'ENOENT') throw error
    return []
  })
  if (files.length) {
    await noSymlinks(templateDir)
    const checkDeck = ajv.compile(deckSchema)
    const cards = new Map(scenes.filter(({ kind }) => kind === 'card').map((card) => [card.id, ajv.compile(card.options)]))
    await mkdir(join(output, 'card', 'templates'), { recursive: true })
    for (const file of files.sort()) {
      if (!/^tpl\.[a-z][a-z0-9-]*\.json$/u.test(file)) throw new Error(`알 수 없는 카드뉴스 템플릿 파일입니다. ${file}`)
      const source = await readFile(join(templateDir, file), 'utf8')
      checkSceneGlyphs(source, file)
      const deck = JSON.parse(source)
      if (!checkDeck(deck) || deck.slides.some(({ cardId, params }) => !cards.get(cardId)?.(params))) {
        throw new Error(`카드뉴스 템플릿 형식이나 카드 옵션이 올바르지 않습니다. ${file}`)
      }
      const path = `card/templates/${file}`
      const id = basename(file, '.json')
      if (deck.gallery && (!Object.hasOwn(cardLayouts, deck.gallery.layout) || !Object.hasOwn(cardPalettes, deck.gallery.palette) ||
          deck.legacyId?.toLowerCase() !== id.slice(4) || !deck.group)) {
        throw new Error(`카드뉴스 예시의 번호, 분류, 색과 틀을 확인해 주세요. ${file}`)
      }
      templates.push({ id, name: deck.title, description: deck.description, path, deck,
        ...(deck.legacyId && { legacyId: deck.legacyId, group: deck.group }) })
      await writeFile(join(output, path), source)
    }
  }
  const looks = Object.entries(lookNames).map(([id, name]) => {
    const { surface, accent, accentOnSurface } = resolveTheme({ preset: id })
    return { id, name, surface, accent, accentOnSurface }
  })
  const releaseCounts = { motion: scenes.filter(({ category }) => category === 'motion').length,
    effects: new Set(reelNumbers).size, sets: sets.length, looks: looks.length, templates: templates.length, sounds: sounds.length }
  await writeFile(join(output, 'catalog.json'), JSON.stringify({ schemaVersion: 1, looks, scenes, templates, sounds, sets, compose, releaseCounts }, null, 2) + '\n')

  // A competing build can publish between these renames. Try again with its
  // completed output moved aside, then delete only our private staging tree.
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(destination, join(stage, 'previous-' + attempt))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    try {
      await rename(output, destination)
      break
    } catch (error) {
      if (attempt === 9 || !['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error
    }
  }
} finally {
  await rm(stage, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })
}
