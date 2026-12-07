import { appendEmojiText } from './emoji/index.mjs'
import { canvasMeasure, fitText } from './text-fit.mjs'

export function element(tag, style = {}) {
  const node = document.createElement(tag)
  Object.assign(node.style, style)
  return node
}

export function box(style = {}) {
  return element('div', { position: 'absolute', ...style })
}

export function picture(src, style = {}) {
  const img = element('img', { width: '100%', height: '100%', objectFit: 'cover', ...style })
  img.alt = ''
  if (src) img.src = src
  return img
}

export function readyImages(host) {
  return Promise.all([...host.querySelectorAll('img[src]')].map((node) => node.decode()))
}

export function label(text, style = {}) {
  const node = box({ wordBreak: 'keep-all', overflowWrap: 'normal', whiteSpace: 'pre-line', ...style })
  appendEmojiText(node, text)
  return node
}

export async function fitLabel(node, text, width, height, font, max, weight = 700, lineHeight = 1.1, fallback) {
  const family = `"${font}"${fallback ? `, "${fallback}", Pretendard` : ''}`
  await document.fonts.load(`${weight} 32px ${family}`, text)
  const context = document.createElement('canvas').getContext('2d')
  const { size } = fitText(text, { width: width * 0.98, height }, canvasMeasure(context, family, weight),
    { min: 0.1, max, lineHeight })
  node.style.font = `${weight} ${size}px/${lineHeight} ${family}`
}

export const pct = (value) => `${value * 100}%`
