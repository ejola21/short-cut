const assert = require('node:assert/strict')
const { app } = require('electron')
const { mkdir, readFile, writeFile } = require('node:fs/promises')
const { join, resolve } = require('node:path')
const { createHash } = require('node:crypto')
const { openCompositor } = require('../out/main/compositor.js')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')
const { frameHeads, resolveLayouts } = require('../src/main/engine/render/layout.ts')
const { artwork, inspectMotionOverlap } = require('./motion-overlap.cjs')
const { generatedMotionText } = require('../../../packages/scenes/_kit/motion-safe.mjs')
const { frameIds: overseasFrames, overseasLimits, auditOverseasPlan, auditTimes: overseasTimes } = require('./overseas-safe-area.cjs')
const { applySet } = require('../../../packages/scenes/_sets/apply.mjs')

const [profile, report] = process.argv.slice(2)
const extraReview = process.env.SHORTCUT_REVIEW_EXTRA
const reviewIds = process.env.SHORTCUT_REVIEW_IDS?.split(',')
const overlapMode = process.env.SHORTCUT_MOTION_OVERLAP
const repository = process.env.SHORTCUT_REVIEW_ROOT ?? resolve(__dirname, '../../..')
const phrase = '오래 기억할 수 있도록 한 문장씩 천천히 읽어 보세요'
const decorated = '{오래 기억할 문장}|천천히 읽어 보세요'

// Catalog marks, progress counters and ornament glyphs. Editable labels
// always fail, even if their contents happen to match a decorative label.
const decorative = {
  M01: { en: /^글자 모션 · 01$/u },
  M06: { cnt: /^0[1-5]$/u },
  M09: { cards: /^[1-5]$/u },
  M12: { stage: /^KINETIC TYPE · 12$/u },
  M13: { no: /^[1-3] \/ 3$/u, tag: /^THREE WORDS · 13$/u },
  M17: { marks: /^[?!]$/u },
  M18: { no: /^\d+ \/ \d+$/u },
  M21: { c3: /^3$/u },
  M23: { cnt: /^[0-3]\/3$/u },
  M26: { lab: /^LOCK SCREEN · 26$/u },
  M37: { cnt: /^0[1-3] \/ 03$/u },
  M40: { cnt: /^[0-9] \/ 9$/u },
  M51: { stage: /^BEFORE \/ AFTER · 51$/u },
  M53: { deck: /^33$/u },
  M60: { stage: /^LIVE PREVIEW · 60$/u },
  M62: { all: /^PRICE DROP · 62$/u },
  M65: { all: /^BREAKING · 65$/u },
  M71: { f: /^COUPON$/u },
  M73: { stage: /^ROUTE · 73$/u },
  M74: { stage: /^ALARM · 74$/u },
  M75: { stage: /^ALBUM · 75$/u },
  M76: { stage: /^REACTION · 76$/u },
  M84: { marks: /^[1-4]$/u },
  M85: { tag: /^OPENING · 85$/u },
  M86: { tag: /^FLIP TILES · 86$/u },
  M87: { tag: /^STACK · 87$/u },
  M88: { tag: /^ARROWS · 88$/u },
  M89: { tag: /^HEARTS · 89$/u },
  M91: { tag: /^CONSTELLATION · 91$/u },
  M92: { tag: /^HOURGLASS · 92$/u },
}

function inspect(dense) {
  let adjusted = false
  const boxes = [...document.querySelectorAll('.item')].filter((host) => !host.hidden && !host.parentElement.hidden).flatMap((host) => {
    const root = host.shadowRoot
    if (dense && !adjusted) adjusted = [...root.querySelectorAll('[style]')]
      .some(({ style }) => style.translate || style.scale)
    const found = []
    const tree = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    while (tree.nextNode()) {
      const node = tree.currentNode
      const parent = node.parentElement
      if (!node.data.trim() || !parent || parent.closest('style,script') ||
          !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const overseas = parent.closest('[data-overseas-part]')
      const slot = parent.closest('[data-slot],[data-card-text],[data-motion-text]')
      const clips = []
      for (let ancestor = parent; ancestor; ancestor = ancestor.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(ancestor)
        if (overflowX === 'visible' && overflowY === 'visible') continue
        const box = ancestor.getBoundingClientRect()
        clips.push({ x: overflowX !== 'visible', y: overflowY !== 'visible', box })
      }
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) {
        let { left, top, right, bottom } = rect
        for (const { x, y, box } of clips) {
          if (x) { left = Math.max(left, box.left); right = Math.min(right, box.right) }
          if (y) { top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom) }
        }
        if (right - left < 1 || bottom - top < 1) continue
        found.push({ asset: host.dataset.auditAsset, overseasPart: overseas?.dataset.overseasPart,
          overseasTextHeight: overseas?.offsetHeight, overseasScale: Number(overseas?.dataset.overseasScale),
          overseasBoxed: overseas?.dataset.overseasBoxed === 'true', overseasEntering: overseas?.dataset.overseasEntering === 'true', slot: slot?.dataset.slot ?? (slot ? 'editable' : ''),
          owner: parent.closest('[id]')?.id ?? parent.className.baseVal ?? parent.className,
          text: node.data.trim(), left, top, right, bottom })
      }
    }
    return found
  })
  return { boxes, adjusted }
}

// The particles are decoration before they form letters. Check the actual
// canvas ink after assembly, where the shape itself is the editable slot.
function canvasInk(id) {
  const stage = document.querySelector('#front .item')?.shadowRoot.querySelector('#stage')
  const canvas = stage.querySelector('canvas')
  const context = canvas.getContext('2d')
  const top = 560, height = id === 'M07' ? 700 : 600
  const { data } = context.getImageData(0, top, canvas.width, height)
  let visible = 0, rightmost = 0
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] < 16) continue
    visible++
    rightmost = Math.max(rightmost, ((index - 3) / 4) % canvas.width)
  }
  return { visible, rightmost }
}

function longFields(scene, params) {
  const slots = new Set(scene.textSlots)
  function rewrite(value, field, path) {
    if (Array.isArray(value)) return value.map((item) => rewrite(item, field?.items, path + '[]'))
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) =>
      [key, rewrite(item, field?.properties?.[key], path ? path + '.' + key : key)]))
    if (!slots.has(path) || typeof value !== 'string' || field?.enum || !/[가-힣a-z]/iu.test(value)) return value
    let variant = scene.category === 'motion' && scene.id !== 'motion.m11' && /[{}|]/u.test(value) ? decorated : phrase
    if (value.includes('|') && !variant.includes('|')) variant += '|' + phrase
    return variant.slice(0, field?.maxLength ?? variant.length)
  }
  return rewrite(params, scene.options, '')
}

function captureTagged(browser, { width, height }, time, layer, frame) {
  const marker = (frame * 2 + Number(layer === 'behind')) ^ (layer === 'head' ? 0x800000 : 0) ^ 0x6d38c1
  const contents = browser.window.webContents
  let listener, timeout
  const painted = new Promise((resolve, reject) => {
    timeout = setTimeout(() => reject(new Error(`${time.toFixed(3)}초 화면이 도착하지 않았어요.`)), 10_000)
    listener = (_event, _dirty, image) => {
      const size = image.getSize()
      if (size.width !== width || size.height !== height + 2) return
      const bytes = image.crop({ x: 0, y: height, width: 1, height: 2 }).toBitmap()
      if (bytes.length === 8 && bytes.readUInt32LE(0) === ((marker | 0xff000000) >>> 0) &&
          bytes.readUInt32LE(4) === (((marker ^ 0xffffff) | 0xff000000) >>> 0)) {
        resolve(image.crop({ x: 0, y: 0, width, height }))
      }
    }
    contents.on('paint', listener)
  })
  return Promise.all([painted, browser.seek(time, layer, frame).then(() => contents.invalidate())])
    .then(([image]) => image)
    .finally(() => {
      clearTimeout(timeout)
      contents.off('paint', listener)
    })
}

async function audit(size, card, results, extra) {
  const dense = process.env.SHORTCUT_SCAN_ALL_FRAMES === '1'
  const motionOnly = dense || Boolean(process.env.SHORTCUT_REVIEW_ROOT) || Boolean(overlapMode)
  const tagged = Boolean(report && !card && !dense && !overlapMode)
  const browser = await openCompositor(repository, size, new AbortController().signal, tagged)
  let frame = 0
  try {
    const evaluate = (code) => browser.window.webContents.executeJavaScript(code)
    await evaluate(`(() => {
      const attach = Element.prototype.attachShadow
      Element.prototype.attachShadow = function (options) {
        return attach.call(this, { ...options, mode: 'open' })
      }
    })()`)
    if (overlapMode) await evaluate(`globalThis.inspectOverlapForTest = (${inspectMotionOverlap}); void 0`)
    const byId = new Map(browser.catalog.scenes.map((scene) => [scene.id, scene]))
    async function render(scene, label, plan, variant, setContext) {
      plan = auditOverseasPlan(plan, variant)
      const hasOverseas = plan.items.some(({ sceneId }) => overseasFrames.has(sceneId))
      const setup = await browser.setup({ ...plan, output: size }, setContext?.transcript, setContext?.track)
      assert.deepEqual(setup.warnings, [], label)
      if (setContext) {
        const assets = { front: [], behind: [], head: [] }
        for (const item of plan.items) {
          const member = byId.get(item.sceneId)
          if (member.kind !== 'overlay') continue
          const layer = item.layer ?? member.layerHint
          const isHead = layer === 'behind' && (item.behindMask ?? member.behindMask) === 'head'
          assets[isHead ? 'head' : layer].push(member.category === 'motion' ? member.legacyId : member.id)
        }
        await evaluate(`(assets => {
          for (const [layer, ids] of Object.entries(assets)) {
            const hosts = document.querySelectorAll('#' + layer + ' > .item')
            if (hosts.length !== ids.length) throw new Error(layer + ' ' + ids.join(','))
            hosts.forEach((host, index) => { host.dataset.auditAsset = ids[index] })
          }
        })(${JSON.stringify(assets)})`)
      }
      const active = scene ? plan.items.filter((item) => item.sceneId === scene.id) : plan.items
      const start = Math.min(...active.map((item) => item.start))
      const end = Math.max(...active.map((item) => item.end))
      const motion = scene?.category === 'motion'
      const last = Math.max(start, (Math.ceil(end * 30 - 1e-7) - 1) / 30)
      const times = setContext?.times ?? (card ? [0, 0.5] : motion && dense
        ? Array.from({ length: Math.ceil((end - start) * 30) }, (_, index) => start + index / 30)
        : motion ? [start + (end - start) / 4, (start + end) / 2, last] : [(start + end) / 2, last])
      if (hasOverseas) times.push(...overseasTimes.filter((t) => t >= start && t < end && !times.includes(t)))
      const collisions = new Map()
      if (overlapMode) {
        const samples = overlapMode.endsWith('dense')
          ? Array.from({ length: Math.ceil((end - start) * 30) }, (_, i) => start + i / 30)
          : Array.from({ length: 17 }, (_, i) => Math.min(last, start + (end - start) * i / 16))
        times.splice(0, times.length, ...samples)
        await evaluate(`globalThis.overlapSelectorsForTest = ${JSON.stringify([
          artwork[label], generatedMotionText[label.toLowerCase()] ?? '',
        ])}; void 0`)
      }
      const byOwner = new Map()
      const hashes = []
      const extraTime = extra.get(label + '/' + variant)
      if (Number.isFinite(extraTime)) times.push(extraTime)
      let adjustedAt, extraHash
      for (const [index, time] of times.entries()) {
        for (const layer of ['front', ...(setup.hasBehind ? ['behind'] : []), ...(setup.hasHead ? ['head'] : [])]) {
          await browser.seek(time, layer)
          if (overlapMode) {
            const overlaps = await evaluate(`inspectOverlapForTest(...overlapSelectorsForTest, ${time})`)
            for (const result of overlaps) {
              if (result.area > (collisions.get(result.key)?.area ?? 0)) collisions.set(result.key, result)
            }
            continue
          }
          if (!dense && !report && ['M07', 'M43'].includes(label) && time === last) {
            const { visible, rightmost } = await evaluate(`(${canvasInk})(${JSON.stringify(label)})`)
            assert.ok(visible > 0 && rightmost < size.width * .88, `${label} ${variant} canvas ${visible}/${rightmost}`)
          }
          const { boxes, adjusted } = await evaluate(`(${inspect})(${dense})`)
          if (adjusted) adjustedAt ??= time
          const limits = card ? { top: 0, right: size.width, bottom: size.height * .92 }
            : { top: size.height * .08, right: size.width * .88, bottom: size.height * .8 }
          for (const box of boxes) {
            const allowed = card ? limits : overseasLimits({ ...box, asset: box.asset ?? scene?.id }, size, limits)
            if (box.top >= allowed.top - 1 && box.bottom <= allowed.bottom + 1 && box.right <= allowed.right + 1) continue
            const key = (box.asset ?? '') + '/' + box.slot + '/' + box.owner + '/' + box.text
            const prior = byOwner.get(key)
            if (prior) {
              prior.top = Math.min(prior.top, box.top)
              prior.bottom = Math.max(prior.bottom, box.bottom)
              prior.right = Math.max(prior.right, box.right)
            } else byOwner.set(key, { ...box, time, layer })
          }
        }
        const isExtra = Number.isFinite(extraTime) && index === times.length - 1
        if (tagged && motion && (variant === 'default' || isExtra)) {
          const image = await captureTagged(browser, size, time, 'front', ++frame)
          const hash = createHash('sha256').update(image.toBitmap()).digest('hex')
          if (isExtra) extraHash = hash
          else hashes.push(hash)
          const suffix = isExtra ? variant + '-extra' : index
          await writeFile(join(report, label + '-' + suffix + '.png'), image.resize({ width: 216, height: 384 }).toPNG())
        }
      }
      results.push({ label, variant, motionId: motion ? scene.legacyId : undefined,
        ...(overlapMode && { collisions: [...collisions.values()] }), violations: [...byOwner.values()], adjustedAt, extraTime, extraHash,
        ...(hashes.length && { hashes }) })
    }
    if (card) {
      const cards = new Map(browser.catalog.scenes.filter(({ kind }) => kind === 'card').map((scene) => [scene.id, scene]))
      for (const { deck, id } of browser.catalog.templates) {
        for (const [index, slide] of deck.slides.entries()) {
          const scene = cards.get(slide.cardId)
          for (const [variant, params] of [['default', slide.params], ['long', longFields(scene, slide.params)]]) {
            await render(scene, id + '/' + (index + 1), { kind: 'card', seed: 0,
              theme: deck.theme,
              cardGallery: deck.gallery && { ...deck.gallery, index, total: deck.slides.length,
                coverImage: deck.slides[0].params.image,
                ...(variant === 'long' && { handle: phrase }) },
              items: [{ id: 'card', sceneId: scene.id, start: 0, end: 1, params }] }, variant)
          }
        }
      }
    } else {
      for (const scene of browser.catalog.scenes.filter(({ kind, category }) => category === 'motion' || (!motionOnly && kind !== 'card' && kind !== 'three'))) {
        if (reviewIds && !reviewIds.includes(scene.legacyId)) continue
        if (overlapMode && !artwork[scene.legacyId]) continue
        const cases = scene.category === 'motion' ? [undefined, ...(motionOnly ? [] : scene.presets ?? [])]
          : scene.presets?.length ? scene.presets : [undefined]
        for (const preset of cases) {
          for (const variant of ['default', 'long']) {
            const items = scene.sample.items.map((item) => {
              if (item.sceneId !== scene.id) return item
              const params = { ...(preset?.options ?? preset?.params ?? item.params),
                ...(item.params.part && { part: item.params.part }) }
              return { ...item, ...(preset && { presetId: preset.id }),
                ...(preset?.options?.speed === 'fast' && { end: Math.min(item.end, item.start + 1.5) }),
                ...(preset?.layer && item.params.part !== 'front' && { layer: preset.layer, behindMask: preset.behindMask }),
                params: variant === 'long' ? longFields(scene, params) : params }
            })
            const sample = { ...scene.sample, items }
            // The engine adds linked overlays for grades and other effects.
            // Audit their inherited text as part of the originating preset.
            const { plan } = scene.companions?.length
              ? validatePlan(sample, browser.catalog, {
                durationSec: sample.source.durationSec, track: true, transcript: true, mask: true,
              })
              : { plan: sample }
            assert.ok(plan.items.some((item) => item.sceneId === scene.id), scene.id)
            const label = (scene.category === 'motion' ? scene.legacyId : scene.id) + (preset ? '/' + preset.id : '')
            await render(scene, label,
              plan, variant)
          }
        }
      }
      if (!motionOnly) {
        const { sets, scenes } = browser.catalog
        assert.equal(sets.length, 27)
        assert.equal(sets.filter(({ id }) => /^S\d+$/u.test(id)).length, 23)
        assert.equal(sets.filter(({ items }) => items.some(({ sceneId }) => overseasFrames.has(sceneId))).length, 4)
        const fps = 30
        const durationSec = 10
        const base = { schemaVersion: 1, kind: 'reel', seed: 42, sfx: false,
          output: { ...size, fps }, source: { kind: 'analysis', path: 'sample.mp4', durationSec }, items: [] }
        const track = { schemaVersion: 1, fps, analysisWidth: size.width,
          frames: Array.from({ length: durationSec * fps }, (_, index) =>
            ({ t: index / fps, face: { cx: 0.44, cy: 0.44, w: 0.18, h: 0.12, score: 1 } })) }
        const faces = frameHeads(track, fps, durationSec, size, [])
        const speech = '오늘 표현을 천천히 소리 내어 연습해요'
        const transcript = { segments: Array.from({ length: 5 }, (_, index) => {
          const start = index * 2
          return { start, end: start + 2, text: speech, language: 'ko',
            words: speech.split(' ').map((text, word) =>
              ({ start: start + word / 3, end: start + (word + 1) / 3, text, p: 1 })) }
        }) }
        for (const set of sets) {
          const applied = applySet(base, set, scenes)
          for (const variant of ['default', 'long']) {
            const items = variant === 'long' ? applied.items.map((item) =>
              ({ ...item, params: longFields(byId.get(item.sceneId), item.params) })) : applied.items
            const { plan } = validatePlan({ ...applied, items }, browser.catalog, {
              durationSec, track: true, transcript: true, mask: true,
            })
            const { layouts } = resolveLayouts(plan, browser.catalog, transcript, faces, fps)
            const times = [...new Set(plan.items.flatMap(({ start, end }) => [
              (start + end) / 2, Math.max(start, (Math.ceil(end * fps - 1e-7) - 1) / fps),
            ]))].sort((a, b) => a - b)
            await render(undefined, set.id, { ...plan, layouts }, variant, { times, transcript, track })
          }
        }
      }
    }
  } finally {
    browser.close()
  }
}

app.disableHardwareAcceleration()
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.setPath('userData', profile)
app.on('window-all-closed', () => {})
app.whenReady().then(async () => {
  const results = []
  if (report) await mkdir(report, { recursive: true })
  const extra = new Map(extraReview ? JSON.parse(await readFile(extraReview, 'utf8')).flatMap(({ label, variant, adjustedAt }) =>
    Number.isFinite(adjustedAt) ? [[label + '/' + variant, adjustedAt]] : []) : [])
  await audit({ width: 1080, height: 1920 }, false, results, extra)
  if (!process.env.SHORTCUT_SCAN_ALL_FRAMES && !process.env.SHORTCUT_REVIEW_ROOT && !overlapMode) {
    await audit({ width: 1080, height: 1350 }, true, results, extra)
  }
  if (report) await writeFile(join(report, 'audit.json'), JSON.stringify(results, null, 2))
  if (overlapMode?.startsWith('verify')) {
    const { cases } = JSON.parse(await readFile(join(__dirname, 'motion-overlap-baseline.json'), 'utf8'))
    assert.equal(results.length, Object.keys(artwork).length * 2)
    assert.equal(Object.keys(cases).length, results.length)
    const additions = results.flatMap(({ label, variant, collisions }) => {
      const baseline = cases[label + '/' + variant]
      assert.ok(Array.isArray(baseline), label + '/' + variant)
      const allowed = new Set(baseline)
      return collisions.filter(({ key }) => !allowed.has(key))
        .map(({ key, time, area }) => `${label} ${variant} ${time.toFixed(2)}초 ${key} (${area}px²)`)
    })
    assert.equal(additions.length, 0, additions.slice(0, 60).join('\n'))
  }
  const failures = results.flatMap(({ label, variant, motionId, violations }) =>
    violations.filter(({ asset, slot, owner, text }) => slot || !decorative[asset ?? motionId ?? label]?.[owner]?.test(text))
      .map(({ asset, slot, owner, text, time }) => `${label} ${asset ?? ''} ${variant} ${time.toFixed(2)}s ${slot || owner} ${text}`))
  assert.equal(failures.length, 0, failures.slice(0, 60).join('\n'))
  console.log(JSON.stringify({ renders: results.length, motion: results.filter(({ label }) => /^M\d+$/u.test(label)).length,
    sets: results.filter(({ label }) => /^(?:S\d+|overseas-(?:daesa|banung|haeseol|haeseol-daesa))$/u.test(label)).length / 2 }))
}).then(() => app.exit(0), (error) => { console.error(error); app.exit(1) })
