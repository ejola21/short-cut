const assert = require('node:assert/strict')
const { test } = require('node:test')
const { assertSourceDecodable } = require('../src/main/engine/analysis/codecs.ts')

const ctx = { signal: new AbortController().signal }
const streams = [{ codec_type: 'video', codec_name: 'av1' }, { codec_type: 'audio', codec_name: 'aac' }]
const audio = ' A....D aac                  AAC (Advanced Audio Coding)\n'
const dav1d = ' V..... libdav1d             dav1d AV1 decoder by VideoLAN (codec av1)\n'
function tools(input, decoders) {
  return {
    async ffprobe(args) {
      assert.ok(args.includes('stream=codec_type,codec_name'))
      return { stdout: JSON.stringify({ streams: input }) }
    },
    async ffmpeg(args) {
      assert.deepEqual(args, ['-hide_banner', '-decoders'])
      return { stdout: decoders }
    },
  }
}

test('AV1 원본에 소프트웨어 해독기가 없으면 한국어 unsupported_codec 오류를 반환한다', async () => {
  await assert.rejects(assertSourceDecodable(tools(streams,
    audio + ' V....D av1                  Alliance for Open Media AV1\n V..... av1_qsv AV1 (codec av1)\n'), 'source.mp4', ctx), {
    status: 400, code: 'unsupported_codec', message: '이 영상 형식은 열 수 없어요.', retryable: false,
  })
})

test('libdav1d의 codec av1 별칭과 일반 영상·오디오 해독기를 인식한다', async () => {
  await assertSourceDecodable(tools(streams, audio + dav1d), 'source.mp4', ctx)
  await assertSourceDecodable(tools([{ codec_type: 'video', codec_name: 'h264' }],
    ' VFS..D h264 H.264 / AVC / MPEG-4 AVC\n'), 'source.mp4', ctx)
  await assertSourceDecodable(tools([{ codec_type: 'audio', codec_name: 'aac' }], audio), 'source.wav', ctx)
})

test('알 수 없는 영상·오디오 코덱은 거절하고 사용하지 않는 트랙은 무시한다', async () => {
  for (const codec_type of ['video', 'audio']) {
    await assert.rejects(assertSourceDecodable(tools([{ codec_type, codec_name: 'unknown' }], audio + dav1d), 'source.mp4', ctx),
      { code: 'unsupported_codec' })
  }
  await assertSourceDecodable(tools([...streams,
    { codec_type: 'video', codec_name: 'unknown' }, { codec_type: 'subtitle', codec_name: 'unknown' }], audio + dav1d), 'source.mp4', ctx)
})

test('분석 처리기는 원본을 변환하기 전에 unsupported_codec 오류를 전달한다', async (t) => {
  const { mkdtemp, rm, writeFile } = require('node:fs/promises')
  const { tmpdir } = require('node:os')
  const { join } = require('node:path')
  const { Store } = require('../src/main/engine/store.ts')
  const { enginePaths } = require('../src/main/engine/paths.ts')
  const { analyzeHandler } = require('../src/main/engine/analysis/analyze.ts')
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-codecs-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const sourcePath = join(directory, 'source.mp4')
  await writeFile(sourcePath, 'fake AV1 input')
  const store = await Store.load(enginePaths(directory))
  const project = await store.createProject({ kind: 'reel', sourcePath })
  const handler = analyzeHandler(store, tools(streams, audio), assert.fail)
  for (const input of [{}, { steps: ['audio'] }, { steps: ['apply_cuts'] }]) {
    const job = await store.createJob({ projectId: project.id, type: 'analyze', input })
    await assert.rejects(handler.run({
      ...ctx, input, job, jobDir: store.paths.job(project.id, job.id).directory,
      trackChild: assert.fail, progress: assert.fail, log: { info: assert.fail, error: assert.fail },
    }), { code: 'unsupported_codec', message: '이 영상 형식은 열 수 없어요.', retryable: false })
  }
})
