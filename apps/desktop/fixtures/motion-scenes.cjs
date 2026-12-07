const assert = require('node:assert/strict')
const { app, BrowserWindow, nativeImage } = require('electron')
const { createHash } = require('node:crypto')
const { mkdir, readFile, writeFile } = require('node:fs/promises')
const { join, resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { openCompositor } = require('../out/main/compositor.js')

const [profile, original, reportFolder] = process.argv.slice(2)
const repository = resolve(__dirname, '../../..')
const fontsDirectory = join(repository, 'packages/scenes/_fonts')
const sampleIds = ['M01', 'M09', 'M21', 'M25', 'M29', 'M34', 'M37', 'M43', 'M45', 'M53', 'M100']
const probes = ['가나다라마바사아자차카타파하가나다라마바사', '{가나다라마바사아자차}|카타파하가나다라마바사']

async function paint(window) {
  await window.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
  return window.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })
}

async function auditMarkup({ directory, module, sample, defaultDuration }, probes) {
  const { safeArea } = await import('/scenes/_kit/safe-area.mjs')
  const { create } = await import('/scenes/' + directory + '/' + module)
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;inset:0;visibility:hidden'
  document.body.append(host)
  const shadow = host.attachShadow({ mode: 'open' })
  const glyphSets = new Map()
  function recordFont(family, weight, text) {
    const font = family.split(',')[0].trim().replaceAll('"', '')
    const key = font + '/' + weight
    if (!glyphSets.has(key)) glyphSets.set(key, new Set())
    for (const letter of text) glyphSets.get(key).add(letter)
  }
  const prototype = CanvasRenderingContext2D.prototype
  const fillText = prototype.fillText
  prototype.fillText = function (text, ...position) {
    const [, weight, family] = /^(?:(\d+)\s+)?[\d.]+px\s+(.+)$/u.exec(this.font) ?? []
    if (family) recordFont(family, weight ?? '400', text)
    return fillText.call(this, text, ...position)
  }
  try {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = '/scenes/' + directory + '/scene.css'
    await new Promise((resolve, reject) => { css.onload = resolve; css.onerror = reject; shadow.append(css) })
    const root = document.createElement('div')
    shadow.append(root)
    const params = sample.items[0].params
    const size = { width: 1080, height: 1920 }
    async function load(values) {
      const scene = create(root, { params: values, duration: defaultDuration, size })
      await scene.ready
      return scene
    }
    const defaults = await load(params)
    const stage = root.querySelector('#stage')
    host.style.visibility = 'visible'

    function recordElementFont(element, text) {
      const { fontFamily, fontWeight } = getComputedStyle(element)
      recordFont(fontFamily, fontWeight, text)
    }
    function textNodes(scope) {
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
      const result = []
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.textContent.trim()) result.push(node)
      }
      return result
    }
    const faults = new Set()
    const hidden = new Set()
    const slotKeys = new Set()
    const last = defaultDuration - 1 / 30
    for (const time of [0, defaultDuration / 4, defaultDuration / 2, last]) {
      defaults.seek(time)
      for (const element of root.querySelectorAll('[data-slot]')) {
        slotKeys.add(element.dataset.slot)
        if (Object.hasOwn(params, element.dataset.slot)) recordElementFont(element, params[element.dataset.slot].replace(/[{}|]/gu, ''))
      }
      for (const node of textNodes(stage)) {
        const parent = node.parentElement
        if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        recordElementFont(parent, node.textContent.replace(/\s/gu, ''))
        if (time !== last) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) {
          if (rect.width < 1 || rect.height < 1) continue
          let { left, right, top, bottom } = rect
          for (let ancestor = parent; ancestor && ancestor !== root; ancestor = ancestor.parentElement) {
            const style = getComputedStyle(ancestor)
            const bounds = ancestor.getBoundingClientRect()
            if (style.overflowX !== 'visible') {
              left = Math.max(left, bounds.left)
              right = Math.min(right, bounds.right)
            }
            if (style.overflowY !== 'visible') {
              top = Math.max(top, bounds.top)
              bottom = Math.min(bottom, bounds.bottom)
            }
          }
          if (right <= left || bottom <= top) continue
          if (top < size.height * safeArea.top || bottom > size.height * (1 - safeArea.bottom) ||
              right > size.width * (1 - safeArea.right)) hidden.add(parent.closest('[data-slot]')?.dataset.slot ?? node.textContent.trim())
        }
      }
    }
    // Timed-only fields can be split into pieces or painted to canvas.
    const animated = Object.entries(params).filter(([key]) => !slotKeys.has(key)).map(([, value]) => value.replace(/[{}|]/gu, ''))
    recordElementFont(stage, animated.join(''))
    const defaultGlyphs = [...glyphSets].map(([key, letters]) => [key, [...letters].join('')])
    const fitting = [...root.querySelectorAll('[data-slot][data-fit]')].map((element) => element.dataset.slot)
    for (const probe of fitting.length ? probes : []) {
      const edited = await load({ ...params, ...Object.fromEntries(fitting.map((key) => [key, probe])) })
      for (const time of [0, defaultDuration / 2, last]) {
        edited.seek(time)
        const elements = [...root.querySelectorAll('[data-slot][data-fit]')]
        const nodes = [...root.querySelectorAll('*')].filter((node) => node instanceof HTMLElement || node instanceof SVGElement)
        const styles = nodes.map((node) => node.style.cssText)
        nodes.forEach((node) => node.style.setProperty('transform', 'none', 'important'))
        for (const element of elements) {
          const lines = []
          for (const node of textNodes(element)) {
            const range = document.createRange()
            range.selectNodeContents(node)
            for (const rect of range.getClientRects()) {
              const middle = rect.top + rect.height / 2
              const line = lines.find(({ top, bottom }) => top < middle && middle < bottom)
              if (line) {
                line.left = Math.min(line.left, rect.left)
                line.right = Math.max(line.right, rect.right)
              } else lines.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom })
            }
          }
          const measured = Math.max(0, ...lines.map(({ right, left }) => right - left))
          const check = element.dataset.fit
          if (measured > Number(check) + 1) faults.add(`${element.dataset.slot} ${measured.toFixed(1)} > ${check}`)
        }
        nodes.forEach((node, index) => { node.style.cssText = styles[index] })
      }
    }
    return { fits: fitting.length, faults: [...faults], hidden: [...hidden], fonts: defaultGlyphs }
  } finally {
    prototype.fillText = fillText
    host.remove()
  }
}

function comparison(first, second, size) {
  const a = first.toBitmap(), b = second.toBitmap()
  const stride = size.width * 4
  const joined = Buffer.alloc(a.length + b.length)
  let total = 0
  for (let index = 0; index < a.length; index += 4) {
    total += Math.abs(a[index] - b[index]) + Math.abs(a[index + 1] - b[index + 1]) + Math.abs(a[index + 2] - b[index + 2])
  }
  for (let offset = 0; offset < a.length; offset += stride) {
    a.copy(joined, offset * 2, offset, offset + stride)
    b.copy(joined, offset * 2 + stride, offset, offset + stride)
  }
  return { diff: total / (size.width * size.height * 3 * 255) * 100,
    combined: nativeImage.createFromBitmap(joined, { width: size.width * 2, height: size.height }).toPNG() }
}

app.disableHardwareAcceleration()
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.setPath('userData', profile)
app.on('window-all-closed', () => {})

app.whenReady().then(async () => {
  const size = { width: 1080, height: 1920 }
  const browser = await openCompositor(repository, size, new AbortController().signal, true)
  const { window, catalog } = browser
  let legacy
  try {
    const scenes = catalog.scenes.filter(({ category }) => category === 'motion')
      .sort((a, b) => Number(a.legacyId.slice(1)) - Number(b.legacyId.slice(1)))
    assert.equal(scenes.length, 100)
    const manifest = JSON.parse(await readFile(join(fontsDirectory, 'sources.json'), 'utf8'))
    const { verifyTextGlyphs } = await import(pathToFileURL(join(repository, 'tools/fonts/scene-glyphs.mjs')))
    const fonts = new Map(await Promise.all(Object.entries(manifest).flatMap(([directory, { family, files }]) =>
      files.map(async ({ file, weight }) => [family + '/' + weight, await readFile(join(fontsDirectory, directory, file))]))))
    const log = []
    const issues = []
    let originals
    if (original) {
      await mkdir(reportFolder, { recursive: true })
      originals = JSON.parse(await readFile(join(original, 'catalog.json'), 'utf8')).assets
      legacy = new BrowserWindow({ show: false, useContentSize: true, ...size, webPreferences: {
        offscreen: true, nodeIntegration: false, contextIsolation: true, sandbox: true, backgroundThrottling: false,
      } })
    }

    let frame = 0
    for (const scene of original ? scenes.filter(({ legacyId }) => sampleIds.includes(legacyId)) : scenes) {
      const { legacyId, defaultDuration: end } = scene
      const plan = { ...scene.sample, output: size }
      const result = await browser.setup(plan)
      assert.deepEqual(result.warnings, [], legacyId)
      const capture = async (time) => {
        const marker = (++frame * 2) ^ 0x6d38c1
        let receive, timer
        try {
          const next = new Promise((resolve, reject) => {
            timer = setTimeout(() => reject(new Error(`${legacyId} ${time}초 화면을 받지 못했습니다.`)), 2000)
            receive = (_event, _dirty, image) => {
              const bytes = image.crop({ x: 0, y: size.height, width: 1, height: 2 }).toBitmap()
              if (bytes.length === 8 && bytes.readUInt32LE(0) === (marker | 0xff000000) >>> 0 &&
                  bytes.readUInt32LE(4) === ((marker ^ 0xffffff) | 0xff000000) >>> 0) {
                resolve(image.crop({ x: 0, y: 0, ...size }))
              }
            }
            window.webContents.on('paint', receive)
          })
          const [image] = await Promise.all([next, browser.seek(time, 'front', frame).then(() => window.webContents.invalidate())])
          return image
        } finally {
          clearTimeout(timer)
          window.webContents.off('paint', receive)
        }
      }
      if (legacy) {
        const { dir } = originals.find(({ id }) => id === legacyId)
        await legacy.loadFile(join(original, dir, 'index.html'))
        await legacy.webContents.executeJavaScript(`new Promise((resolve) => {
          const check = () => window.READY !== false && window.__fit !== false
            ? document.fonts.ready.then(resolve) : requestAnimationFrame(check)
          check()
        })`)
        const diff = []
        for (const [index, time] of [0, end / 2, end - 1 / 30].entries()) {
          await legacy.webContents.executeJavaScript(`window.seek(${time})`)
          const a = await paint(legacy)
          const b = await capture(time)
          const result = comparison(a, b, size)
          diff.push(result.diff)
          await writeFile(join(reportFolder, `${legacyId}-${index + 1}.png`), result.combined)
        }
        log.push({ id: legacyId, group: scene.group, diff })
        continue
      }
      const points = [0, end / 2, end - 1 / 30]
      const hashes = new Map()
      const images = new Map()
      for (const time of [...points.flatMap((time) => [time, time]), points[1], points[0]]) {
        const image = await capture(time)
        const bitmap = image.toBitmap()
        assert.ok(bitmap.some((value, index) => index % 4 === 3 && value === 255), legacyId + ' 빈 화면')
        const hash = createHash('sha256').update(bitmap).digest('hex')
        if (hashes.has(time) && hash !== hashes.get(time)) {
          if (reportFolder) {
            const { diff, combined } = comparison(images.get(time), image, size)
            await writeFile(join(reportFolder, `${legacyId}-repeat-${time.toFixed(4)}.png`), combined)
            issues.push(`${legacyId} 픽셀 ${time} (${diff.toFixed(8)}%)`)
          } else issues.push(`${legacyId} 픽셀 ${time}`)
        }
        hashes.set(time, hash)
        if (reportFolder) images.set(time, image)
      }
      assert.ok(new Set(hashes.values()).size >= 2, legacyId + ' 화면 변화')
      const audit = await window.webContents.executeJavaScript(
        `(${auditMarkup})(${JSON.stringify(scene)}, ${JSON.stringify(probes)})`)
      for (const issue of audit.faults) issues.push(`${legacyId} 글자 폭 ${issue}`)
      for (const [key, chars] of audit.fonts) {
        // Use the drawn font first, followed by the bundled fallback for symbols it omits.
        const [family, weight] = key.split('/')
        const weights = [...fonts.keys()].filter((name) => name.startsWith(family + '/'))
          .sort((a, b) => Math.abs(Number(a.split('/')[1]) - Number(weight)) - Math.abs(Number(b.split('/')[1]) - Number(weight)))
        const font = fonts.get(weights[0])
        const fallback = fonts.get('Pretendard/800')
        if (!font) issues.push(`${legacyId} 알 수 없는 글꼴 ${key}`)
        const missing = [...chars].filter((char) => ![font, fallback].some((candidate) => {
          if (!candidate) return false
          try { verifyTextGlyphs(candidate, [char], key); return true } catch { return false }
        }))
        if (missing.length) issues.push(`${legacyId} ${key} 글자 없음 ${missing.join('')}`)
      }
      log.push({ id: legacyId, fits: audit.fits, hidden: audit.hidden })
    }
    const summary = { scenes: log, issues }
    if (reportFolder) await writeFile(join(reportFolder, original ? 'fidelity.json' : 'audit.json'), JSON.stringify(summary, null, 2))
    console.log(JSON.stringify(summary))
    assert.deepEqual(issues, [])
  } finally {
    legacy?.destroy()
    browser.close()
  }
}).then(() => app.exit(0), (error) => {
  console.error(error)
  app.exit(1)
})
