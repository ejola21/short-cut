const assert = require('node:assert/strict')
const { mkdtemp, readFile, readdir, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { basename, join, resolve } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { test } = require('node:test')
const { startEngine } = require('../src/main/engine/service.ts')
const { formatDeckCaption } = require('../src/main/engine/render/cardnews-job.ts')

const root = resolve(__dirname, '../../..')
const scenes = join(root, 'packages/scenes/dist')
const load = async (file) => JSON.parse(await readFile(file, 'utf8'))

function jpegSize(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8)
  for (let offset = 2; offset + 8 < bytes.length;) {
    const marker = bytes.readUInt16BE(offset)
    if (marker === 0xffc0 || marker === 0xffc2) return [bytes.readUInt16BE(offset + 7), bytes.readUInt16BE(offset + 5)]
    offset += 2 + bytes.readUInt16BE(offset + 2)
  }
  assert.fail('JPEG의 크기 정보를 찾지 못했습니다.')
}

test('카드뉴스 작업이 다섯 템플릿을 완성하고 저장 덱으로 중복 이름을 피한다', { timeout: 80_000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-cardnews-'))
  const outputDir = join(directory, '결과 모음')
  const catalog = await load(join(scenes, 'catalog.json'))
  const engine = await startEngine({ dataDirectory: directory, engineVersion: 'test', resourcesDirectory: root,
    rendering: { catalog, sceneDirectory: scenes, outputDir, soundDirectory: join(root, 'packages/sounds'),
      worker: { executable: require('electron'), appPath: resolve(__dirname, '..') } } })
  t.after(async () => {
    await engine.stop()
    await rm(directory, { recursive: true, force: true })
  })
  const info = await load(join(directory, 'engine.json'))
  async function call(path, body) {
    const response = await fetch(`http://127.0.0.1:${info.port}/v1/${path}`, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: t.signal,
      headers: { authorization: `Bearer ${info.token}`, 'content-type': 'application/json' },
    })
    return { status: response.status, data: await response.json() }
  }
  const project = (await call('projects', { kind: 'cardnews' })).data
  assert.ok(project.id, JSON.stringify(project))
  const start = (input) => call('jobs', { projectId: project.id, type: 'cardnews', input })
  async function finish(input) {
    const response = await start(input)
    assert.equal(response.status, 202, JSON.stringify(response.data))
    for (;;) {
      const { data } = await call(`jobs/${response.data.id}`)
      if (data.status !== 'working') {
        assert.equal(data.status, 'completed', JSON.stringify(data))
        assert.deepEqual(data.warnings ?? [], [])
        return data
      }
      await delay(40, undefined, { signal: t.signal })
    }
  }
  const deckPath = join(directory, 'projects', project.id, 'decks')
  const examples = catalog.templates.filter(({ legacyId }) => !legacyId)
  assert.equal(examples.length, 5)
  for (const template of examples) {
    const deck = await load(join(scenes, template.path))
    const outputName = template.id === 'tpl.quiz' ? '퀴즈' : template.id
    const { artifacts } = await finish({ deck, outputName })
    const expected = Array.from({ length: deck.slides.length }, (_, i) => `${String(i + 1).padStart(2, '0')}.png`)
    assert.deepEqual(artifacts.map(({ path }) => basename(path)), [...expected, '한눈에보기.jpg', '캡션.txt'])
    assert.deepEqual(artifacts.map(({ kind }) => kind), [...expected.map(() => 'image'), 'image', 'text'])
    const exported = join(outputDir, '카드뉴스', outputName)
    for (const file of artifacts) {
      const original = await readFile(file.path)
      assert.equal(file.bytes, original.length)
      assert.deepEqual(await readFile(join(exported, basename(file.path))), original)
      if (file.path.endsWith('.png')) assert.deepEqual([original.readUInt32BE(16), original.readUInt32BE(20)], [1080, 1350])
      if (file.path.endsWith('.jpg')) assert.deepEqual(jpegSize(original), [1140, 712])
    }
    const caption = (await readFile(artifacts.at(-1).path, 'utf8')).trimEnd().split('\n')
    assert.equal(caption[0], deck.title.replace(/[{}]/gu, ''))
    assert.equal(caption.length, deck.slides.length + 3)
    assert.ok(caption.slice(1, -2).every((line) => line.length > 0 && !/[{}]/u.test(line)))
    assert.equal(caption.at(-2), '')
    assert.equal(caption.at(-1), '#영어표현 #영어공부 #카드뉴스 #저장필수')
  }
  const lastDeck = (await readFile(join(deckPath, 'latest'), 'utf8')).trim()
  assert.equal((await readdir(deckPath)).filter((file) => file.endsWith('.json')).length, 5)
  const lastOutput = examples.at(-1).id
  assert.equal((await start({ deckId: lastDeck, deck: { schemaVersion: 1 }, outputName: lastOutput })).status, 400)
  assert.equal((await start({ deckId: lastDeck, deck: null, outputName: '../invalid' })).status, 400)
  assert.equal((await start({ deckId: '01ARZ3NDEKTSV4RRFFQ69G5FAV', deck: null, outputName: lastOutput })).status, 404)
  await finish({ deckId: lastDeck, deck: null, outputName: lastOutput })
  const output = join(outputDir, '카드뉴스')
  assert.deepEqual(await readFile(join(output, lastOutput, '01.png')), await readFile(join(output, `${lastOutput} (2)`, '01.png')))
  assert.equal((await readdir(deckPath)).filter((file) => file.endsWith('.json')).length, 5)
})

test('캡션은 요약 칸의 강조 표시를 지우고 지정한 해시태그만 쓴다', () => {
  const deck = { title: '{카드} 제목', slides: [{ cardId: 'card.chat', params: { messages: [{ text: '{First}\nline' }] } }],
    caption: { hashtags: ['#표현한문장'] } }
  const catalog = { scenes: [{ id: 'card.chat', summaryKey: 'messages[0].text' }] }
  assert.equal(formatDeckCaption(deck, catalog), '카드 제목\nFirst line\n\n#표현한문장\n')
})
