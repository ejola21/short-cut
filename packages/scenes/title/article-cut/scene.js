import { art, background, clamp, cream, element, ink, red, scene, serif } from '../../_kit/reel-text.mjs'

const cuts = [0.15, 0.30, 0.47, 0.66, 0.88, 1.14, 1.44]
const headings = ['오늘의 영어', '한 문장부터', '카페에서 말하기', '공항 영어', '매일 표현', '실전 회화', '소리 내어 읽기', '여행 영어']

export function create(root, ctx) {
  const pages = ctx.measureInk || ctx.layer === 'front' ? [] : headings.map((heading, i) => {
    const page = background(root, i % 2 ? '#F6F1E9' : cream, ctx)
    const style = { position: 'absolute', color: ink, fontFamily: serif }
    const head = element(page, { ...style, top: '4%', left: '11%', width: '78%', textAlign: 'center',
      fontSize: `${ctx.size.width * 0.046}px`, fontWeight: 900, borderBottom: '2px solid #292929' })
    head.textContent = heading
    for (let n = 0; n < 3; n++) {
      element(page, { ...style, top: `${17 + (i + n) % 3 * 2}%`, left: `${8 + n * 29}%`, width: '24%', height: '71%',
        opacity: '0.52', background: 'repeating-linear-gradient(0deg,transparent 0 8px,#5E5750 8px 9px)' })
    }
    return page
  })
  const title = art(root, ctx, { height: 160, y: 0.2, side: 'above' })
  const word = title.text(ctx.params.text, { x: 0.045, width: 0.91, height: 0.88, size: 115, shadow: false })
  word.firstElementChild.style.background = ctx.params.color ?? red
  return scene((t) => {
    const selected = cuts.filter((cut) => t > cut).length
    const opacity = clamp(t / 0.06) * clamp((ctx.duration - t) / 0.12)
    pages.forEach((page, i) => { page.style.opacity = i === selected ? String(opacity) : '0' })
    title.stage.style.opacity = String(opacity)
  })
}
