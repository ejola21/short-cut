const assert = require('node:assert/strict')
const { execFile } = require('node:child_process')
const { mkdir, mkdtemp, readFile, writeFile, rename, rm, stat } = require('node:fs/promises')
const { homedir, tmpdir } = require('node:os')
const { resolve, join } = require('node:path')
const { performance } = require('node:perf_hooks')
const { createRequire } = require('node:module')
const { promisify } = require('node:util')
const exec = promisify(execFile)
const root = resolve(__dirname, '../..')
const desktop = join(root, 'apps', 'desktop')
const appRequire = createRequire(join(desktop, 'package.json'))
const { _electron } = appRequire('playwright')
const delay = (ms) => new Promise((done) => setTimeout(done, ms))

async function main() {
  const work = await mkdtemp(join(tmpdir(), 'shortcut-e7-review-'))
  const shots = join(work, 'screenshots'), frames = join(work, 'frames'), profile = join(work, 'data')
  await Promise.all([mkdir(shots), mkdir(frames), mkdir(profile)])
  console.log(JSON.stringify({ work, shots }))
  const file = resolve(process.argv[2] || join(root, 'sample_movie.MOV'))
  const movie = resolve(process.argv[3] || join(homedir(), 'Movies', 'short-cut', '화면 사용 녹화.mp4'))
  await stat(file)
  const machine = await _electron.launch({ executablePath: appRequire('electron'), args: ['.', '--user-data-dir=' + profile],
    cwd: desktop, timeout: 45_000, env: { ...process.env } })
  const window = await machine.firstWindow({ timeout: 45_000 })
  window.setDefaultTimeout(95_000)
  let recording = true, stop
  const snapshots = []
  const shot = (name) => window.screenshot({ path: join(shots, name + '.png'), timeout: 10_000 })
  const get = (path) => window.evaluate((value) => window.shortcut.api.request('GET', value), path)
  const ready = (role, name) => window.getByRole(role, { name, exact: true }).waitFor()
  const click = (name) => window.getByRole('button', { name, exact: true }).click()
  const title = 'bored vs boring'
  let done = false
  try {
    // 실제 앱 파일 선택 동작을 사용하되 OS 모달의 파일 선택 답만 자동으로 준다.
    await machine.evaluate(({ dialog }, selection) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [selection] })
    }, file)
    await ready('heading', '무엇을 만들까요?')
    stop = (async () => {
      while (recording) {
        const index = snapshots.length
        const filename = `frame-${String(index + 1).padStart(5, '0')}.jpg`
        const time = performance.now()
        try {
          await window.screenshot({ path: join(frames, filename), type: 'jpeg', quality: 76, timeout: 2200 })
          snapshots.push({ filename, time })
        } catch { if (!recording) break }
        await delay(400)
      }
    })()
    await shot('00-home')
    await click('설정')
    await ready('heading', '설정')
    const priority = (await get('/v1/settings')).body.priority
    for (let index = priority.indexOf('codex-cli'); index > 0; index--) await click('코덱스 우선순위 올리기')
    await window.getByRole('button', { name: '코덱스 우선순위 올리기' }).waitFor()
    await window.waitForFunction(async () => {
      const statuses = (await window.shortcut.api.request('GET', '/v1/providers')).body
      return statuses.some(({ id, status }) => id === 'codex-cli' && status === 'ready')
    }, undefined, { timeout: 15_000 })
    await shot('01-settings')
    await click('이전')
    await window.getByRole('button', { name: /^릴스 만들기/u }).click()
    await shot('02-reel-video')
    await click('영상 고르기')
    await ready('heading', '어떤 릴스를 만들까요?')
    await shot('03-reel-method')
    await click('다음')
    await ready('heading', '나눠 줄 자료가 있나요?')
    await window.getByRole('textbox', { name: '주제' }).fill(title)
    await window.getByRole('textbox', { name: '댓글로 받을 키워드가 있나요?' }).fill('표현')
    await shot('04-reel-reference')
    await click('만들기')
    await ready('heading', 'AI에 대본 글을 보내도 될까요?')
    await shot('05-consent')
    await click('동의하고 계속')
    await ready('heading', '만드는 중이에요.')
    await shot('06-reel-working')
    await ready('img', '장면 한눈에보기')
    await window.waitForFunction(() => [...document.images].some((image) => image.alt === '장면 한눈에보기' && image.naturalWidth))
    await shot('07-reel-review')
    await click('고칠 곳이 있어요')
    await click('자막 고치기')
    const first = window.getByRole('textbox', { name: /^1번째 문장/u })
    const original = await first.inputValue()
    // 구두점 한 곳만 고치고 원문은 로그에 남기지 않는다.
    await first.fill(original.replace(/[.!?。]+$/u, '') + (original.endsWith('.') ? '!' : '.'))
    await shot('08-caption-edit')
    await click('저장')
    await window.getByRole('button', { name: '이대로 만들기' }).waitFor()
    await click('장면 바꾸기')
    const hook = window.getByRole('button', { name: /번째 장면 .*첫 장면에 뜨는 큰 문구/u })
    const candidate = await hook.count() ? hook.first() : window.getByRole('button', { name: /번째 장면 /u }).nth(1)
    await candidate.click()
    await click('이 장면으로 바꾸기')
    await window.getByRole('region', { name: '장면 목록' }).getByRole('button', { name: '알약 제목', exact: true }).click()
    await shot('09-scene-edit')
    await click('저장')
    await window.getByRole('button', { name: /번째 장면 알약 제목/u }).waitFor()
    await click('빠른 미리보기')
    await window.locator('video[aria-label="빠른 미리보기"]').waitFor()
    await window.waitForFunction(() => document.querySelector('video')?.duration > 0)
    await window.locator('video').evaluate((video) => { video.currentTime = 3; return video.play() })
    await delay(1300)
    await shot('10-quick-preview')
    await click('이대로 만들기')
    await ready('heading', '완성했어요')
    await window.waitForFunction(() => document.querySelector('video')?.duration > 0)
    await shot('11-reel-done')
    await click('이 영상으로 카드뉴스도 만들기')
    await ready('heading', '어떤 내용으로 만들까요?')
    await shot('12-card-topic')
    await click('만들기')
    await ready('heading', '만드는 중이에요.')
    await shot('13-card-working')
    await ready('img', '카드뉴스 한눈에보기')
    await window.waitForFunction(() => [...document.images].some((image) => image.alt === '카드뉴스 한눈에보기' && image.naturalWidth))
    await shot('14-card-review')
    await click('이대로 만들기')
    await ready('heading', '완성했어요')
    await click('게시 글 복사')
    await window.getByRole('status').getByText('게시 글을 복사했어요.').waitFor()
    await shot('15-card-done')
    const projects = (await get('/v1/projects')).body
    assert.equal(projects.length, 1)
    const id = projects[0].id
    const analysis = (await get(`/v1/projects/${id}/analysis`)).body
    assert.notEqual(analysis.transcript.segments[0].text, original)
    const { plan } = (await get(`/v1/projects/${id}/plans/latest`)).body
    assert.ok(plan.items.some(({ sceneId }) => sceneId === 'title.pill'))
    const jobs = (await get(`/v1/jobs?projectId=${id}&status=completed`)).body
    const verified = []
    for (const job of jobs.filter(({ type }) => type === 'compose')) {
      const artifact = job.artifacts.find(({ path }) => path.endsWith('compose-log.json'))
      const result = JSON.parse(await readFile(artifact.path, 'utf8'))
      assert.equal(result.provider, 'codex-cli')
      assert.equal(result.fallback, false)
      verified.push({ target: job.input.target, provider: result.provider, model: result.model })
    }
    assert.equal(verified.length, 2)
    const reel = jobs.find(({ type }) => type === 'render')
    const cards = jobs.find(({ type, exportPath }) => type === 'cardnews' && exportPath)
    assert.ok(reel?.exportPath && cards?.exportPath)
    const summary = { project: id, shots, movie, media: { reel: reel.exportPath, cards: cards.exportPath }, verified }
    await writeFile(join(work, 'result.json'), JSON.stringify(summary, null, 2))
    console.log(JSON.stringify(summary))
    done = true
  } catch (error) {
    await shot('99-error').catch(() => undefined)
    const problem = await window.getByRole('alert').textContent({ timeout: 1000 }).catch(() => null)
    if (problem) console.error(problem)
    throw error
  } finally {
    recording = false
    await stop
    await machine.close()
    if (snapshots.length > 1) {
      const list = snapshots.flatMap(({ filename, time }, index) => [
        `file '${filename}'`, `duration ${((snapshots[index + 1]?.time ?? time + 700) - time) / 1000}`,
      ]).join('\n') + `\nfile '${snapshots.at(-1).filename}'\n`
      const concat = join(frames, 'frames.txt')
      await writeFile(concat, list)
      const ffmpeg = process.env.SHORTCUT_FFMPEG || join(root, 'native', `${process.platform}-${process.arch}`, 'ffmpeg')
      const encoded = join(work, 'screen.mp4')
      await exec(ffmpeg, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', concat, '-vf',
        'fps=15,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'h264_videotoolbox', '-b:v', '3M',
        '-movflags', '+faststart', encoded])
      if (done) {
        await rename(encoded, movie).catch(async (error) => {
          if (error.code !== 'EXDEV') throw error
          const { copyFile } = require('node:fs/promises')
          await copyFile(encoded, movie)
        })
        await rm(frames, { recursive: true })
      }
    }
  }
}
main().catch((error) => { console.error(error.name, error.message); process.exitCode = 1 })
