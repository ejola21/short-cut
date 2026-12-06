import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

const root = fileURLToPath(new URL('../../', import.meta.url))
const desktop = join(root, 'apps/desktop')
const adapter = join(root, 'packages/mcp-adapter')
const { _electron } = createRequire(join(desktop, 'package.json'))('playwright')
const sdk = createRequire(join(adapter, 'package.json'))
const { Client } = sdk('@modelcontextprotocol/client')
const { StdioClientTransport } = sdk('@modelcontextprotocol/client/stdio')
const outputName = 'MCP 검증 릴스'
const source = join(root, 'sample_movie.MOV')
const traceEntry = fileURLToPath(new URL('./trace.mjs', import.meta.url))
const bundle = join(root, 'dist/mcp/claude-code')

async function runClaude(work, env) {
  const plugin = join(work, 'claude-code')
  await cp(bundle, plugin, { recursive: true })
  const config = join(plugin, '.mcp.json')
  const settings = JSON.parse(await readFile(config, 'utf8'))
  settings.mcpServers['short-cut'].args.unshift(traceEntry)
  await writeFile(config, JSON.stringify(settings))
  const names = ['shortcut_status', 'reel_start', 'job_wait', 'compose_brief', 'plan_submit',
    'preview_start', 'preview_result', 'render_start', 'result_open', 'scenes_list']
  const allowed = names.map((name) => `mcp__plugin_short-cut_short-cut__${name}`).join(',')
  const prompt = [
    '쇼트컷 플러그인의 릴스 흐름을 실제 도구만으로 점검해 주세요. 셸 도구는 사용하지 마세요.',
    `영상의 절대 경로는 ${source} 입니다. 결과 이름은 ${outputName}으로 해 주세요.`,
    '질문 답변은 잘라내기, 알아서 골라 주세요, 알아서, 전체 화면 알아서, 나눠 줄 자료 없음, 키워드 없음입니다. 주제는 영어 표현 차이입니다.',
    '아래 순서에 따라 실제 도구를 호출하세요.',
    'reel_start → job_wait → compose_brief → plan_submit → preview_start → job_wait → preview_result → render_start → job_wait → result_open.',
    'job_wait는 seconds 40과 같은 작업 번호로 완성될 때까지 반복해 주세요.',
    '구성 요청서를 받아 영상 길이와 발화 시각에 맞는 계획 JSON을 직접 작성하고 plan_submit으로 검사해 주세요.',
    '미리보기는 0.5초, 2초, 8초, 13초, 18초 다섯 장을 지정해 주세요. 이번 점검에서는 미리보기 후 바로 진행하는 데 동의했어요.',
    '미리보기 응답의 그림 본문이나 대본을 글로 되풀이하지 말고 완성 파일 경로만 답해 주세요.',
  ].join('\n')
  const args = ['-p', '--plugin-dir', plugin, '--setting-sources', '', '--permission-prompts', 'none', '--no-session-persistence',
    '--tools', '', '--allowedTools', allowed, '--output-format', 'stream-json', '--verbose', prompt]
  const child = spawn('claude', args, { cwd: work, env, stdio: ['ignore', 'pipe', 'ignore'], signal: AbortSignal.timeout(480_000) })
  const exit = new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve) })
  let outcome
  let pluginConnected
  for await (const line of createInterface({ input: child.stdout })) {
    const event = JSON.parse(line)
    if (event.type === 'system' && event.subtype === 'init') {
      pluginConnected = event.mcp_servers?.find(({ name }) => name === 'plugin:short-cut:short-cut')?.status ??
        event.mcp_servers?.find(({ name }) => name.includes('short-cut'))?.status
      console.log(JSON.stringify({ pluginConnected }))
    }
    if (event.type === 'result') {
      outcome = { subtype: event.subtype, isError: event.is_error, turns: event.num_turns,
        ...(event.is_error && /(?:rate limit|usage limit|limit reached)/iu.test(event.result ?? '') && { limit: true }) }
      console.log(JSON.stringify({ outcome }))
    }
  }
  const status = await exit
  assert.equal(status, 0, JSON.stringify({ status, pluginConnected, outcome }))
  assert.equal(outcome?.isError, false)
}

async function runSdk(env) {
  const client = new Client({ name: 'short-cut-release-check', version: '1.0.0' })
  await client.connect(new StdioClientTransport({ command: process.execPath,
    args: [traceEntry, join(bundle, 'src/index.mjs')], env }))
  try {
    async function call(name, args = {}) {
      const value = await client.callTool({ name, arguments: args }, { timeout: 45_000 })
      assert.equal(value.isError ?? false, false, `${name}에 실패했습니다.`)
      return value.structuredContent
    }
    async function wait(jobId) {
      for (let count = 0; count < 8; count++) {
        const current = await call('job_wait', { jobId, seconds: 40 })
        if (current.status === 'completed') return
        assert.equal(current.status, 'working')
      }
      assert.fail('작업 제한 시간을 넘었습니다.')
    }
    const reel = await call('reel_start', { sourcePath: source })
    await wait(reel.jobId)
    const brief = { topic: '영어 표현 차이', notes: '영어 표현과 한국어 예시를 듣기 쉽게 구성해 주세요.' }
    const { duration } = await call('compose_brief', { projectId: reel.projectId, brief })
    const { reelExample } = await import('../../apps/desktop/src/main/engine/compose/rules.ts')
    const plan = structuredClone(reelExample)
    const ratio = duration / plan.source.durationSec
    plan.source.durationSec = duration
    for (const item of plan.items) { item.start *= ratio; item.end *= ratio }
    const { planId } = await call('plan_submit', { projectId: reel.projectId, plan, brief })
    const preview = await call('preview_start', { projectId: reel.projectId, planId, times: [0.5, 2, 8, 13, 18] })
    await wait(preview.jobId)
    await call('preview_result', { jobId: preview.jobId })
    const render = await call('render_start', { projectId: reel.projectId, planId, outputName })
    await wait(render.jobId)
    await call('result_open', { jobId: render.jobId })
  } finally { await client.close() }
}

async function main() {
  assert.equal(process.platform, 'darwin')
  await stat(source)
  const work = await mkdtemp(join(tmpdir(), 'shortcut-e9-review-'))
  const profile = join(work, 'profile')
  const engineFile = join(profile, 'engine.json')
  const trace = join(work, 'tools.jsonl')
  const env = { ...process.env, SHORTCUT_ENGINE_FILE: engineFile, SHORTCUT_MCP_TRACE: trace }
  assert.ok(env.SHORTCUT_MODELS_DIR, 'SHORTCUT_MODELS_DIR에 medium 모델 폴더를 지정해 주세요.')
  await mkdir(profile)
  console.log(JSON.stringify({ work, trace }))
  const app = await _electron.launch({ args: [desktop, '--background', '--user-data-dir=' + profile], env, timeout: 45_000 })
  try {
    for (let i = 0; i < 100 && !await stat(engineFile).catch(() => undefined); i++) await sleep(100)
    await stat(engineFile)
    if (process.argv.includes('--sdk')) await runSdk(env)
    else await runClaude(work, env)
    const calls = (await readFile(trace, 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
    const steps = ['reel_start', 'job_wait', 'compose_brief', 'plan_submit', 'preview_start', 'job_wait', 'preview_result',
      'render_start', 'job_wait', 'result_open']
    let next = 0
    for (const call of calls) {
      assert.ok(call.ms <= (call.tool === 'job_wait' ? 40_000 : 2_000), JSON.stringify(call))
      if (steps[next] === call.tool && !call.error && (call.tool !== 'job_wait' || call.status === 'completed')) next++
    }
    assert.equal(next, steps.length, `완료 기록이 없는 도구가 있습니다. ${steps[next]}`)
    const preview = calls.find(({ tool, path }) => tool === 'preview_result' && path)
    const video = calls.find(({ tool, path }) => tool === 'result_open' && path)
    assert.equal(preview?.images, 1)
    assert.ok(video?.path)
    await stat(video.path)
    const jpeg = execFileSync(join(root, 'native/darwin-arm64/ffprobe'),
      ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'json', preview.path], { encoding: 'utf8' })
    const [{ width, height }] = JSON.parse(jpeg).streams
    assert.ok(Math.max(width, height) <= 1080)
    const pages = app.windows()
    for (const page of pages) {
      if (await page.locator('video').count()) {
        await page.waitForFunction(() => Number.isFinite(document.querySelector('video')?.duration), undefined, { timeout: 5_000 })
        const summary = { calls, preview: { ...preview, width, height }, video: video.path, videoLoaded: true }
        await writeFile(join(work, 'result.json'), JSON.stringify(summary, null, 2))
        console.log(JSON.stringify(summary))
        return
      }
    }
    assert.fail('완성 영상을 재생하는 쇼트컷 창을 찾지 못했습니다.')
  } finally { await app.close() }
}

main().catch((error) => { console.error(error.name, error.message); process.exitCode = 1 })
