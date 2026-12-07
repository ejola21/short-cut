// 릴리컷 모션 에셋의 시간 계산과 글자 처리를 장면별로 실행한다.
const fonts = ["600 40px Pretendard", "800 40px Pretendard", "900 40px Pretendard",
  "700 40px Galmuri11", "900 40px Noto Serif KR"]

export function createMotion(root, ctx, { markup, defaults, overrides, seconds }, initialize) {
  root.innerHTML = markup
  const stage = root.querySelector("#stage")
  const ruler = document.createElement("span")
  ruler.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;white-space:nowrap;display:inline-block"
  stage.append(ruler)
  const M = {}
  M.clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  M.lerp = (a, b, k) => a + (b - a) * k;
  M.prog = (t, start, dur) => M.clamp((t - start) / dur);                 // start 부터 dur 초 동안 0→1
  M.out = x => 1 - Math.pow(1 - M.clamp(x), 3);                           // 빠르게 시작해 부드럽게 멈춤
  M.out5 = x => 1 - Math.pow(1 - M.clamp(x), 5);
  M.inout = x => { x = M.clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  M.back = x => { x = M.clamp(x); const s = 1.7; x -= 1; return x * x * ((s + 1) * x + s) + 1; };   // 살짝 넘쳤다 돌아옴
  M.spring = x => { x = M.clamp(x); return 1 - Math.exp(-6 * x) * Math.cos(9 * x); };                  // 통통 튐
  M.$ = (selector, scope = root) => scope.querySelector(selector)
  M.$$ = (selector, scope = root) => [...scope.querySelectorAll(selector)]
  M.set = (el, props) => { for (const k in props) el.style[k] = props[k]; };
  M.tf = (el, { x = 0, y = 0, s = 1, r = 0, sx, sy } = {}) => { el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${sx ?? s},${sy ?? s})`; };
  M.split = (element, fixedWidth = false) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    const fragment = document.createDocumentFragment()
    const letters = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeName === 'BR') fragment.append(document.createElement('br'))
      if (node.nodeType !== Node.TEXT_NODE) continue
      for (const char of node.data) {
        const span = document.createElement('span')
        span.style.cssText = 'display:inline-block;white-space:pre'
        if (node.parentElement.closest('em')) {
          const emphasis = document.createElement('em')
          emphasis.textContent = char
          span.append(emphasis)
        } else span.textContent = char
        if (fixedWidth) {
          const wrapper = span.cloneNode(false)
          wrapper.append(span)
          fragment.append(wrapper)
        } else fragment.append(span)
        if (char.trim()) letters.push(span)
      }
    }
    element.replaceChildren(fragment)
    return letters
  }
  M.count = (from, to, k) => Math.round(M.lerp(from, to, k)).toLocaleString("ko-KR");
  M.rand = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };

  const pending = []
  let preparation
  M.defer = () => {
    preparation = Promise.withResolvers()
    pending.push(preparation.promise)
  }
  M.finish = () => preparation.resolve()
  M.wait = (promise) => pending.push(promise)
  M.P = Object.fromEntries(Object.entries({ ...overrides, ...ctx.params })
    .filter(([key, value]) => Object.hasOwn(defaults, key) && value !== defaults[key] && String(value ?? '').trim()))

  M.esc = (text) => String(text).replace(/[&<>]/gu, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char])
  M.fmt = (text) => M.esc(text).replace(/\{([^}]*)\}/gu, '<em>$1</em>').replace(/\|/gu, '<br>')
  M.txt = (key, fallback) => M.P[key] ?? fallback
  M.slots = () => {
    for (const element of M.$$('[data-slot]')) {
      const value = M.P[element.dataset.slot]
      if (value !== undefined) element.innerHTML = M.fmt(value)
    }
    for (const element of M.$$('[data-fit]')) {
      const maxWidth = Number(element.dataset.fit)
      const style = getComputedStyle(element)
      const widestSpacing = element.dataset.fitSpacing
      element.dataset.fs ??= String(parseFloat(style.fontSize))
      let size = Number(element.dataset.fs)
      for (const key of ['fontFamily', 'fontWeight', 'fontStyle', 'letterSpacing', 'wordSpacing']) {
        ruler.style[key] = style[key]
      }
      ruler.innerHTML = element.innerHTML
      for (let step = 0; step <= 70; step++) {
        ruler.style.fontSize = size + 'px'
        if (Object.hasOwn(M.P, element.dataset.slot)) {
          // In the original template the spacing may be set in em, so it shrinks with the text.
          element.style.fontSize = ruler.style.fontSize
          ruler.style.letterSpacing = widestSpacing
            ? widestSpacing.endsWith('px') ? widestSpacing : size * Number(widestSpacing) + 'px'
            : style.letterSpacing
          ruler.style.wordSpacing = style.wordSpacing
        }
        if (ruler.offsetWidth * 1.02 <= maxWidth) break
        size *= 0.95
      }
      element.style.fontSize = size + 'px'
    }
  }

  const ready = (async () => {
    await Promise.all(fonts.map((font) => document.fonts.load(font, '가A1')))
    initialize(M, stage)
    await Promise.all(pending)
    await Promise.all([...stage.querySelectorAll('img[src]')].map((image) => image.decode()))
    M.render(0)
    const { width, height } = ctx.size
    stage.style.transform = `scale(${width / 1080},${height / 1920})`
  })()
  return { ready, seek(t) {
    // Clear Chromium's retained paint before evaluating the next frame, including when seeking backward.
    stage.style.display = 'none'
    void stage.offsetWidth
    stage.style.display = ''
    M.render(M.clamp(t * seconds / ctx.duration, 0, seconds))
  } }
}
