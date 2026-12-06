const containers = { front: document.querySelector('#front'), behind: document.querySelector('#behind') }
let instances = []

function itemSeed(seed, id) {
  for (const character of id) seed = Math.imul(seed ^ character.codePointAt(0), 16777619)
  return seed >>> 0
}

// 같은 seed와 번호를 주면 호출 순서와 관계없이 같은 값을 돌려준다.
function randomAt(seed, index) {
  let value = (seed + Math.imul(index, 0x9e3779b1)) | 0
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
  return ((value ^ (value >>> 16)) >>> 0) / 2 ** 32
}

function transcriptWindow(transcript, { start, end }) {
  return {
    words: (transcript?.segments ?? []).flatMap((segment) => segment.words)
      .filter((word) => word.start < end && word.end > start)
      .map((word) => ({ ...word, start: Math.max(start, word.start) - start, end: Math.min(end, word.end) - start })),
  }
}

function smoothedFace(track, time) {
  if (!track?.frames.length) return null
  const index = Math.max(0, Math.min(track.frames.length - 1, Math.round(track.fps * time)))
  if (!track.frames[index].face) return null
  const neighbors = track.frames.slice(Math.max(0, index - 2), index + 3).flatMap(({ face }) => face ?? [])
  return Object.fromEntries(['cx', 'cy', 'w', 'h', 'score'].map((key) =>
    [key, neighbors.reduce((sum, face) => sum + face[key], 0) / neighbors.length]))
}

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
  const manifests = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const overlay = plan.items.filter(({ sceneId }) => manifests.get(sceneId)?.kind === 'overlay')
  const warnings = []
  const loaded = await Promise.all(overlay.map(async (item) => {
    const scene = manifests.get(item.sceneId)
    const host = document.createElement('div')
    host.className = 'item'
    host.hidden = true
    const root = host.attachShadow({ mode: 'closed' })
    const inner = document.createElement('div')
    root.append(inner)
    containers[item.layer ?? scene.layerHint].append(host)
    let instance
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
        const seed = itemSeed(plan.seed, item.id)
        instance = create(inner, {
          params: item.params,
          size: { width: plan.output.width, height: plan.output.height },
          duration: item.end - item.start,
          seed,
          random: (index) => randomAt(seed, index),
          transcript: scene.needs.includes('transcript') ? transcriptWindow(transcript, item) : undefined,
          face: (t) => scene.needs.includes('track') ? smoothedFace(track, item.start + t) : null,
          assetUrl(path) {
            const url = new URL(path, base)
            if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) {
              throw new Error('장면 폴더 안의 파일만 사용할 수 있습니다.')
            }
            return url.href
          },
        })
        if (!instance?.ready || typeof instance.seek !== 'function') throw new Error('장면 실행 규칙을 확인해 주세요.')
        await Promise.all([instance.ready, cssReady, document.fonts.ready])
      })())
      return { item, host, instance }
    } catch {
      cancelled = true
      instance?.dispose?.()
      host.remove()
      warnings.push(`장면 ${item.sceneId}을(를) 불러오지 못해 건너뛰었습니다.`)
      return undefined
    }
  }))
  instances = loaded.filter(Boolean)
  if (overlay.length && !instances.length) throw sceneError('scene_load_failed', '불러올 수 있는 장면이 없습니다.')
  return { warnings }
}

function seek({ time, layer }) {
  for (const [name, container] of Object.entries(containers)) container.hidden = name !== layer
  for (const { item, host, instance } of instances) {
    const active = item.start <= time && time < item.end
    host.hidden = !active
    if (!active) continue
    try {
      instance.seek(time - item.start)
    } catch {
      throw sceneError('scene_error', `장면 ${item.sceneId}의 ${time}초 화면을 그리지 못했습니다.`)
    }
  }
}

window.addEventListener('message', (event) => {
  if (event.source !== window || event.origin !== location.origin || event.data !== 'compositor:port' || !event.ports[0]) return
  const port = event.ports[0]
  port.onmessage = async ({ data }) => {
    try {
      const result = data.type === 'setup' ? await setup(data.payload) : seek(data.payload)
      port.postMessage({ ok: true, result })
    } catch (error) {
      port.postMessage({ ok: false, code: error.code ?? 'scene_load_failed', message: error.message })
    }
  }
  port.postMessage({ ok: true })
})
