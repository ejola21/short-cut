import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { validTopic, normalizeTopic } = require('../../../apps/desktop/src/main/engine/compose/whatif-topics.ts')
const catalog = require('../dist/catalog.json')

const sets = ['gwanghwamun', 'sejongdaero', 'underground-store', 'office', 'cheonggyecheon', 'subway']
test('여섯 세트의 기본 주제는 다섯 개 이상이며 빌드한 JavaScript와 같다', async () => {
  const questions = new Set()
  for (const set of sets) {
    const topics = JSON.parse(await readFile(new URL(`../three/${set}/topics.json`, import.meta.url), 'utf8'))
    assert.ok(topics.length >= 5)
    const { default: built } = await import(`../dist/three/${set}/topics.mjs`)
    assert.deepEqual(built, topics)
    for (const topic of topics) {
      assert.ok(validTopic(topic, catalog, questions), JSON.stringify(topic))
      assert.deepEqual(Object.keys(topic).sort(), ['counter', 'question', 'set', 'twist'])
      assert.equal(topic.set, `three.${set}`)
      assert.match(topic.question, /^만약.*(?:나|내).*\?$/u)
      assert.ok(topic.counter.trim())
      assert.match(topic.twist, /^(?:그때,|실제로는)/u)
      assert.ok([...topic.twist].length <= 40)
      assert.doesNotMatch(Object.values(topic).join(''), /[\r\n]/u)
      const normalized = normalizeTopic(topic.question)
      assert.equal(questions.has(normalized), false)
      questions.add(normalized)
    }
  }
})
