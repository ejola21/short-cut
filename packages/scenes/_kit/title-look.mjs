import { emphasisRuns } from './emphasis.mjs'

const clamp = (value) => Math.max(0, Math.min(1, value))
const korean = '강는달림망법순양정책큰탈픈할곤눈돌랑물분선완줄참켠톤필흔가나다라마바사아자차카타파하'
const latin = 'ABCDEFGHJKLMNPRSTUVXYZ'

export function titleText(text, ctx) {
  return ctx.theme?.captionStyle ? emphasisRuns(text).map((run) => run.text).join('') : text
}

export function titleLook(element, line, source, ctx, { boxed = false, centered = true } = {}) {
  if (!ctx.theme?.captionStyle || ctx.params.frameNumberFps) return
  const { theme } = ctx
  const mode = (ctx.start ?? 0) < 3 ? theme.hookTitle : undefined
  const runs = emphasisRuns(source).flatMap(({ text, accent }) =>
    [...text].filter((character) => !/\s/u.test(character)).map(() => accent))
  const rendered = line.textContent.split('\n')
  let index = 0
  const glyphs = []
  line.replaceChildren()
  // Keep the fitted width of each line while revealing glyphs or changing a keyword.
  line.style.whiteSpace = 'pre-line'
  for (const [row, text] of rendered.entries()) {
    if (row) line.append('\n')
    const rowElement = document.createElement('span')
    Object.assign(rowElement.style, { display: 'inline-block', maxWidth: '100%' })
    if (theme.titleLayout === 'big-key' && rendered.length > 1) {
      if (!runs.slice(index, index + text.replace(/\s/gu, '').length).includes(true)) rowElement.style.fontSize = '.68em'
    }
    line.append(rowElement)
    for (const character of text) {
      if (/\s/u.test(character)) {
        rowElement.append(character)
        continue
      }
      const node = document.createElement('span')
      const emphasis = runs[index++]
      let ink = node
      if (emphasis && theme.hookKeyword === 'scramble' && mode) {
        const spacer = document.createElement('span')
        spacer.textContent = character
        spacer.style.visibility = 'hidden'
        ink = document.createElement('span')
        Object.assign(node.style, { display: 'inline-block', position: 'relative' })
        Object.assign(ink.style, { position: 'absolute', inset: 0, textAlign: 'center' })
        node.append(spacer, ink)
      }
      ink.textContent = character
      if (emphasis) node.style.color = boxed ? 'var(--sc-accent-on-surface)' : 'var(--sc-accent-on-video)'
      rowElement.append(node)
      glyphs.push({ node, ink, character, emphasis })
    }
  }
  if (theme.titleLayout === 'left') {
    Object.assign(line.style, { textAlign: 'left', boxSizing: 'border-box', borderLeft: '.055em solid var(--sc-accent)', paddingLeft: '.36em' })
  }
  if (!mode) return
  const center = centered ? '-50%' : '0%'
  return (t) => {
    const elapsed = t - .12
    const progress = clamp(elapsed / (mode === 'blur-slide' ? .2 : mode === 'rise' ? .42 : .06))
    const residual = (1 - progress) ** 3
    let x = -50
    let y = 0
    if (mode === 'blur-slide') x -= 20 * residual
    if (mode === 'rise') y += 55 * residual
    element.style.transform = `translate(${x}%, calc(${center} + ${y}%))`
    element.style.opacity = String(Math.min(1, progress * 2))
    element.style.filter = mode === 'blur-slide' && residual > 0
      ? `blur(${ctx.size.width * .022 * residual}px)` : 'none'
    if (mode === 'rise') element.style.clipPath = `inset(0 0 ${55 * residual}% 0)`

    const typed = mode === 'type' ? Math.max(0, Math.floor(elapsed / .038) + 1) : glyphs.length
    const progressKeyword = clamp((elapsed - (mode === 'type' ? glyphs.length * .038 : 0) - .28) / .34)
    const shuffle = Math.max(0, Math.floor((elapsed - .08) / .05))
    let position = 0
    const total = glyphs.filter(({ emphasis }) => emphasis).length
    for (const [i, { node, ink, character, emphasis }] of glyphs.entries()) {
      node.style.visibility = i < typed ? 'visible' : 'hidden'
      if (!emphasis) continue
      const step = clamp(progressKeyword * total - position++)
      if (theme.hookKeyword === 'underline') {
        node.style.background = `linear-gradient(var(--sc-accent-on-video), var(--sc-accent-on-video)) left bottom / ${step * 100}% .07em no-repeat`
      }
      if (theme.hookKeyword === 'mark') {
        node.style.background = `linear-gradient(var(--sc-accent), var(--sc-accent)) left / ${step * 100}% 100% no-repeat`
        node.style.color = step >= .6 ? 'var(--sc-text-on-accent)' : 'inherit'
        node.style.webkitTextStroke = step >= .6 ? '0' : 'inherit'
      }
      if (theme.hookKeyword === 'scramble' && elapsed >= .08 && elapsed < .78) {
        const alphabet = /[가-힣]/u.test(character) ? korean : /[a-z]/iu.test(character) ? latin : /\d/u.test(character) ? '0123456789' : ''
        const remains = elapsed - .08 < .7 * (.35 + .65 * position / total)
        ink.textContent = remains && alphabet ? alphabet[Math.floor(ctx.random(i + shuffle * 1024) * alphabet.length)] : character
      } else ink.textContent = character
    }
  }
}
