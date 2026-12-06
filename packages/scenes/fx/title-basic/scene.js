export function create(root, ctx) {
  const title = document.createElement('strong')
  root.append(title)
  title.textContent = ctx.params.text ?? '오늘의 이야기'
  if (ctx.layout) {
    Object.assign(title.style, { left: '50%', top: '50%', width: '100%' })
  }
  title.style.fontSize = `${ctx.size.width * 0.095 * (ctx.layout?.scale ?? 1)}px`
  return {
    ready: Promise.resolve(),
    seek(t) {
      if (ctx.params.frameNumberFps) title.textContent = String(Math.round(t * ctx.params.frameNumberFps))
      const progress = Math.min(1, Math.max(0, t / 0.42))
      const remaining = (1 - progress) ** 3
      title.style.opacity = String(1 - remaining)
      title.style.transform = ctx.layout ? `translate(-50%, calc(-50% + ${remaining * 12}%))`
        : `translate(-50%, ${remaining * 50}px)`
    },
  }
}
