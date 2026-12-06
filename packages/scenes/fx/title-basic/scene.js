export function create(root, ctx) {
  const title = document.createElement('strong')
  root.append(title)
  title.textContent = ctx.params.text ?? '오늘의 이야기'
  title.style.fontSize = `${ctx.size.width * 0.095}px`
  return {
    ready: Promise.resolve(),
    seek(t) {
      if (ctx.params.frameNumberFps) title.textContent = String(Math.round(t * ctx.params.frameNumberFps))
      const progress = Math.min(1, Math.max(0, t / 0.42))
      const remaining = (1 - progress) ** 3
      title.style.opacity = String(1 - remaining)
      title.style.transform = `translate(-50%, ${remaining * 50}px)`
    },
  }
}
