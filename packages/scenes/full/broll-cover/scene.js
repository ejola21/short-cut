import { easeOut } from '../../_kit/ease.mjs'
import { emphasisRuns, plainEmphasis } from '../../_kit/emphasis.mjs'

const width = 1080
const height = 1920
const left = 120
const right = 940
const bodyFont = '600 40px Pretendard'
const darkInk = '#191919'

function layer(root, element) {
  const node = document.createElement(element)
  Object.assign(node.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' })
  root.append(node)
  return node
}

function canvas(root) {
  const node = layer(root, 'canvas')
  node.width = width
  node.height = height
  return node.getContext('2d')
}

function roundedRect(ink, x, y, w, h, radius, fill) {
  ink.beginPath()
  ink.roundRect(x, y, w, h, radius)
  ink.fillStyle = fill
  ink.fill()
}

function titleLine(ink, text, word, baseline, color, accent, outline) {
  const match = word ? text.indexOf(word) : -1
  const runs = match < 0 ? emphasisRuns(text) : [
    { text: text.slice(0, match), accent: false },
    { text: word, accent: true },
    { text: text.slice(match + word.length), accent: false },
  ]
  ink.save()
  ink.translate(left, baseline)
  const scale = Math.min(1, (right - left - 50) / Math.max(1, ink.measureText(runs.map((run) => run.text).join('')).width))
  ink.scale(scale, 1)
  let before = ''
  for (const run of runs) {
    if (!run.text) continue
    const x = before ? ink.measureText(before).width : 0
    if (run.accent && outline) {
      ink.lineWidth = 2.5
      ink.lineJoin = 'round'
      ink.strokeStyle = darkInk
      ink.strokeText(run.text, x, 0)
    }
    ink.fillStyle = run.accent ? accent : color
    ink.fillText(run.text, x, 0)
    before += run.text
  }
  ink.restore()
  return match >= 0
}

export function create(root, { params }) {
  const {
    background = 'broll/001', badge = "무료 공유 · 댓글 '표현'", badgeBackground = '#FFE14D', badgeColor = '#1E1E1E',
    titleLines = ['헷갈리는 영어 표현', '10가지 총정리'], highlight = '총정리', highlightColor = '#E6AA00',
    topLine = '', sub = "댓글에 '표현' 남기면 DM으로 보내드려요", handle = '@내계정', nextLabel = '다음 →',
    titleFont = 'pretendard', panel = true,
  } = params
  const backdrop = layer(root, 'div')
  backdrop.style.backgroundColor = '#111111'
  let imageReady
  if (/^(?:broll\/\d{3}|photos\/(?:\d{3}|before|after))$/u.test(background)) {
    const image = layer(backdrop, 'img')
    image.src = new URL(`../../_media/${background}.jpg`, import.meta.url).href
    image.alt = ''
    imageReady = image.decode()
  } else backdrop.style.backgroundColor = background

  const moving = layer(root, 'div')
  const ink = canvas(moving)
  const fixed = canvas(root)
  const pen = titleFont === 'nanum-pen'
  const titleStyle = pen ? '400 128px "Nanum Pen", Pretendard' : '800 92px Pretendard'
  const y = !panel ? 600 : pen ? 900 : 940
  const titleFirstBaseline = y + (pen ? 243 : 238)
  const titleLeading = Math.round((pen ? 128 : 92) * 1.18)
  const text = panel ? darkInk : '#FFFFFF'
  const ready = Promise.all([
    imageReady,
    document.fonts.load(titleStyle, titleLines.map(plainEmphasis).join(' ')),
    document.fonts.load(bodyFont, [badge, topLine, sub, handle, nextLabel].join(' ')),
  ]).then(() => {
    if (panel) roundedRect(ink, 70, y, right - 70, 540, 36, 'rgba(255,253,248,0.92)')
    if (badge) {
      ink.font = '600 38px Pretendard'
      const labelWidth = Math.min(right - left - 98, ink.measureText(badge).width)
      roundedRect(ink, left, y + 50, labelWidth + 48, 62, 31, badgeBackground)
      ink.fillStyle = badgeColor
      ink.fillText(badge, left + 24, y + 96, labelWidth)
    }

    ink.font = titleStyle
    let word = titleLines.some((line) => plainEmphasis(line) !== line) ? '' : highlight
    // A thin dark edge preserves the light gold lettering against the pale panel.
    const outline = panel && highlightColor.toUpperCase() === '#E6AA00'
    for (const [index, line] of titleLines.entries()) {
      if (titleLine(ink, line, word, titleFirstBaseline + index * titleLeading, text, highlightColor, outline)) word = ''
    }
    ink.font = bodyFont
    ink.fillStyle = panel ? '#555555' : '#BEBEBE'
    ink.fillText(sub, left, y + (pen ? 489 : 436) - (2 - titleLines.length) * titleLeading, right - left - 50)

    if (topLine) {
      const [heading, issue] = topLine.split('…', 2).map((value) => value.trim())
      fixed.font = '600 32px Pretendard'
      fixed.fillStyle = darkInk
      fixed.fillText(heading, left, 179, issue ? 560 : right - left)
      fixed.textAlign = 'right'
      if (issue) fixed.fillText(issue, 780, 179, 240)
      fixed.fillRect(left, 200, right - left, 2)
    }

    fixed.font = '600 34px Pretendard'
    fixed.fillStyle = '#FFFFFF'
    fixed.strokeStyle = '#000000'
    fixed.lineWidth = 6
    fixed.lineJoin = 'round'
    fixed.textAlign = 'left'
    fixed.strokeText(handle, left, 1523, 400)
    fixed.fillText(handle, left, 1523, 400)
    fixed.textAlign = 'right'
    fixed.strokeText(nextLabel, right - 4, 1523, 400)
    fixed.fillText(nextLabel, right - 4, 1523, 400)
  })

  function seek(t) {
    const progress = easeOut(t / 0.4)
    moving.style.opacity = String(progress)
    moving.style.transform = `translateY(${(1 - progress) * 32 / height * 100}%)`
  }
  seek(0)
  return { ready, seek }
}
