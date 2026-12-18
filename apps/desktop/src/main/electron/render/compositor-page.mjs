import { transcriptWindow } from '/scenes/_kit/captions.mjs'
import { itemSeed, randomAt } from '/scenes/_kit/rng.mjs'
import { applyTheme } from '/scenes/_kit/theme.mjs'
import { applySafeArea } from '/scenes/_kit/safe-area.mjs'
import { smoothedFace } from '/scene-face.mjs'

const containers = { front: document.querySelector('#front'), behind: document.querySelector('#behind'), head: document.querySelector('#head') }
let instances = []
let graphic = false
const loadedUserFonts = new Map()
const tag = document.querySelector('#tag')
const tagContext = tag.getContext('2d', { alpha: false })

function sceneError(code, message) {
  return Object.assign(new Error(message), { code })
}

async function withReadyDeadline(load) {
  let timer
  try {
    return await Promise.race([load, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('장면을 준비하는 시간이 초과되었습니다.')), 20_000)
    })])
  } finally {
    clearTimeout(timer)
  }
}

async function setup({ plan, catalog, transcript, track }) {
  for (const previous of instances) {
    previous.instance.dispose?.()
    previous.host.remove()
  }
  instances = []
  graphic = plan.source?.kind === 'graphic' || plan.source?.kind === 'whatif'
  for (const container of Object.values(containers)) container.hidden = false
  const theme = applyTheme(document.documentElement.style, plan.theme)
  const userFontFamilies = Object.fromEntries(await Promise.all((plan.userFonts ?? []).map(async ({ id, hash, base64 }) => {
    const family = `Local-${id}-${hash}`
    if (!loadedUserFonts.has(family)) {
      const face = new FontFace(family, Uint8Array.fromBase64(base64), { weight: '100 900' })
      await face.load()
      document.fonts.add(face)
      loadedUserFonts.set(family, face)
    }
    return [id, family]
  })))
  applySafeArea(document.documentElement.style)
  const sceneIds = new Set(plan.items.map(({ sceneId }) => sceneId))
  const reelycutFonts = []
  if (['title.magazine', 'title.quote', 'title.article-cut', 'title.select-resize'].some((id) => sceneIds.has(id)) ||
      plan.items.some(({ sceneId, params }) => sceneId === 'title.behind' && params.font === 'serif')) {
    reelycutFonts.push('900 48px "Noto Serif KR"')
  }
  if (sceneIds.has('title.magazine') || sceneIds.has('title.handwrite') ||
      plan.items.some(({ sceneId, params }) => sceneId === 'title.pill' && params.look === 'tape')) {
    reelycutFonts.push('400 48px "Nanum Pen"')
  }
  if (plan.items.some(({ sceneId, params }) => sceneId === 'fx.counter' && params.format === 'original')) {
    reelycutFonts.push('400 48px "Black Han Sans"')
  }
  await Promise.all([
    document.fonts.load(`${theme.fontBodyWeight} 48px "${theme.fontBody}"`, '한글 Aa'),
    document.fonts.load(`${theme.fontDisplayWeight} 48px "${theme.fontDisplay}"`, '한글 Aa'),
    document.fonts.load(`${theme.fontEmphasisWeight} 48px "${theme.fontEmphasis}"`, '한글 Aa'),
    document.fonts.load('700 48px Pretendard', '한글 Aa'),
    ...reelycutFonts.map((font) => document.fonts.load(font, '한글 Aa0123')),
  ])
  const manifests = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const kind = plan.kind === 'card' ? 'card' : 'overlay'
  const overlay = plan.items.flatMap((item, index) => (manifests.get(item.sceneId)?.kind === kind || (kind === 'overlay' && manifests.get(item.sceneId)?.kind === 'three'))
    ? [{ item, spans: plan.layouts?.[index] }] : [])
  const warningByIndex = []
  const loaded = await Promise.all(overlay.map(async ({ item, spans }, index) => {
    const scene = manifests.get(item.sceneId)
    const needs = scene.presets?.find(({ id }) => id === item.presetId)?.needs ?? scene.needs
    const host = document.createElement('div')
    host.className = 'item'
    // These scenes measure their artwork during setup.
    if (scene.category === 'motion' || scene.id === 'full.compare-panels') host.style.visibility = 'hidden'
    else host.hidden = true
    const root = host.attachShadow({ mode: 'closed' })
    const inner = document.createElement('div')
    root.append(inner)
    const layer = item.layer ?? scene.layerHint
    const head = (item.behindMask ?? scene.behindMask) === 'head'
    containers[layer === 'behind' && head ? 'head' : layer].append(host)
    let instance
    let layout = spans?.[0]?.box
    let cancelled = false
    const base = new URL(`/scenes/${scene.directory}/`, document.baseURI)
    try {
      await withReadyDeadline((async () => {
        const { create } = await import(new URL(scene.module, base).href)
        if (cancelled) return
        let cssReady
        if (scene.css) {
          const css = document.createElement('link')
          css.rel = 'stylesheet'
          css.href = new URL(scene.css, base).href
          cssReady = new Promise((resolve, reject) => {
            css.onload = resolve
            css.onerror = reject
          })
          root.prepend(css)
        }
        if (scene.category === 'motion') await cssReady
        if (cancelled) return
        const seed = itemSeed(plan.seed, item.id)
        instance = create(inner, {
          get layout() { return layout },
          headGuards: plan.headGuards && Object.hasOwn(plan.headGuards, item.id) ? plan.headGuards[item.id] : [],
          measureInk: plan.measureInk,
          occupied(t) {
            const time = item.start + t
            return plan.items.flatMap((other, i) => {
              if (other.id === item.id || !manifests.get(other.sceneId)?.textSlots.length) return []
              const active = plan.layouts?.[i]?.find(({ start, end }) => start <= time && time < end)
              return active ? [active.box] : []
            })
          },
          params: item.params,
          layer,
          theme,
          userFontFamilies,
          start: item.start,
          hookEnd: Math.min(7, transcript?.segments.find(({ end }) => end >= 3)?.end ?? 5),
          cardGallery: plan.cardGallery,
          ...(needs.includes('stills') && { stills: Object.freeze(plan.stills && Object.hasOwn(plan.stills, item.id) ? plan.stills[item.id] : []) }),
          size: { width: plan.output.width, height: plan.output.height },
          duration: item.end - item.start,
          seed,
          random: (index) => randomAt(seed, index),
          transcript: needs.includes('transcript') ? transcriptWindow(transcript, item) : undefined,
          face: (t) => needs.includes('track') || scene.id.startsWith('caption.') || head ? smoothedFace(track, item.start + t) : null,
          assetUrl(path) {
            const url = new URL(path, base)
            if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) {
              throw new Error('장면 폴더 안의 파일만 사용할 수 있습니다.')
            }
            return url.href
          },
        })
        if (!instance?.ready || typeof instance.seek !== 'function') throw new Error('장면 실행 규칙을 확인해 주세요.')
        await Promise.all([instance.ready, cssReady])
        await document.fonts.ready
      })())
      host.hidden = true
      host.style.removeProperty('visibility')
      return { item, host, instance, spans, isThree: scene.kind === 'three', setLayout(box) {
        if (layout === box && host.style.width) return
        layout = box
        if (box) Object.assign(host.style, {
          inset: 'auto', left: `${(box.x * 100).toFixed(7)}%`, top: `${(box.y * 100).toFixed(7)}%`,
          width: `${(box.width * 100).toFixed(7)}%`, height: `${(box.height * 100).toFixed(7)}%`,
        })
      } }
    } catch {
      cancelled = true
      instance?.dispose?.()
      host.remove()
      warningByIndex[index] = `장면 ${item.sceneId}을(를) 불러오지 못해 건너뛰었습니다.`
      return undefined
    }
  }))
  instances = loaded.filter(Boolean)
  if (overlay.length && !instances.length) throw sceneError('scene_load_failed', '불러올 수 있는 장면이 없습니다.')
  return { warnings: warningByIndex.filter(Boolean),
    hasBehind: instances.some(({ host }) => host.parentNode === containers.behind),
    hasHead: instances.some(({ host }) => host.parentNode === containers.head) }
}

// ReelyCut slides the artwork in from below and takes it out through the top.
function graphicOffset(time, duration) {
  const transition = 0.22
  if (time < transition) return 100 * (1 - time / transition) ** 3
  if (time < duration - transition) return 0
  const p = (time - (duration - transition)) / transition
  return -100 * p * p * (3 - 2 * p)
}

function seek({ time, layer, frame, height }) {
  const warnings = []
  for (const [name, container] of Object.entries(containers)) container.hidden = name !== layer
  for (const { item, host, instance, spans, isThree, setLayout } of instances) {
    const span = spans?.find((entry) => entry.start <= time && time < entry.end)
    const active = item.start <= time && time < item.end && (!spans || !!span)
    host.hidden = !active
    if (!active) continue
    if (span) setLayout(span.box)
    try {
      const local = time - item.start
      if (graphic && !isThree) host.style.transform = `translateY(${graphicOffset(local, item.end - item.start)}%)`
      instance.seek(local)
      if (instance.warnings) warnings.push(...instance.warnings)
    } catch {
      throw sceneError('scene_error', `장면 ${item.sceneId}의 ${time}초 화면을 그리지 못했습니다.`)
    }
  }
  if (frame !== undefined) {
    tag.style.top = `${height}px`
    tag.hidden = false
    const marker = (frame * 2 + Number(layer === 'behind')) ^ (layer === 'head' ? 0x800000 : 0) ^ 0x6d38c1
    for (const [row, value] of [marker, marker ^ 0xffffff].entries()) {
      tagContext.fillStyle = `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`
      tagContext.fillRect(0, row, 1, 1)
    }
  }
  return warnings
}

window.addEventListener('message', (event) => {
  if (event.source !== window || event.origin !== location.origin || event.data !== 'compositor:port' || !event.ports[0]) return
  const port = event.ports[0]
  port.onmessage = async ({ data }) => {
    try {
      const result = data.type === 'setup' ? await setup(data.payload) : seek(data.payload)
      port.postMessage({ id: data.id, ok: true, result })
    } catch (error) {
      port.postMessage({ id: data.id, ok: false, code: error.code ?? 'scene_load_failed', message: error.message })
    }
  }
  port.postMessage({ id: 0, ok: true })
})
