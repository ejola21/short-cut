import { entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const list = panel(root, ctx, { boxed: true, height: 775 })
  list.line(ctx.params.heading ?? '연습 순서', { accent: true, size: 72, height: 122 })
  const items = ctx.params.items ?? ['듣기', '따라 말하기', '응용하기']
  items.forEach((item, index) => list.line(`${index + 1}.  ${item}`, { body: true, size: 66, height: 104 }))
  return { ready: Promise.resolve(), seek(t) { entrance(list.element, t) } }
}
