const assert = require('node:assert/strict')
const { test } = require('node:test')
const { resolve, join } = require('node:path')
const { mkdtemp, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { _electron } = require('playwright')

async function setup(t, error = false) {
  const profile = await mkdtemp(join(tmpdir(), 'shortcut-fake-ui-'))
  const app = await _electron.launch({ executablePath: require('electron'),
    args: [resolve(__dirname, '../../../tools/ui/fake-engine.cjs'), '--user-data-dir=' + profile, ...(error ? ['--fake-render-error'] : [])],
    timeout: 30_000 })
  t.after(async () => { await app.close(); await rm(profile, { recursive: true, force: true }) })
  const page = await app.firstWindow()
  page.setDefaultTimeout(9000)
  return { app, page, button: (name) => page.getByRole('button', { name, exact: typeof name === 'string' }),
    heading: (name) => page.getByRole('heading', { name, exact: true }).waitFor() }
}

test('빌드 화면은 릴스 질문, 컷 선택, 편집, 렌더 오류와 재시도, 카드뉴스 이어 만들기를 처리한다', { timeout: 50_000 }, async (t) => {
  const { page, button, heading } = await setup(t, true)
  await button(/^릴스 만들기/u).click()
  await button('영상 고르기').click()
  await heading('어떤 릴스를 만들까요?')
  assert.equal(await button('잘라내기 · 추천').getAttribute('aria-pressed'), 'true')
  await button('그대로 두기').click()
  await button('직접 고를게요').click()
  await button('얼굴 아래').click()
  await button('넣지 않기').click()
  await button('다음').click()
  await heading('나눠 줄 자료가 있나요?')
  await page.getByRole('textbox', { name: '주제' }).fill('하루 한 문장')
  await button('만들기').click()
  await heading('이렇게 보일 거예요')
  await button('장면 추가').click()
  await page.getByRole('region', { name: '장면 목록' }).getByRole('button', { name: '알약 제목', exact: true }).click()
  await button('저장').click()
  await button('자막 고치기').click()
  await page.getByRole('textbox', { name: /^1번째 문장/u }).fill('고친 자막')
  await button('저장').click()
  await button('이대로 만들기').click()
  await page.getByRole('alert').getByText('필요한 도구 또는 받아쓰기 모델이 없어요. 설정을 확인해 주세요.').waitFor()
  await button('다시 시도').click()
  await heading('완성했어요')
  await button('이 영상으로 카드뉴스도 만들기').click()
  await heading('어떤 내용으로 만들까요?')
  assert.equal(await page.getByRole('textbox', { name: '주제', exact: true }).inputValue(), '하루 한 문장')
  await button('만들기').click()
  await heading('AI에 대본 글을 보내도 될까요?')
  await button('기본 규칙으로 만들기').click()
  await heading('이렇게 보일 거예요')
  await page.getByRole('textbox', { name: '글자 칸 1' }).fill('바꾼 카드 제목')
  await button('저장').click()
  await button('이대로 만들기').click()
  await heading('완성했어요')
  await button('캡션 글 복사').click()
  await page.getByRole('status').getByText('캡션을 복사했어요.').waitFor()
  const jobs = await page.evaluate(async () => (await window.shortcut.api.request('GET', '/v1/jobs')).body)
  assert.equal(jobs.filter(({ type }) => type === 'analyze').length, 2)
  assert.ok(jobs.find(({ type, input }) => type === 'analyze' && input.cut?.enabled === false))
  assert.ok(jobs.filter(({ type }) => type === 'cardnews').every(({ projectId }) => projectId === jobs[0].projectId))
})

test('설정 화면은 비밀번호 입력을 비우며 화면과 설정 조회에 키를 남기지 않는다', { timeout: 35_000 }, async (t) => {
  const { page, button, heading } = await setup(t)
  await button('설정').click()
  await heading('설정')
  const key = 'unit-example-key-only'
  const input = page.getByLabel('오픈AI API API 키')
  await input.fill(key)
  await input.locator('xpath=../..').getByRole('button', { name: '키 저장' }).click()
  assert.equal(await input.inputValue(), '')
  assert.doesNotMatch(await page.locator('body').innerText(), /unit-example-key-only/u)
  const prefs = await page.evaluate(async () => (await window.shortcut.api.request('GET', '/v1/settings')).body)
  assert.doesNotMatch(JSON.stringify(prefs), /unit-example-key-only/u)
  await button('60 fps').click()
  await page.waitForFunction(async () => (await window.shortcut.api.request('GET', '/v1/settings')).body.fps === 60)
})


test('엔진 오류 코드는 사용자용 한국어 설명으로 표시하고 다시 연결할 수 있다', { timeout: 40_000 }, async (t) => {
  const { app, page, button } = await setup(t)
  const { ko } = require('../src/renderer/strings.ko.ts')
  for (const code of ['internal', 'invalid_input', 'runtime_missing', 'scene_error', 'engine_restarted', 'job_not_waiting',
    'worker_crashed', 'job_timeout', 'no_audio', 'body_too_large', 'not_found', 'storage_unavailable', 'consent_required',
    'transcript_confirmation', 'renderer_unresponsive', 'tracker_unresponsive']) assert.ok(ko.errors[code])
  const home = page.getByRole('heading', { name: '무엇을 만들까요?' })
  await home.waitFor()
  for (const [code, description] of Object.entries(ko.errors)) {
    await button('설정').click()
    await app.evaluate((_, value) => { globalThis.nextUiError = value }, code)
    await button('이전').click()
    await page.getByRole('alert').getByText(description, { exact: true }).waitFor()
    await button('다시 시도').click()
    await page.getByRole('alert').waitFor({ state: 'hidden' })
  }
})
