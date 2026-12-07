import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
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

test('분류마다 표시 개수를 맞추고 선택과 숨긴 메모를 보존한다', async () => {
  const requireApp = createRequire(new URL('../../apps/desktop/package.json', import.meta.url))
  const { chromium } = requireApp('playwright')
  const browser = await chromium.launch()
  try {
    const tab = await browser.newPage()
    const url = pathToFileURL(join(folder, pageName)).href
    await tab.goto(url)
    const sections = tab.locator('section[data-gallery]')
    assert.equal(await sections.count(), 7)
    for (const section of await sections.all()) {
      const buttons = section.locator('[data-filter]')
      assert.ok(await buttons.count() > 1)
      assert.match(await buttons.first().innerText(), /^전체 \d+$/)
      assert.equal(await buttons.first().getAttribute('aria-pressed'), 'true')
      for (const button of await buttons.all()) {
        const expected = Number((await button.innerText()).match(/\d+$/)?.[0])
        await button.click()
        assert.equal(await section.locator('article.item:visible').count(), expected)
        assert.equal(await button.getAttribute('aria-pressed'), 'true')
        assert.equal(await section.locator('[data-filter][aria-pressed=true]').count(), 1)
      }
      await buttons.first().click()
    }
    const motion = tab.locator('#motion')
    const effect = tab.locator('#effects')
    const hidden = motion.locator('#M01')
    await hidden.locator('[name=drop]').check()
    await hidden.locator('[name=note]').fill('숨겨도 남는 메모')
    await hidden.locator('button.play').click()
    await tab.waitForFunction(() => document.querySelector('#M01 video').currentTime > 0)
    const charts = motion.getByRole('button', { name: '차트 9', exact: true })
    await charts.click()
    assert.deepEqual(await charts.evaluate((button) => {
      const style = getComputedStyle(button)
      return [style.backgroundColor, style.color]
    }), ['rgb(197, 255, 56)', 'rgb(0, 0, 0)'])
    assert.equal(await hidden.isVisible(), false)
    assert.equal(await hidden.locator('video').evaluate((video) => video.paused), true)
    assert.equal(await hidden.locator('button.play').innerText(), '움직임 보기')
    assert.equal(await effect.locator('article.item:visible').count(), 115)
    const camera = effect.getByRole('button', { name: /^카메라 \d+$/ })
    await camera.click()
    assert.equal(await motion.locator('article.item:visible').count(), 9)
    await tab.locator('nav a[href="#motion"]').click()
    assert.equal(new URL(tab.url()).hash, '#motion')
    assert.equal(await motion.locator('article.item:visible').count(), 9)
    await tab.reload()
    assert.equal(await motion.locator('article.item:visible').count(), 9)
    assert.equal(await camera.getAttribute('aria-pressed'), 'true')
    assert.equal(await hidden.locator('[name=drop]').isChecked(), true)
    assert.equal(await hidden.locator('[name=note]').inputValue(), '숨겨도 남는 메모')
    const downloading = tab.waitForEvent('download')
    await tab.locator('#save').click()
    const download = await downloading
    assert.equal(download.suggestedFilename().normalize('NFC'), '검토 결과.json')
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'))
    assert.ok(exported['검토 결과'].some((item) => item['번호'] === 'M01' &&
      item['빼기'] && item['메모'] === '숨겨도 남는 메모'))
    await motion.getByRole('button', { name: '전체 100', exact: true }).click()
    assert.equal(await hidden.isVisible(), true)
    assert.equal(await motion.locator('article.item:visible').count(), 100)
    assert.equal(await effect.locator('#R95').isVisible(), false)
    await tab.locator('#decisions a[href="#R95"]').click()
    assert.equal(await effect.locator('#R95').isVisible(), true)
    await camera.click()
    await tab.reload()
    assert.equal(await camera.getAttribute('aria-pressed'), 'true')

    const withoutStorage = await browser.newPage()
    await withoutStorage.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('disabled') } })
    })
    await withoutStorage.goto(url)
    await withoutStorage.getByRole('button', { name: '차트 9', exact: true }).click()
    assert.equal(await withoutStorage.locator('#motion article.item:visible').count(), 9)
    await withoutStorage.reload()
    assert.equal(await withoutStorage.locator('#motion article.item:visible').count(), 100)
  } finally {
    await browser.close()
  }
})
