// IPC-only stand-in. This fixture never imports or launches Electron.
const assert = require('node:assert/strict')
let size
process.on('message', (command) => {
  if (command.type === 'setup') {
    const gpu = command.data.plan.items.some(({ sceneId }) => sceneId.startsWith('three.'))
    assert.equal(process.argv.includes('--shortcut-render-worker=gpu'), gpu)
    assert.equal(process.argv.includes('--disable-gpu'), !gpu)
    size = command.data.plan.output
    if (command.data.plan.items[0].params.fail) {
      process.send({ id: command.id, ok: false, error: { code: 'gpu_unavailable',
        message: '이 컴퓨터에서는 3D 장면을 그릴 수 없어요. 그래픽 드라이버를 업데이트해 주세요.', retryable: false } })
    } else process.send({ id: command.id, ok: true, warnings: [] })
  } else if (command.type === 'capture') {
    process.stdout.write(Buffer.alloc(size.width * size.height * 4), () => {
      process.send({ id: command.id, ok: true, frame: command.data.frame })
    })
  }
})
process.on('disconnect', () => process.exit(0))
