import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { create } from '../caption/basic/scene.js'
import { makeChunks } from '../_kit/captions.mjs'

afterEach(() => { delete globalThis.document })

function caption(words, params) {
  const node = () => ({
    children: [],
    style: { setProperty(name, value) { this[name] = value } },
    append(child) { this.children.push(child) },
    replaceChildren(...children) { this.children = children },
  })
  globalThis.document = { createElement: node }
  const root = node()
  const scene = create(root, { size: { width: 1080, height: 1920 }, transcript: { words }, params, face: () => null })
  const [overlay] = root.children
  return (t) => {
    scene.seek(t)
    return { hidden: overlay.hidden, color: overlay.style['--emphasis-color'],
      words: overlay.children.filter((child) => typeof child !== 'string').map((child) =>
        [child.textContent, child.className === 'emphasis']) }
  }
}

const word = (text, start, end) => ({ text, start, end })

test('자막은 최대 세 단어를 묶고 문장부호와 0.4초보다 긴 쉼에서 끊는다', () => {
  const sample = caption([
    word('첫째', 0, 0.1), word('둘째', 0.2, 0.25), word('셋째', 0.3, 0.4),
    word('넷째!', 0.4, 0.6), word('다섯째', 0.65, 0.75), word('여섯째?', 1.2, 1.3),
  ], {})
  assert.deepEqual(sample(0).words.map(([text]) => text), ['첫째', '둘째', '셋째'])
  assert.deepEqual(sample(0.4).words, [['넷째!', false]])
  assert.deepEqual(sample(0.7).words, [['다섯째', false]])
  assert.equal(sample(1.06).hidden, true)
  assert.deepEqual(sample(1.2).words, [['여섯째?', false]])
  assert.deepEqual(sample(0).words.map(([text]) => text), ['첫째', '둘째', '셋째'])
})

test('따옴표와 겹치는 말줄임을 정리하고 지정 단어와 라틴 문자를 강조한다', () => {
  const sample = caption([
    word('“Focus”라고', 0, 0.2), word('(지금!)', 0.2, 0.3), word('잠시………', 0.4, 0.5),
  ], { wordsPerChunk: 2, emphasis: ['지금'] })
  assert.deepEqual(sample(0.1), { hidden: false, color: 'var(--sc-accent, #FFE14D)', words: [['Focus라고', true], ['지금!', true]] })
  assert.deepEqual(sample(0.4).words, [['잠시…', false]])
  const manual = caption([word("don't", 0, 0.3), word('그래~~~', 0.3, 0.4)], { autoEmphasis: 'none', emphasis: ['그래'] })
  assert.deepEqual(manual(0).words, [["don't", false], ['그래~', true]])
})

test('강조 괄호가 여러 어절에 걸쳐도 말하는 시각과 글자를 보존한다', () => {
  const sample = caption([
    word('일반', 0, 0.2), word('{중요한', 0.2, 0.4), word('표현}', 0.4, 0.6),
    word('그대로}', 0.7, 1),
  ], { autoEmphasis: 'none' })
  assert.deepEqual(sample(0.4).words, [['일반', false], ['중요한', true], ['표현', true]])
  assert.deepEqual(sample(0.75).words, [['그대로}', false]])
  const [partial] = makeChunks([word('다시{강조}해요.', 0, 1)], 3)
  assert.deepEqual(partial.words, ['다시강조해요.'])
  assert.deepEqual(partial.inline, ['다시{강조}해요.'])
})
