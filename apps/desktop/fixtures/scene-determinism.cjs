const { app } = require('electron')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { resolve } = require('node:path')
const { textBoxes, overlap } = require('./text-boxes.cjs')
const { openCompositor } = require('../out/main/compositor.js')

async function checkCoverInk(directory, params) {
  const { create } = await import('/scenes/' + directory + '/scene.js')
  const root = document.createElement('div')
  const cover = create(root, { params })
  await cover.ready
  cover.seek(0.5)
  const [moving, fixed] = [...root.querySelectorAll('canvas')].map((canvas) => canvas.getContext('2d'))
  const pixels = (ink, x, y, w, h) => ink.getImageData(x, y, w, h).data
  const hasInk = (data) => data.some((byte, index) => index % 4 === 3 && byte !== 0)
  const rgb = (hex) => hex.match(/[a-f0-9]{2}/gi).map((pair) => Number.parseInt(pair, 16))
  const matches = (data, index, color) => color.every((channel, offset) => Math.abs(channel - data[index + offset]) <= 3) &&
    data[index + 3] > 225
  const hasColor = (data, color) => {
    for (let i = 0; i < data.length; i += 4) if (matches(data, i, color)) return true
    return false
  }
  const luminance = (color) => color.map((n) => n / 255).reduce((sum, n, i) =>
    sum + [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4), 0)
  const contrast = (first, second) => {
    const [a, b] = [luminance(first), luminance(second)].sort((a, b) => b - a)
    return (a + 0.05) / (b + 0.05)
  }

  const panel = params.panel ? [235, 233, 228] : rgb(params.background)
  const y = !params.panel ? 600 : params.titleFont === 'nanum-pen' ? 900 : 940
  const badge = pixels(moving, 120, y + 50, 650, 62)
  const title = pixels(moving, 120, y + 138, 770, 260)
  const sub = pixels(moving, 120, y + 398, 770, 95)
  const footer = pixels(fixed, 110, 1486, 830, 50)
  const badgeInk = rgb(params.badgeColor)
  const badgeFill = rgb(params.badgeBackground)
  const accent = rgb(params.highlightColor)
  const text = rgb(params.panel ? '#191919' : '#FFFFFF')
  const subInk = rgb(params.panel ? '#555555' : '#BEBEBE')
  const white = rgb('#FFFFFF')
  const black = rgb('#000000')
  // Light gold uses a dark outline on the panel. Look for dark edge pixels next to its gold fill.
  const outlined = contrast(accent, panel) < 3
  let edge = false
  for (let i = 0; outlined && i < title.length; i += 4) {
    if (matches(title, i, accent) && [-8, -4, 4, 8, -3080, 3080].some((offset) => matches(title, i + offset, text))) {
      edge = true
      break
    }
  }
  return {
    safe: [moving, fixed].every((ink) => !hasInk(pixels(ink, 940, 0, 140, 1920)) &&
      !hasInk(pixels(ink, 0, 0, 1080, 154)) && !hasInk(pixels(ink, 0, 1536, 1080, 384))),
    badge: hasColor(badge, badgeInk) && hasColor(badge, badgeFill) && contrast(badgeInk, badgeFill) >= 4.5,
    title: hasColor(title, text) && contrast(text, panel) >= 3,
    highlight: hasColor(title, accent) && (!outlined || (edge && contrast(accent, text) >= 3)),
    sub: hasColor(sub, subInk) && contrast(subInk, panel) >= 4.5,
    footer: hasColor(footer, white) && hasColor(footer, black) && contrast(white, black) >= 4.5,
  }
}

async function inspectBatchText(textBoxes, overlap, { directory, module, params, size, layout, stillSample, samples, companionTop }) {
  const { create } = await import('/scenes/' + directory + '/' + module)
  const { applyTheme } = await import('/scenes/_kit/theme.mjs')
  const { create: createCaption } = await import('/scenes/caption/pop/scene.js')
  const { create: createTitle } = await import('/scenes/title/hook/scene.js')
  const issues = []
  for (const [slot, text] of samples) {
    const stage = document.createElement('div')
    stage.style.cssText = 'position:absolute;inset:0'
    const theme = applyTheme(stage.style, { preset: 'clean' })
    document.body.append(stage)
    const mount = (bounds = { x: 0, y: 0, width: 1, height: 1 }) => {
      const node = document.createElement('div')
      node.style.cssText = `position:absolute;left:${bounds.x * size.width}px;top:${bounds.y * size.height}px;
        width:${bounds.width * size.width}px;height:${bounds.height * size.height}px`
      stage.append(node)
      return node
    }
    try {
      const options = slot ? { ...params, [slot]: text } : params
      if (slot === 'hl') options.text = text
      const host = mount(layout)
      const effect = create(host, { params: options, theme, size, layout, start: 0, duration: 3,
        stills: Array(10).fill(stillSample), face: () => ({ cx: .5, cy: .52, w: .18 }), random: () => .5 })
      const titleBox = { x: .12, y: companionTop, width: .76, height: .05, scale: .45 }
      const captionBox = { ...titleBox, y: companionTop + .075 }
      const titleHost = mount(titleBox)
      const captionHost = mount(captionBox)
      const title = createTitle(titleHost, { params: { text: '함께 보이는 제목' }, theme, size, layout: titleBox })
      const captionText = '함께 보이는 자막'
      const words = captionText.split(' ').map((text, index) => ({ text, start: index * 0.2, end: index < 2 ? (index + 1) * 0.2 : 3 }))
      const caption = createCaption(captionHost, { params: {}, theme, size, layout: captionBox, duration: 3,
        transcript: { words, segments: [{ text: captionText, start: 0, end: 3, words }] } })
      await Promise.all([effect.ready, title.ready, caption.ready])
      await document.fonts.ready
      for (const time of [0.7, 1.5, 2.4]) {
        effect.seek(time)
        title.seek(time)
        caption.seek(time)
        const boxes = new Map()
        for (const { text, bounds } of textBoxes(stage, true)) {
          if (bounds.length > 1) issues.push(`단어가 갈라졌습니다. ${text} / ${slot ?? '기본값'} / ${time}초`)
        }
        for (const { owner, bounds } of textBoxes(stage)) {
          boxes.set(owner, [...boxes.get(owner) ?? [], ...bounds])
        }
        for (const [item, container] of [['효과', host], ['제목', titleHost], ['자막', captionHost]]) {
          if (![...boxes.keys()].some((owner) => container.contains(owner))) {
            issues.push(`보이는 글자 상자가 없습니다. ${item} / ${slot ?? '기본값'} / ${time}초`)
          }
        }
        if (overlap([...boxes.values()])) {
          issues.push(`동시에 보이는 글자 상자가 겹쳤습니다. ${slot ?? '기본값'} / ${time}초`)
        }
      }
    } finally {
      stage.remove()
    }
  }
  return issues
}

app.disableHardwareAcceleration()
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.setPath('userData', process.argv[2])
app.on('window-all-closed', () => {})

app.whenReady().then(async () => {
  const output = { width: 360, height: 640 }
  const transcript = { segments: [{
    start: 0.15, end: 1.45, language: 'en', text: 'Practice a little every day.',
    words: ['Practice', 'a', 'little', 'every', 'day.'].map((text, index) => ({
      start: 0.15 + index * 0.24, end: 0.38 + index * 0.24, text, p: 1,
    })),
  }, {
    start: 1.48, end: 1.94, language: 'ko', text: '조금씩 해요!',
    words: [{ start: 1.48, end: 1.67, text: '조금씩', p: 1 }, { start: 1.67, end: 1.94, text: '해요!', p: 1 }],
  }] }
  const track = { fps: 30, frames: Array.from({ length: 60 }, () => ({
    face: { cx: 0.5, cy: 0.83, w: 0.15, h: 0.2, score: 1 },
  })) }
  const compositor = await openCompositor(resolve(__dirname, '../../..'), output, new AbortController().signal)
  try {
    const overlays = compositor.catalog.scenes.filter(({ kind, category }) => kind === 'overlay' && category !== 'motion')
    const fullFrame = new Set(['fx.dot-reveal', 'fx.face-lock', 'fx.film-frame', 'fx.flash', 'fx.freeze', 'fx.light-leak',
      'fx.spotlight', 'fx.tunnel', 'fx.vhs-frame', 'fx.wipe-handle', 'prop.broll-split', 'title.headline-card',
      'ui.delete-glitch', 'ui.profile-grid', 'ui.reel-frame',
      // AD-92: these four scenes include the frame/title band and bottom credit.
      // Their dialogue/narration/emphasis are internal elements, not separate scenes.
      // Do not exempt future overseas caption scenes by prefix.
      'overseas.daesa', 'overseas.banung', 'overseas.haeseol', 'overseas.haeseol-daesa'])
    const stillSample = '/scenes/_media/photos/001.jpg'
    assert.ok(overlays.length)
    async function capture(scene, time, checkBounds = false, bitmapOnly = false,
      layer = scene.layerHint === 'behind' && scene.behindMask === 'head' ? 'head' : scene.layerHint) {
      await compositor.seek(time, layer)
      await compositor.window.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
      const image = await compositor.window.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })
      assert.deepEqual(image.getSize(), output)
      const bitmap = image.toBitmap()
      if (checkBounds) {
        let minY = output.height, maxY = 0, maxX = 0
        for (let index = 3; index < bitmap.length; index += 4) {
          if (bitmap[index] < 100) continue
          const pixel = (index - 3) / 4
          const y = Math.floor(pixel / output.width)
          minY = Math.min(minY, y)
          maxY = Math.max(maxY, y)
          maxX = Math.max(maxX, pixel % output.width)
        }
        assert.ok(maxY > minY, `${scene.id} 표본이 비었습니다.`)
        if (scene.layerHint === 'front' && !fullFrame.has(scene.id) && !/^(?:full|fx\.title-basic|caption\.basic|title\.quote)/u.test(scene.id)) {
          assert.ok(minY >= output.height * 0.08 - 1 && maxY < output.height * 0.8 && maxX < output.width * 0.88,
            `${scene.id} 안전 영역: ${minY}, ${maxY}, ${maxX}`)
        }
        if (/^caption\.(box|pop|dual)$/u.test(scene.id)) assert.ok(maxY < output.height * 0.73, `${scene.id} 얼굴 가림`)
      }
      if (bitmapOnly) return bitmap
      return createHash('sha256').update(bitmap).digest('hex')
    }
    async function checkCaptionSpacing(scene) {
      const rendered = await compositor.window.webContents.executeJavaScript(`(async ({ directory, module, output }) => {
        const { create } = await import('/scenes/' + directory + '/' + module)
        const host = document.createElement('div')
        host.style.cssText = 'position:absolute;inset:0'
        document.body.append(host)
        const root = host.attachShadow({ mode: 'open' })
        if (directory.endsWith('/basic')) {
          const css = document.createElement('link')
          css.rel = 'stylesheet'
          css.href = '/scenes/' + directory + '/scene.css'
          const loaded = new Promise((resolve, reject) => { css.onload = resolve; css.onerror = reject })
          root.append(css)
          await loaded
        }
        const content = document.createElement('div')
        root.append(content)
        const english = 'Practice a little'
        const korean = '매일 조금씩 연습해요'
        const words = (text, start) => text.split(' ').map((text, index) => ({
          text, start: start + index * 0.24, end: start + (index + 1) * 0.24,
        }))
        const instance = create(content, {
          params: { emphasis: ['조금씩'], meanings: [{ start: 0, end: 0.8, text: korean }] },
          size: output, face: () => null, transcript: {
            words: [...words(english, 0), ...words(korean, 2)],
            segments: [{ start: 0, end: 0.8, text: english, language: 'en' }],
          },
        })
        await instance.ready
        const samples = []
        for (const t of directory.endsWith('/dual') ? [0.25] : [0.25, 2.25]) {
          instance.seek(t)
          const text = content.innerText.trim().replace(/\\s+/gu, ' ')
          const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT)
          const spaces = []
          while (walker.nextNode()) {
            const node = walker.currentNode
            for (const match of node.data.matchAll(/ /gu)) {
              const range = document.createRange()
              range.setStart(node, match.index)
              range.setEnd(node, match.index + 1)
              spaces.push(range.getBoundingClientRect().width)
            }
          }
          const spans = Array.from(content.querySelectorAll('span > span, div > span'))
          const popClearance = directory.endsWith('/pop') ? spans.slice(1).map((word, index) => {
            const previous = spans[index].getBoundingClientRect()
            const current = word.getBoundingClientRect()
            return current.x - previous.right
          }) : []
          samples.push({ text, spaces, popClearance })
        }
        host.remove()
        return samples
      })(${JSON.stringify({ directory: scene.directory, module: scene.module, output })})`)
      const expected = scene.id === 'caption.dual'
        ? ['Practice a little 매일 조금씩 연습해요']
        : ['Practice a little', '매일 조금씩 연습해요']
      assert.deepEqual(rendered.map(({ text }) => text), expected, scene.id)
      for (const { spaces, popClearance } of rendered) {
        assert.ok(spaces.length >= 2 && spaces.every((width) => width > 0), JSON.stringify({ scene: scene.id, spaces }))
        assert.ok(popClearance.every((gap) => gap > 0), JSON.stringify({ scene: scene.id, popClearance }))
      }
    }
    const longText = '매일 한국어와 영어를 조금씩 소리 내어 읽는 연습을 해요. Practice speaking clearly with a friend every day.'
    const glassRatios = await compositor.window.webContents.executeJavaScript(`(async (size) => {
      const { create } = await import('/scenes/chart/glass-graph/scene.js')
      const surfaces = []
      for (const [look, part] of [['card', 'back'], ['shoulder', 'back'], ['bento', 'back'], ['bento', 'front']]) {
        for (const height of [.36, .095]) {
          const layout = { x: .12, y: .08, width: .76, height }
          const host = document.createElement('div')
          host.style.cssText = 'position:absolute;inset:0'
          document.body.append(host)
          const effect = create(host, {
            layout, size, face: () => null, duration: 3,
            params: { look, part, text: '저장 수|댓글 수', to: '12K|23K', bars: '12|23', kpi: '12K', donut: '29%' },
          })
          await effect.ready
          effect.seek(1.65)
          const sizes = [...host.querySelectorAll('canvas')].map((canvas) => {
            const { width, height } = canvas.getBoundingClientRect()
            return { width, height }
          })
          surfaces.push(sizes)
          host.remove()
        }
      }
      return surfaces
    })(${JSON.stringify(output)})`)
    const originalRatios = [[.74 / .46], [1760 / 1056], [.9 * output.width / (.3 * output.height)], [1, 1 / .56, 1 / 1.3]]
    for (const [index, ratios] of originalRatios.entries()) {
      const [roomy, tight] = glassRatios.slice(index * 2, index * 2 + 2)
      assert.equal(roomy.length, ratios.length)
      assert.equal(tight.length, ratios.length)
      for (const [tile, ratio] of ratios.entries()) {
        for (const { width, height } of [roomy[tile], tight[tile]]) {
          assert.ok(Math.abs(width / height - ratio) < .005, JSON.stringify({ index, tile, width, height, ratio }))
        }
        assert.ok(tight[tile].width < roomy[tile].width && tight[tile].height < roomy[tile].height)
      }
    }
    const textCases = [
      ['fx.face-lock', { part: 'tag' }, true], ['fx.spotlight', { part: 'word', mode: 'spot' }, true],
      ['fx.spotlight', { part: 'word', mode: 'sparkle' }, true], ['fx.freeze', {}, false],
      ['fx.freeze', { part: 'title', style: 'title' }, true], ['fx.film-frame', {}, false],
      ['fx.vhs-frame', {}, false], ['fx.wipe-handle', {}, false], ['title.behind', {}, true],
      ['title.headline-card', {}, false], ['prop.broll-split', {}, false],
      ['ui.delete-glitch', {}, false], ['ui.profile-grid', {}, false], ['ui.reel-frame', {}, false],
    ]
    const korean = '오늘의 표현을 매일매일 읽으면서 한국어와 영어를 말하는 연습을 해요'
    for (const [id, override, placed] of textCases) {
      const scene = overlays.find((entry) => entry.id === id)
      const params = { ...scene.sample.items[0].params, ...override }
      const samples = [[null, ''], ...scene.textSlots.flatMap((slot) => [
        [slot, korean], [slot, `${korean}\n초장문한글단어줄바꿈검사표현을 다시 말해요`],
      ])]
      const layout = placed ? { x: .12, y: .18, width: .76, height: .15, scale: 1 } : undefined
      const companionTop = { 'prop.broll-split': .47, 'ui.profile-grid': .39, 'ui.reel-frame': .22 }[id] ?? .42
      const issues = await compositor.window.webContents.executeJavaScript(
        `(${inspectBatchText})(${textBoxes}, ${overlap}, ${JSON.stringify({ directory: scene.directory, module: scene.module,
          params, size: output, layout, stillSample, samples, companionTop })})`)
      assert.deepEqual(issues, [], `${id}/${JSON.stringify(override)}`)
    }
    const markupScenes = compositor.catalog.scenes.filter(({ id, textSlots }) =>
      id.startsWith('title.') ? textSlots.includes('text')
        : /^(?:caption\.|fx\.title-basic$|full\.title-card$|(?:card|expr)\.compare$|card\.cover$)/u.test(id))
    for (const { id: preset } of compositor.catalog.looks) {
      const results = await compositor.window.webContents.executeJavaScript(`(async ({ scenes, preset, size }) => {
        const { applyTheme } = await import('/scenes/_kit/theme.mjs')
        const text = '보통 {강조}'
        const marks = []
        for (const scene of scenes) {
          const host = document.createElement('div')
          host.style.cssText = 'position:absolute;inset:0'
          const theme = applyTheme(host.style, { preset })
          const shadow = host.attachShadow({ mode: 'open' })
          document.body.append(host)
          const root = document.createElement('div')
          shadow.append(root)
          if (scene.css) {
            const css = document.createElement('link')
            css.rel = 'stylesheet'
            css.href = '/scenes/' + scene.directory + '/' + scene.css
            const loaded = new Promise((resolve, reject) => { css.onload = resolve; css.onerror = reject })
            shadow.prepend(css)
            await loaded
          }
          const words = [{ text: '보통', start: 0, end: .3 }, { text: '{강조}', start: .3, end: 2 }]
          const { create } = await import('/scenes/' + scene.directory + '/' + scene.module)
          const effect = create(root, {
            size, theme, start: 0, duration: 3, hookEnd: 5, random: () => .5, face: () => null,
            params: { text, title: text, subtitle: '설명', tag: '보기', good: text, bad: '다른 말', note: '설명', correct: text, autoEmphasis: 'none' },
            transcript: { words, segments: [{ language: 'en', text, start: 0, end: 2, words }] },
          })
          await effect.ready
          effect.seek(1.6)
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
          const visible = []
          while (walker.nextNode()) {
            const node = walker.currentNode
            const style = getComputedStyle(node.parentElement)
            if (style.visibility === 'hidden' || !node.parentElement.getClientRects().length) continue
            visible.push({ text: node.data, color: style.color, marked: style.backgroundImage !== 'none' })
          }
          const ordinary = visible.find(({ text }) => text.includes('통'))
          const probe = document.createElement('span')
          probe.style.color = 'var(--sc-accent-on-video)'
          root.append(probe)
          const videoAccent = getComputedStyle(probe).color
          const highlighted = visible.some(({ text, color, marked }) => /강|조/u.test(text) &&
            (marked || (ordinary ? color !== ordinary.color : color === videoAccent)))
          marks.push({ id: scene.id, text: visible.map(({ text }) => text).join(''), highlighted, visible })
          host.remove()
        }
        return marks
      })(${JSON.stringify({ scenes: markupScenes, preset, size: output })})`)
      for (const { id, text, highlighted, visible } of results) {
        assert.doesNotMatch(text, /[{}]/u, `${preset}/${id}`)
        assert.match(text, /강조/u, `${preset}/${id}`)
        assert.ok(highlighted, `${preset}/${id} ${JSON.stringify(visible)}`)
      }
    }
    for (const scene of overlays) {
      const item = scene.sample?.items[0] ?? { id: 'sample', sceneId: scene.id, start: 0, end: 2, params: {} }
      const plan = { seed: 42, output, items: [item],
        ...(scene.id !== 'fx.freeze' && fullFrame.has(scene.id) && scene.stills &&
          { stills: { [item.id]: Array.from({ length: scene.stills[0].count ?? 1 }, () => stillSample) } }) }
      if (scene.id === 'full.broll-cover') {
        const finished = new Set()
        for (const { id, params } of scene.presets) {
          const preset = { ...plan, items: [{ ...item, params }] }
          assert.deepEqual((await compositor.setup(preset, transcript, track)).warnings, [], id)
          const hashes = []
          for (const time of [0.15, 0.5, 0.15, 0.5, item.end - 1 / 30]) {
            hashes.push(await capture(scene, time, hashes.length === 1))
          }
          const [early, final, repeated, settled, last] = hashes
          assert.notEqual(early, final, id)
          assert.equal(early, repeated, id)
          assert.equal(final, settled, id)
          assert.equal(final, last, id)
          const ink = await compositor.window.webContents.executeJavaScript(
            `(${checkCoverInk})(${JSON.stringify(scene.directory)}, ${JSON.stringify(params)})`)
          for (const [check, pass] of Object.entries(ink)) assert.ok(pass, `${id} ${check}`)
          finished.add(final)
          console.log(`${scene.id}/${id}: ${early} ${final}`)
        }
        assert.equal(finished.size, 6)
        continue
      }
      const time = scene.sampleAt ?? 0.7
      const alternate = scene.id === 'fx.title-basic' ? 0.2 : Math.min(item.end - 0.02, time + 0.4)
      assert.deepEqual((await compositor.setup(plan, transcript, track)).warnings, [])
      const hashes = []
      for (const t of [time, alternate, time, alternate]) hashes.push(await capture(scene, t, hashes.length === 0))
      assert.equal(hashes[0], hashes[2], scene.id)
      assert.equal(hashes[1], hashes[3], scene.id)
      if (fullFrame.has(scene.id) && scene.textSlots.length) {
        const part = { 'fx.face-lock': 'tag', 'fx.spotlight': 'word', 'fx.freeze': 'title' }[scene.id]
        const params = { ...item.params, ...(part && { part }), ...(scene.id === 'fx.freeze' && { style: 'title' }) }
        const samples = [longText, `${longText.split('.')[0]}\n연습한 영어 표현을 문장으로 말해요.`]
        for (const key of scene.textSlots) for (const text of samples) {
          const variant = { ...plan, items: [{ ...item, params: { ...params, [key]: text } }],
            ...(part && { layouts: [[{ start: item.start, end: item.end,
              box: { x: 0.12, y: 0.19, width: 0.76, height: 0.13, scale: 1 } }]] }) }
          assert.deepEqual((await compositor.setup(variant, transcript, track)).warnings, [], `${scene.id}/${key}`)
          const first = await capture(scene, time)
          await capture(scene, item.end - 1 / 30)
          await capture(scene, item.start)
          assert.equal(await capture(scene, time), first, `${scene.id}/${key}`)
        }
      }
      if (['caption.basic', 'caption.pop', 'fx.title-basic'].includes(scene.id)) assert.notEqual(hashes[0], hashes[1], scene.id)
      if (scene.id.startsWith('title.') && scene.textSlots.includes('text')) {
        const longPlan = { ...plan, items: [{ ...item, params: { text: longText } }] }
        assert.deepEqual((await compositor.setup(longPlan, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, time, true), hashes[0], scene.id)
      }
      if (/^(expr\.|cta\.|fx\.(counter|highlight))/u.test(scene.id)) {
        const params = Object.fromEntries(scene.textSlots.map((key) =>
          key.endsWith('[]') ? [key.slice(0, -2), [longText, longText]] : [key, longText]))
        const longPlan = { ...plan, items: [{ ...item, params }] }
        assert.deepEqual((await compositor.setup(longPlan, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, time, true), hashes[0], scene.id)
      }
      if (scene.id.startsWith('full.')) {
        const base = await capture(scene, 0, false, true)
        const active = await capture(scene, time, false, true)
        let changes = 0
        for (let i = 0; i < base.length; i += 4) {
          if (base.subarray(i, i + 4).equals(active.subarray(i, i + 4))) continue
          changes++
          const x = (i / 4) % output.width
          const y = Math.floor(i / 4 / output.width)
          assert.ok(x <= Math.ceil(output.width * 0.88) && y >= Math.floor(output.height * 0.08) && y < output.height * 0.8,
            `${scene.id} 전체 화면 글자 가림 영역: ${x}, ${y}`)
        }
        assert.ok(changes > 100, scene.id)
        if (scene.id === 'full.compare-panels') {
          const measured = await compositor.window.webContents.executeJavaScript(`(async ({ directory, module }) => {
            const { create } = await import('/scenes/' + directory + '/' + module)
            const copy = ['처음부터 이해돼요', '다시 보면 이해돼요', '설명만으로 어려워요']
            const labels = ['Excellent', 'Good', 'Bad']
            const samples = []
            for (const width of [1080, 540]) for (const covered of [false, true]) {
              const root = document.createElement('div')
              document.body.append(root)
              const height = width * 16 / 9
              const headGuards = labels.map((_, row) => covered
                ? { x: 0.08, y: row / 3, width: 0.84, height: 1 / 3 }
                : { x: 0.46, y: row / 3, width: 0.43, height: 0.29 })
              try {
                const view = create(root, { size: { width, height }, headGuards, duration: 2,
                  params: { text: copy.join('|'), ticks: '', topLabel: labels[0], middleLabel: labels[1], bottomLabel: labels[2] } })
                await view.ready
                // Check during the entry effect as well as after the fade.
                for (const time of [0.04, 1]) {
                  view.seek(time)
                  const rows = labels.map((label, index) => {
                    const rating = [...root.querySelectorAll('div')].find((node) => node.textContent === label)
                    const explanation = [...rating.parentElement.children].find((node) => node.textContent === copy[index])
                    const actual = (node) => {
                      const font = Number.parseFloat(getComputedStyle(node).fontSize)
                      let scale = 1
                      for (let current = node; current !== root; current = current.parentElement) {
                        const style = getComputedStyle(current)
                        if (style.scale !== 'none') scale *= Number.parseFloat(style.scale)
                        if (style.transform !== 'none') scale *= new DOMMatrix(style.transform).a
                      }
                      return font * scale * 1080 / width
                    }
                    const background = getComputedStyle(rating.parentElement).backgroundColor
                    return { explanation: actual(explanation), rating: actual(rating), visible: rating.offsetWidth > 0,
                      strip: background !== 'rgba(0, 0, 0, 0)' && background !== 'transparent',
                      bottomGap: (index + 1) * height / 3 - rating.parentElement.getBoundingClientRect().bottom }
                  })
                  samples.push({ covered, rows })
                }
              } finally { root.remove() }
            }
            return samples
          })(${JSON.stringify({ directory: scene.directory, module: scene.module })})`)
          for (const { covered, rows } of measured) {
            for (const [index, row] of rows.entries()) {
              assert.ok(row.visible && row.explanation >= 40 - .1 && row.rating >= 56 - .1,
                `R116 ${index + 1}번째 칸 글자 크기 ${JSON.stringify(row)}`)
              assert.equal(row.strip, covered, `R116 ${index + 1}번째 칸 배경 띠`)
              if (covered) assert.ok(row.bottomGap >= 0 && row.bottomGap < 12, `R116 ${index + 1}번째 칸 아래쪽 띠`)
            }
          }
        }
        if (scene.id === 'full.chat') {
          assert.notEqual(await capture(scene, 0.71), await capture(scene, 0.73), '지정한 시각에 답장 표시')
        }
      }
      if (scene.id === 'expr.quiz') {
        assert.deepEqual((await compositor.setup(plan, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, 1.29), await capture(scene, 1.31), '정해진 시각에 정답 공개')
      }
      if (scene.id === 'expr.compare') {
        const readColors = (pixels) => {
          let red = 0, green = 0
          for (let i = 0; i < pixels.length; i += 4) {
            const [b, g, r, a] = pixels.subarray(i, i + 4)
            if (a < 200) continue
            if (r > 210 && g < 100 && b < 100) red++
            if (g > 160 && r < 90 && b < 120) green++
          }
          return { red, green }
        }
        for (const preset of ['clean', 'bold', 'friendly', 'mono']) {
          await compositor.setup({ ...plan, theme: { preset } }, transcript, track)
          const early = readColors(await capture(scene, 0.59, false, true))
          const both = readColors(await capture(scene, 0.85, false, true))
          assert.ok(early.red > 100 && early.green === 0 && both.red > 100 && both.green > 100, preset)
          const reversed = { ...plan, theme: { preset }, items: [{ ...item, params: { ...item.params, order: 'rightFirst' } }] }
          await compositor.setup(reversed, transcript, track)
          const flipped = readColors(await capture(scene, 0.59, false, true))
          assert.ok(flipped.green > 100 && flipped.red === 0, preset)
        }
      }
      if (scene.id === 'caption.dual') {
        const withoutMeaning = { ...plan, items: [{ ...item, params: {} }] }
        assert.deepEqual((await compositor.setup(withoutMeaning, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, time, true), hashes[0], '한국어 뜻이 빠져도 영어 자막을 표시합니다.')
        const longMeaning = { ...plan, items: [{ ...item, params: { meanings: [{ start: 0, end: 1.4, text: longText }] } }] }
        assert.deepEqual((await compositor.setup(longMeaning, transcript, track)).warnings, [])
        await capture(scene, time, true)
      }
      if (scene.layout && scene.layerHint === 'front' &&
          Object.entries(scene.layout.when ?? {}).every(([key, value]) => item.params[key] === value)) {
        const box = { x: 0.04, y: 0.08, width: 0.79, height: 0.32, scale: 0.65 }
        const fixed = { ...plan, ...(scene.id === 'title.quote' && { measureInk: true }),
          layouts: [[{ start: item.start, end: item.end, box }]] }
        assert.deepEqual((await compositor.setup(fixed, transcript, track)).warnings, [])
        const pixels = await capture(scene, time, false, true)
        let count = 0
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i] < 100) continue
          count++
          const index = (i - 3) / 4
          const x = index % output.width
          const y = Math.floor(index / output.width)
          assert.ok(x >= Math.floor(box.x * output.width) && x < Math.ceil((box.x + box.width) * output.width) &&
            y >= Math.floor(box.y * output.height) && y < Math.ceil((box.y + box.height) * output.height), scene.id)
        }
        assert.ok(count > 0, scene.id)
      }
      if (scene.id.startsWith('caption.')) await checkCaptionSpacing(scene)
      if (/^(?:caption\.|title\.|fx\.title-basic$)/u.test(scene.id)) {
        for (const { id: preset } of compositor.catalog.looks) {
          const themed = { ...plan, theme: { preset } }
          assert.deepEqual((await compositor.setup(themed, transcript, track)).warnings, [], `${scene.id}/${preset}`)
          const first = await capture(scene, time, true)
          await capture(scene, alternate)
          assert.equal(await capture(scene, time), first, `${scene.id}/${preset}`)
        }
      }
      console.log(`${scene.id}: ${hashes[0]} ${hashes[1]}`)
    }
    const batch = new Set('R01 R02 R04 R11 R12 R13 R17 R22 R26 R28 R29 R31 R34 R36 R38 R44 R48 R51 R77 R78 R79 R80 R81 R82 R83 R84 R85 R86 R87 R88 R89 R90 R92 R93 R94 R95 R96 R97 R98 R114 R115'.split(' '))
    const variants = overlays.filter(({ id }) => /^(?:prop|ui|cta)\./u.test(id))
      .flatMap((scene) => [scene, ...(scene.presets ?? [])].filter(({ legacyId }) => batch.has(legacyId))
        .map((variant) => ({ scene, preset: variant === scene ? undefined : variant, legacyId: variant.legacyId })))
    assert.equal(variants.length, batch.size)
    const middleTrack = { ...track, frames: track.frames.map(({ face }) => ({ face: { ...face, cy: .44 } })) }
    await compositor.window.webContents.executeJavaScript(`{
      const attach = Element.prototype.attachShadow
      Element.prototype.attachShadow = function (options) { return attach.call(this, { ...options, mode: 'open' }) }
      void 0
    }`)
    function textInk(wholeWords = false) {
      return compositor.window.webContents.executeJavaScript(`((read, words) =>
        [...document.querySelectorAll('.item')].flatMap((host, item) =>
          host.shadowRoot && !host.hidden && !host.parentElement.hidden
            ? read(host.shadowRoot, words).map(({ text, bounds }) => ({ item, text, bounds })) : [])
        )(${textBoxes}, ${wholeWords})`)
    }
    for (const cta of ['cta.comment', 'cta.follow']) {
      const scene = overlays.find(({ id }) => id === cta)
      const preset = scene.presets.find(({ legacyId }) => legacyId === (cta === 'cta.comment' ? 'R12' : 'R13'))
      const effect = { id: 'effect', sceneId: cta, start: 0, end: 3, layer: preset.layer,
        behindMask: scene.behindMask, params: preset.options, presetId: preset.id }
      const title = { id: 'title', sceneId: 'title.behind', start: 0, end: 3, layer: 'behind', behindMask: 'head',
        params: { text: '연습할 영어 표현' } }
      const caption = { id: 'caption', sceneId: 'caption.box', start: 0, end: 3, layer: 'front', params: {} }
      const box = (x, y, width, height, scale) => [{ start: 0, end: 3, box: { x, y, width, height, scale } }]
      const layouts = [undefined, box(.12, .08, .76, .095, .47), box(.12, .672, .76, .116, .55)]
      assert.deepEqual((await compositor.setup({ seed: 42, output, items: [effect, title, caption], layouts }, transcript, middleTrack)).warnings, [])
      for (const t of [.55, 1.3, 1.7]) {
        const boards = Array.from({ length: 3 }, () => [])
        for (const layer of ['head', 'front']) {
          await compositor.seek(t, layer)
          for (const { item, bounds } of await textInk()) boards[item].push(...bounds)
        }
        assert.ok(boards.every((bounds) => bounds.length > 0), `${cta} ${t}`)
        if (cta === 'cta.comment') {
          const { face } = middleTrack.frames[0]
          const mask = { left: (face.cx - face.w * .7) * output.width, right: (face.cx + face.w * .7) * output.width,
            top: (face.cy - face.h * 1.1) * output.height, bottom: (face.cy + face.h * .5) * output.height }
          const area = (rect) => (rect.right - rect.left) * (rect.bottom - rect.top)
          const ink = boards[0].reduce((total, rect) => total + area(rect), 0)
          const covered = boards[0].reduce((total, rect) => total +
            Math.max(0, Math.min(rect.right, mask.right) - Math.max(rect.left, mask.left)) *
            Math.max(0, Math.min(rect.bottom, mask.bottom) - Math.max(rect.top, mask.top)), 0)
          assert.ok(1 - covered / ink >= .7, `${cta} ${t} 머리 뒤 글자 노출`)
        }
        const collision = overlap(boards, .5)
        assert.equal(collision, undefined, `${cta} ${t} 겹치는 글자 상자 ${JSON.stringify(collision)}`)
      }
    }
    console.log('댓글창·팔로우 카드와 머리 뒤 제목·자막의 글자 겹침 6장 및 머리 뒤 글자 노출 확인')
    let slots = 0
    for (const { scene, preset, legacyId } of variants) {
      const exemplar = scene.sample.items.find(({ sceneId }) => sceneId === scene.id)
      const sample = { ...exemplar, end: 3.4, layer: preset?.layer ?? scene.layerHint,
        ...(preset && { presetId: preset.id, params: preset.options }) }
      function build(itemsParams) {
        const item = { ...sample, params: itemsParams }
        const parts = (scene.companions ?? []).filter(({ sceneId }) => sceneId === scene.id).map((companion, index) => ({
          ...item, id: `part-${index}`, layer: companion.layer, behindMask: companion.behindMask ?? 'person',
          params: { ...itemsParams, ...companion.params },
        }))
        return { seed: 42, output, items: [item, ...parts] }
      }
      const plan = build(sample.params)
      const layerFor = ({ layer, behindMask = scene.behindMask }) => layer === 'behind' && behindMask === 'head' ? 'head' : layer
      const layers = [...new Set(plan.items.map(layerFor))]
      async function hash(t) {
        const hashes = []
        for (const layer of layers) hashes.push(await capture(scene, t, false, false, layer))
        return hashes
      }
      assert.deepEqual((await compositor.setup(plan, transcript, middleTrack)).warnings, [], legacyId)
      const first = await hash(.3)
      await hash(3.2)
      const middle = await hash(1.8)
      assert.deepEqual(await hash(1.8), middle, legacyId)
      assert.deepEqual(await hash(.3), first, legacyId)
      if (['R90', 'R94', 'R95'].includes(legacyId)) await capture(scene, 2.4, true)
      for (const slot of scene.textSlots) {
        const limit = scene.options.properties[slot]?.maxLength ?? 100
        for (const text of ['한글로적은긴문장으로영어표현을연습해요', '매일 조금씩 영어 표현을 연습해요\n친구와 소리 내어 이야기해요']) {
          assert.deepEqual((await compositor.setup(build({ ...sample.params, [slot]: text.slice(0, limit) }), transcript, middleTrack)).warnings,
            [], `${legacyId}/${slot}`)
          for (const layer of layers) {
            await capture(scene, legacyId === 'R12' ? 3.05 : 2.4, false, false, layer)
            for (const { text, bounds } of await textInk(true)) {
              assert.ok(bounds.length <= 1, `${legacyId}/${slot} 단어 중간 줄바꿈 ${text}`)
            }
          }
          slots++
        }
      }
    }
    console.log(`UI·소품 ${variants.length}편 시작·끝·중간·되감기와 한글 입력 ${slots}건 확인`)
  } finally {
    compositor.close()
  }
}).then(() => app.exit(0), (error) => {
  console.error(error)
  app.exit(1)
})
