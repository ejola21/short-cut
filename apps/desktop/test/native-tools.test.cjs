const assert = require('node:assert/strict')
const { mkdtemp, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { nativePaths } = require('../src/main/engine/paths.ts')

test('개발 도구와 모델을 찾고, 하위 프로세스 및 표준오류를 전달한다', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'shortcut-native-test-'))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  await writeFile(join(cwd, 'ggml-small.bin'), 'test')
  const paths = nativePaths(cwd, cwd, {
    SHORTCUT_FFMPEG: process.execPath, SHORTCUT_FFPROBE: process.execPath,
    SHORTCUT_WHISPER: process.execPath, SHORTCUT_MODELS_DIR: cwd,
  })
  const tools = createNativeTools(paths)
  assert.deepEqual(await tools.runtimeStatus(), {
    tools: { ffmpeg: 'ready', whisper: 'ready' },
    models: { whisperSmall: 'ready', whisperMedium: 'missing' },
  })

  const lines = []
  let registered = 0
  let released = 0
  const ctx = {
    signal: new AbortController().signal, cwd,
    log: { error: assert.fail },
    trackChild(child) {
      assert.ok(child.pid)
      registered++
      return () => { released++ }
    },
    onStderrLine: (line) => lines.push(line),
  }
  const result = await tools.whisper(['-e', 'console.log(123); console.error("progress = 90%")'], ctx)
  assert.equal(result.stdout, '123\n')
  assert.deepEqual(lines, ['progress = 90%'])
  assert.equal(registered, 1)
  assert.equal(released, 1)

  const missing = createNativeTools(nativePaths(cwd, undefined, {}))
  await assert.rejects(missing.whisper([], ctx), { code: 'runtime_missing', retryable: true })
})
