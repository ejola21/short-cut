import { box } from '../../_kit/effect-view.mjs'

export function create(host) {
  const flash = box({ inset: '0', background: 'white' })
  host.append(flash)
  return { ready: Promise.resolve(), seek(t) {
    flash.style.opacity = String(Math.max(0, 1 - t / 0.35) ** 2)
  } }
}
