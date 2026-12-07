export function card() {
  const node = document.createElement('div')
  Object.assign(node.style, {
    boxSizing: 'border-box', borderRadius: '0.8em', padding: '0.65em',
    background: '#faf8f2ee', color: '#191a22', boxShadow: '0 .3em .7em #0004',
  })
  return node
}

export function statusBar(time = '9:41') {
  const bar = document.createElement('div')
  const clock = document.createElement('span')
  clock.textContent = time
  const battery = document.createElement('span')
  Object.assign(battery.style, { width: '1.2em', height: '.56em', outline: '1px solid currentColor',
    border: '2px solid transparent', background: 'currentColor', backgroundClip: 'content-box', borderRadius: '.12em' })
  Object.assign(bar.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'center' })
  bar.append(clock, battery)
  return bar
}

export function button(label) {
  const node = document.createElement('span')
  node.textContent = label
  Object.assign(node.style, { display: 'inline-block', borderRadius: '999px', padding: '.3em .8em',
    color: 'white', background: '#2563eb', fontWeight: '700' })
  return node
}

export function cursorTap() {
  const node = document.createElement('div')
  Object.assign(node.style, { pointerEvents: 'none', width: '1em', height: '1em', background: '#fff',
    filter: 'drop-shadow(1px 1px 1px #111)', clipPath: 'polygon(0 0, 100% 55%, 56% 61%, 76% 93%, 58% 100%, 39% 68%, 15% 91%)' })
  return { node, seek(progress) {
    node.style.scale = String(1 - 0.24 * Math.sin(Math.PI * Math.max(0, Math.min(1, progress))))
  } }
}
