import { styles, colors } from './overseas.mjs'
const fonts = { black: ['Pretendard', 900], bold: ['Pretendard', 800], mid: ['Pretendard', 500],
  t_paper: ['Paperlogy', 900], t_cafe24: ['Cafe24 Ohsquare', 700], t_dohyeon: ['BM DoHyeon', 400],
  n_dohyeon: ['BM DoHyeon', 400], n_scdream: ['S-Core Dream', 900], round: ['NanumSquareRound', 700] }
const pop = { narr: [1.22, 1.10, 1.03, 1], pop: [.15, .35, .70, 1.12, 1.15, 1.03, 1], fade: [.67, .74, .79, .83, .86, .90, .93, .95, .97, .98, .99, 1] }
const alpha = [.17, .41, .54, .64, .72, .79, .85, .90, .94, .97, .99, 1]
export function createOverseas(root, ctx, template) {
  const st = styles[template], p = ctx.params
  const bandHeight = p.layout === 'tall1350' ? 285 : st.band_h ?? st.video_y
  const titleNodes = []
  const stage = document.createElement('div')
  Object.assign(stage.style, { position: 'absolute', width: '1080px', height: '1920px', transformOrigin: '0 0',
    transform: `scale(${ctx.size.width / 1080})`, overflow: 'hidden' })
  root.append(stage)
  function text(content, style, color, anchor, size = style.size) {
    const node = document.createElement('div'), [family, weight] = fonts[style.font]
    node.textContent = content.split('/').flatMap((part) => {
      const rows = []; let row = ''
      for (const word of part.split(/\s+/u)) {
        if (row && row.length + word.length + 1 > (style.maxc ?? 1000)) { rows.push(row); row = word }
        else row = (row + ' ' + word).trim()
      }
      return [...rows, row]
    }).join('\n')
    Object.assign(node.style, { position: 'absolute', left: '40px', width: '1000px', textAlign: 'center',
      whiteSpace: 'pre-wrap', fontFamily: `"${family}", Pretendard`, fontWeight: String(weight), fontSize: `${size}px`,
      lineHeight: '1.15', color, paintOrder: 'stroke fill', webkitTextStroke: `${style.stroke ?? 0}px black`,
      top: `${anchor[1]}px`, transform: `translateY(${anchor[0] === 'bottom' ? '-100%' : anchor[0] === 'top' ? '0' : '-50%'})`,
      ...(style.box && { background: 'black', padding: '22px 30px 25px', boxSizing: 'border-box' }) })
    if (style.box) {
      node.style.width = 'max-content'
      node.style.maxWidth = '1000px'
      node.style.left = '540px'
      node.style.transform = 'translateX(-50%) ' + node.style.transform
    }
    stage.append(node)
    return node
  }
  const band = document.createElement('div')
  Object.assign(band.style, { position: 'absolute', inset: `0 0 auto 0`, height: `${bandHeight}px`, background: `rgb(${st.bg.join(',')})` })
  stage.append(band)
  const titles = (p.titleBand ?? []).map((s, i) => {
    const tt = st.title
    const rawY = template === 'banung' ? 330 + i * 154 : template === 'haeseol' ? 175 + i * 125 : tt.place[i + 1]
    const y = p.layout === 'tall1350' ? 75 + i * 125 : rawY
    const node = text(s, { ...tt, stroke: tt.strokes[i] }, colors[tt.colors[i]], [template === 'haeseol' && p.layout !== 'tall1350' ? 'top' : 'center', y], p.layout === 'tall1350' ? 95 : tt.size)
    node.dataset.overseasPart = 'title'
    titleNodes.push({ node, content: s, tt })
    return node
  })
  const nodes = (p.events ?? []).map((event) => {
    const bs = event.kind === 'big' ? st.big ?? st.dlg : event.kind === 'narr' ? st.narr : st.dlg
    const two = event.text.includes('/')
    const node = text(event.text, bs, event.color ?? colors[bs.color ?? st.dlg.default], bs.anchor, two && event.kind === 'dlg' ? bs.size2 : bs.size)
    node.dataset.overseasPart = event.kind
    return { node, event, bs, base: node.style.transform }
  })
  const credit = text(p.credit ?? '', { font: 'mid', size: st.credit === 'ch3' ? 52 : 30, stroke: 2 }, '#e6e6e6', ['bottom', 1860])
  credit.style.textAlign = 'right'
  credit.dataset.overseasPart = 'credit'
  function seek(t) {
    const titleVisible = p.boxAll || t < (p.titleSec ?? st.title_sec ?? ctx.duration)
    band.style.display = titleVisible ? '' : 'none'
    for (const node of titles) node.style.display = titleVisible ? '' : 'none'
    if (st.credit === 'ch3') credit.textContent = titleVisible || p.boxAll ? (p.credit ?? '').replaceAll(' · ', '\n') : p.credit ?? ''
    for (const { node, event, bs, base } of nodes) {
      const active = t >= event.t0 && t < event.t1
      node.style.display = active ? '' : 'none'
      const frame = Math.max(0, Math.floor((t - event.t0) * 30 + 1e-7)), seq = event.animate === false ? undefined : pop[bs.anim]
      const scale = seq?.[Math.min(frame, seq.length - 1)] ?? 1
      const boxed = st.box && (titleVisible || p.boxAll) && event.kind !== 'big'
      node.dataset.overseasScale = String(scale)
      node.dataset.overseasBoxed = String(Boolean(boxed))
      node.dataset.overseasEntering = String(bs.anim === 'narr' && frame < 4 && event.animate !== false)
      node.style.transform = (boxed ? base.replace(/translateY\([^)]*\)/u, 'translateY(-100%)') : base) + ` scale(${scale})`
      node.style.opacity = String(bs.anim === 'fade' && event.animate !== false ? alpha[Math.min(frame, alpha.length - 1)] : 1)
      if (boxed) node.style.top = '1530px'
      else node.style.top = `${bs.anchor[1]}px`
    }
  }
  seek(0)
  const ready = Promise.all(Object.values(fonts).map(([family, weight]) => document.fonts.load(`${weight} 80px "${family}"`))).then(() => {
    const canvas = document.createElement('canvas').getContext('2d')
    for (const { node, content, tt } of titleNodes) {
      canvas.font = `${fonts[tt.font][1]} ${tt.size}px "${fonts[tt.font][0]}"`
      node.style.transform += ` scaleX(${Math.min(tt.sx, tt.maxw / Math.max(1, canvas.measureText(content).width))})`
    }
    for (const { node, event, bs } of nodes) if (event.kind === 'big') {
      canvas.font = `${fonts[bs.font][1]} ${bs.size}px "${fonts[bs.font][0]}"`
      node.style.fontSize = `${Math.min(bs.size, bs.size * 1000 / Math.max(1, canvas.measureText(event.text).width))}px`
    }
  })
  return { ready, seek, destroy() { stage.remove() } }
}
