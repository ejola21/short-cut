const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { mkdir, mkdtemp, readFile, readdir, writeFile, stat } = require('node:fs/promises')
const { join, resolve } = require('node:path')
const { homedir, tmpdir } = require('node:os')
const { performance } = require('node:perf_hooks')
const { install, cleanRun, launchInstalled, activate, root } = require('./check.cjs')
const { mirror } = require('./mirror.cjs')
const { version } = require('../../apps/desktop/package.json')

const whatsNew = '모션 그래픽 100편 · 화면 효과 117종 · 세트 23종 · 분위기 10종 · 카드뉴스 예시 105종 · 효과음 62개 · 화면 맞추기 · 영상 없이 만들기 · 점프컷'
const snapshot = (page, screenshots, name) => page.screenshot({ path: join(screenshots, name + '.png') })
const linkToChanges = (page) => page.getByRole('link', { name: '새로워진 점 보기', exact: true })
const keyExamples = [
  { id: 'anthropic-api', name: '앤트로픽', first: 'demo-only-anthropic-1001', replacement: 'demo-only-anthropic-1002' },
  { id: 'openai-api', name: '오픈AI', first: 'demo-only-openai-2001', replacement: 'demo-only-openai-2002' },
]

async function isolateKeychain(app) {
  await app.evaluate(({ safeStorage }) => {
    const crypto = process.getBuiltinModule('node:crypto')
    const testKey = crypto.randomBytes(32)
    globalThis.releaseKeychainOpens = 0
    const unavailable = () => { throw new Error('실제 키체인은 설치 점검에서 호출할 수 없습니다.') }
    safeStorage.isEncryptionAvailable = unavailable
    safeStorage.encryptString = unavailable
    safeStorage.decryptString = unavailable
    safeStorage.isAsyncEncryptionAvailable = async () => { globalThis.releaseKeychainOpens++; return true }
    safeStorage.encryptStringAsync = async (value) => {
      const nonce = crypto.randomBytes(12)
      const cipher = crypto.createCipheriv('aes-256-gcm', testKey, nonce)
      const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
      return Buffer.concat([nonce, cipher.getAuthTag(), data])
    }
    safeStorage.decryptStringAsync = unavailable
  })
}

function assertNoKeys(value) {
  for (const { first, replacement } of keyExamples) {
    assert.ok(!value.includes(first) && !value.includes(replacement), '시험 키가 기록에 남았습니다.')
  }
}

async function verifyKeys(page, call, storage) {
  for (const { id, name, first, replacement } of keyExamples) {
    const input = page.getByLabel(`${name} API 키`, { exact: true })
    const form = input.locator('xpath=../..')
    for (const key of [first, replacement, null]) {
      if (key) await input.fill(key)
      const started = performance.now()
      await activate(form.getByRole('button', { name: key ? '키 저장' : '키 지우기', exact: true }))
      const expected = key ? key.slice(0, 4) + '…' + key.slice(-4) : undefined
      await page.waitForFunction(async ({ id, expected, status }) => {
        const reply = await window.shortcut.api.request('GET', '/v1/providers')
        return reply.status === 200 && reply.body.some((item) =>
          item.id === id && item.status === status && item.masked === expected)
      }, { id, expected, status: key ? 'ready' : 'key' }, { timeout: 2_000 })
      assert.ok(performance.now() - started < 2_000)
      assert.equal(await input.inputValue(), '')
      assertNoKeys(await page.locator('body').innerText())
      assertNoKeys(JSON.stringify(await call('GET', '/v1/settings')))
      assertNoKeys(JSON.stringify(await call('GET', '/v1/providers')))
      assertNoKeys(await readFile(join(storage, 'compose-credentials.json'), 'utf8'))
    }
  }
}

async function upgradeNotice(installed, work, storage, url, unicode, screenshots) {
  const settingsFile = join(storage, 'ui-settings.json')
  const previous = JSON.parse(await readFile(settingsFile, 'utf8'))
  // Keep the prepared profile and its model. Simulate the settings written before 0.2.
  delete previous.showRelease020
  await writeFile(settingsFile, JSON.stringify(previous), { mode: 0o600 })
  for (const upgrading of [true, false]) {
    const app = await launchInstalled(installed, work, url, unicode)
    try {
      await isolateKeychain(app)
      const page = await app.firstWindow()
      await page.getByRole('button', { name: /^릴스 만들기/u }).and(page.locator(':enabled')).waitFor()
      const notice = linkToChanges(page)
      if (upgrading) {
        await notice.waitFor()
        await snapshot(page, screenshots, '01-update-notice')
        await activate(notice)
        await page.getByRole('heading', { name: '새로워진 점', exact: true }).waitFor()
        await activate(page.getByRole('button', { name: '이전', exact: true }))
        await activate(page.getByRole('button', { name: '닫기', exact: true }))
        await notice.waitFor({ state: 'hidden' })
        assert.equal(JSON.parse(await readFile(settingsFile, 'utf8')).showRelease020, false)
        await snapshot(page, screenshots, '02-update-dismissed')
      } else {
        assert.equal(await notice.count(), 0)
      }
    } finally { await app.close() }
  }
}

async function complete(app, page, call, work, storage, screenshots) {
  const photo = join(root, 'sample_movie.MOV')
  const output = join(work, '결과 폴더')
  const problem = join(work, 'problem.zip')
  await stat(photo)
  await mkdir(output)
  await isolateKeychain(app)
  await app.evaluate(({ dialog }, inputs) => {
    dialog.showOpenDialog = async (...args) => {
      const directory = args.at(-1).properties.includes('openDirectory')
      return { canceled: false, filePaths: [directory ? inputs.output : inputs.photo] }
    }
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: inputs.problem })
  }, { photo, output, problem })
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
  const heading = (name) => page.getByRole('heading', { name, exact: true })
  const press = (name) => activate(button(name))
  assert.equal(await linkToChanges(page).count(), 0)
  await button('설정').click({ timeout: 10_000 })
  await page.getByText('키 없음', { exact: true }).nth(1).waitFor()
  assert.equal(await app.evaluate(() => globalThis.releaseKeychainOpens), 0)
  await verifyKeys(page, call, storage)
  const fonts = page.getByRole('region', { name: '글꼴', exact: true })
  for (const column of ['릴리컷 글꼴', '지금 대신 쓰는 글꼴', '내 글꼴 파일']) {
    await fonts.getByRole('columnheader', { name: column, exact: true }).waitFor()
  }
  for (const name of ['잘난체', 'Giants', 'ONE Mobile POP']) {
    await fonts.getByRole('rowheader', { name, exact: true }).waitFor()
  }
  assert.equal(await fonts.getByRole('button', { name: '파일 넣기', exact: true }).count(), 3)
  await fonts.scrollIntoViewIfNeeded()
  await snapshot(page, screenshots, '03-settings-fonts')
  const about = page.getByRole('region', { name: '정보', exact: true })
  await about.getByRole('heading', { name: `쇼트컷 ${version}`, exact: true }).waitFor()
  await about.getByRole('heading', { name: '새로워진 점', exact: true }).waitFor()
  await about.getByText(whatsNew, { exact: true }).waitFor()
  await about.scrollIntoViewIfNeeded()
  await snapshot(page, screenshots, '04-settings-about')
  await press('폴더 고르기')
  await page.getByText(output, { exact: true }).waitFor()
  const notice = await Promise.all([app.waitForEvent('window'), press('글꼴과 소리 출처 보기')]).then(([window]) => window)
  await notice.getByRole('heading', { name: '사용한 글꼴·소리·사진 안내', exact: true }).waitFor()
  await notice.getByRole('heading', { name: '사진', exact: true }).waitFor()
  await notice.getByText('ffmpeg (darwin-arm64)', { exact: true }).waitFor()
  await notice.getByRole('heading', { name: 'face_landmarker.task', exact: true }).waitFor()
  await notice.close()
  await press('문제 보고 파일 만들기')
  await page.getByText('문제 보고 파일을 저장했어요. 필요한 곳에 직접 보내 주세요.').waitFor()
  assert.ok((await stat(problem)).size > 100)
  if (process.platform === 'darwin') {
    execFileSync('unzip', ['-t', problem], { stdio: 'pipe' })
    assertNoKeys(execFileSync('unzip', ['-p', problem], { encoding: 'utf8' }))
  }
  const logs = join(storage, 'logs')
  for (const name of (await readdir(logs)).filter((name) => name.endsWith('.jsonl'))) {
    assertNoKeys(await readFile(join(logs, name), 'utf8'))
  }
  await press('이전')
  const started = performance.now()
  await press(/^릴스 만들기/u)
  await press('영상 고르기')
  await heading('어떤 릴스를 만들까요?').waitFor()
  const jumpcut = page.getByRole('group', { name: '컷 사이마다 화면 거리를 바꿀까요?' })
  await jumpcut.getByText('잘린 곳마다 가까이·보통을 번갈아 보여 줘서 끊긴 느낌을 줄여요(점프컷).', { exact: true }).waitFor()
  assert.deepEqual(await jumpcut.getByRole('button').allTextContents(), ['바꾸지 않기', '가볍게', '또렷하게'])
  assert.equal(await button('바꾸지 않기').getAttribute('aria-pressed'), 'true')
  await jumpcut.scrollIntoViewIfNeeded()
  await snapshot(page, screenshots, '05-reel-jumpcut')
  await press('가볍게')
  assert.equal(await button('가볍게').getAttribute('aria-pressed'), 'true')
  await press('다음')
  await page.getByRole('textbox', { name: '주제' }).fill('주간 표현 점검')
  await page.getByRole('textbox', { name: '댓글로 받을 키워드가 있나요?' }).fill('표현')
  await press('만들기')
  await heading('AI에 대본 글을 보내도 될까요?').waitFor()
  await press('AI 없이 만들기')
  await page.getByRole('img', { name: '장면 한눈에보기' }).waitFor()
  await press('고칠 곳이 있어요')
  await press('장면 바꾸기')
  await press('장면 추가')
  const search = page.getByRole('searchbox', { name: '장면 이름이나 번호', exact: true })
  for (const [id, label] of [['R35', '유리 위젯'], ['R116', '세 칸 비교']]) {
    await search.fill(id)
    const result = page.getByRole('region', { name: '장면 목록' }).getByRole('button', { name: new RegExp(`^${id} · ${label}`, 'u') })
    await result.scrollIntoViewIfNeeded()
    await result.locator('img').evaluate((image) => image.decode())
    await snapshot(page, screenshots, `06-scene-${id}`)
  }
  await press('이대로 만들기')
  await heading('완성했어요').waitFor()
  await page.waitForFunction(() => document.querySelector('video')?.duration > 0)
  const reelMs = Math.round(performance.now() - started)
  await press('이 영상으로 카드뉴스도 만들기')
  await press('만들기')
  await heading('AI에 대본 글을 보내도 될까요?').waitFor()
  await press('AI 없이 만들기')
  await page.getByRole('img', { name: '카드뉴스 한눈에보기' }).waitFor()
  await press('이대로 만들기')
  await heading('완성했어요').waitFor()
  await press('게시 글 복사')
  await page.getByText('게시 글을 복사했어요.').waitFor()
  const { body: jobs } = await call('GET', '/v1/jobs?status=completed')
  const video = jobs.find(({ type }) => type === 'render')
  const cards = jobs.find(({ type, exportPath }) => type === 'cardnews' && exportPath)
  const compose = jobs.filter(({ type }) => type === 'compose')
  assert.ok(video?.exportPath && cards?.exportPath)
  assert.equal(video.projectId, cards.projectId)
  assert.equal(compose.length, 2)
  assert.ok(compose.every(({ input }) => input.provider === 'rules'))
  assert.equal(compose.find(({ input }) => input.target === 'reel').input.jumpcut, 'light')
  assert.ok(video.exportPath.startsWith(output))
  assert.ok(cards.exportPath.startsWith(output))
  assert.ok((await stat(video.exportPath)).size > 0)
  assert.ok((await stat(join(cards.exportPath, '한눈에보기.jpg'))).size > 0)
  return { reelMs, reelAndCardsMs: Math.round(performance.now() - started),
    video: video.exportPath, cards: cards.exportPath, imageCount: cards.artifacts.filter(({ kind }) => kind === 'image').length - 1,
    report: problem, hasNotices: true, testedIsolatedKeys: true, projectId: video.projectId, storage }
}

async function main() {
  const dmg = resolve(process.argv[2] ?? join(root, `release/short-cut-${version}-arm64.dmg`))
  assert.ok(process.argv[3], '모델 원본 폴더를 로컬 미러에 지정해 주세요.')
  const base = await mkdtemp(join(tmpdir(), 'shortcut-e8-review-'))
  console.log(JSON.stringify({ work: base }))
  const installed = await install(dmg, base)
  const { server, url } = await mirror(process.argv[3])
  const verified = []
  try {
    for (const unicode of process.argv.includes('--unicode-only') ? [true] : [false, true]) {
      const work = join(base, unicode ? 'unicode' : 'ascii')
      await mkdir(work)
      const screenshots = join(homedir(), 'Movies', 'short-cut', '_시험용', '0.2', '설치 점검', unicode ? '한글 경로' : '영문 경로')
      await mkdir(screenshots, { recursive: true })
      const result = await cleanRun(installed, work, url, unicode,
        (app, page, call, folder, storage) => complete(app, page, call, folder, storage, screenshots))
      await upgradeNotice(installed, work, result.storage, url, unicode, screenshots)
      verified.push({ ...result, screenshots, upgradeNotice: true })
      await writeFile(join(base, 'checklist.json'), JSON.stringify(verified, null, 2))
      console.log(JSON.stringify(verified.at(-1)))
    }
  } finally { await new Promise((done) => server.close(done)) }
}
main().catch((error) => {
  const message = keyExamples.flatMap(({ first, replacement }) => [first, replacement])
    .reduce((text, key) => text.replaceAll(key, '[시험 키]'), error.message)
  console.error(error.name, message)
  process.exitCode = 1
})
