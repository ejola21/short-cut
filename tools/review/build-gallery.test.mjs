import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import test from 'node:test'
import { fontNotes, pageName, videoNames } from './build-gallery.mjs'

const folder = resolve(process.env.SHORTCUT_REVIEW_OUTPUT ?? join(homedir(), 'Movies/short-cut/업그레이드 검토'))
const page = await readFile(join(folder, pageName), 'utf8')

test('검토 페이지에 번호별 견본과 검토 칸이 있다', () => {
  const articles = [...page.matchAll(/<article class="item" id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)]
  const expected = [
    [/^M\d+$/, 100], [/^R\d+$/, 115], [/^S\d+$/, 23], [/^L\d+$/, 10],
    [/^T\d+$/, 105], [/^음\d+$/, 62], [/^AI\d+$/, 4],
  ]
  assert.equal(articles.length, 419)
  for (const [pattern, count] of expected) assert.equal(articles.filter(([, number]) => pattern.test(number)).length, count)
  assert.equal(new Set(articles.map(([, number]) => number)).size, 419)
  for (const [, number, article] of articles) {
    assert.match(article, /name="drop"/, number)
    assert.match(article, /name="note"/, number)
    assert.match(article, number.startsWith('음') ? /<audio controls / : /<img src=/, number)
    if (!/^[T음]/u.test(number)) assert.match(article, /data-loop=/, number)
  }
  assert.match(page, /<h2>결정이 필요한 것<\/h2>/)
  assert.ok(page.includes(fontNotes()), '대체 글꼴을 쓴 항목과 연결')
  for (const group of ['카메라', '색감', '글자', '그래프', '화면 UI', '소품']) {
    assert.ok(page.includes(`>${group} <small>`), group)
  }
  assert.match(page, /릴리컷에서 가져온 소리 <small>50<\/small>/)
  assert.match(page, /쇼트컷에서 만든 소리 <small>12<\/small>/)
  for (const number of ['M-8', 'M-6', 'R35', 'R116', 'R117', 'R118', 'set-copy', 'fonts']) {
    assert.ok(page.includes(`id="${number}" data-title=`), number)
  }
  assert.match(page, /link\.download = '검토 결과\.json'/)
})

test('페이지 안의 링크와 그림·영상·소리 파일을 모두 열 수 있다', async () => {
  const urls = new Set([...page.matchAll(/\s(?:src|href|data-loop)="([^"]+)"/g)].map(([, path]) => decodeURIComponent(path)))
  for (const name of videoNames) assert.ok(urls.has(name), name)
  assert.ok(urls.has('미리보기/가까운 화면 비교.mp4'))
  const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id))
  for (const path of urls) {
    if (path.startsWith('#')) {
      assert.ok(ids.has(path.slice(1)), path)
    } else {
      assert.doesNotMatch(path, /^(?:\w+:|\/)/u)
      const file = resolve(folder, path)
      assert.ok(file.startsWith(folder + sep), path)
      const info = await stat(file)
      assert.ok(info.isFile() && info.size > 0, path)
    }
  }
})
