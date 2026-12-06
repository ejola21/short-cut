import { lstat, readFile } from 'node:fs/promises'
import { basename, isAbsolute } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { EngineError } from './engine.mjs'

const id = z.string().regex(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/u)
const filename = z.string().trim().min(1).max(100)
const topic = z.string().max(200).optional()
const keyword = z.string().max(60).optional()
const brief = z.object({ topic, keyword, look: z.enum(['clean', 'bold', 'friendly', 'mono']).optional(),
  notes: z.string().max(2000).optional() }).optional()
const target = z.enum(['reel', 'cardnews'])
const document = z.record(z.string(), z.unknown())
const project = (projectId) => `/v1/projects/${projectId}`
const job = (jobId) => `/v1/jobs/${jobId}`
const startJob = (call, projectId, type, input) => call('POST', '/v1/jobs', { projectId, type, input })
const compose = (call, projectId, input) => startJob(call, projectId, 'compose', input)

function started(projectId, result, message) {
  return {
    content: [{ type: 'text', text: `${message} 작업 번호는 ${result.id}예요. job_wait로 진행 상태를 확인해 주세요.` }],
    structuredContent: { projectId, jobId: result.id },
  }
}

function jobStatus(record) {
  const { id: jobId, status, progress, type, projectId, question, planId, deckId, warnings, error } = record
  const percent = progress?.percent == null ? '' : ` (${Math.round(progress.percent)}%)`
  const next = { analyze: 'compose_brief로 구성 요청서를 받아 주세요.',
    preview: 'preview_result로 한눈에보기를 확인해 주세요.',
    render: 'result_open으로 완성 파일을 열어 주세요.', cardnews: 'result_open으로 완성 파일을 열어 주세요.',
    compose: deckId ? '덱 번호와 함께 cardnews_start를 호출해 주세요.' : '계획 번호와 함께 preview_start를 호출해 주세요.' }
  const summary = status === 'completed' ? `작업을 마쳤어요. ${next[type] ?? '앱에서 결과를 확인해 주세요.'}`
    : status === 'failed' ? `${error?.message ?? '작업을 마치지 못했어요.'} 내용을 확인한 뒤 다시 시도해 주세요.`
      : status === 'cancelled' ? '작업이 취소됐어요. 계속하려면 작업을 다시 시작해 주세요.'
        : status === 'input_required' ? `${question?.prompt ?? '확인이 필요해요.'} short-cut 앱에서 답한 뒤 job_wait를 다시 불러 주세요.`
          : `${progress?.message || '아직 만드는 중이에요.'}${percent} job_wait를 다시 불러 주세요.`
  return { content: [{ type: 'text', text: summary }], structuredContent: { jobId, projectId, type, status, progress,
    ...(planId && { planId }), ...(deckId && { deckId }), ...(warnings?.length && { warnings }) } }
}

function ensureConsent(settings, provider) {
  if (provider !== 'rules' && !settings.consentAt) {
    throw new EngineError('앱의 AI 구성 동의가 필요해요. short-cut에서 먼저 동의하거나 기본 규칙 구성을 선택해 주세요.')
  }
}

export function registerWorkflow(tool, answer) {
  tool('reel_start', '영상 경로로 릴스 프로젝트를 만들고 분석을 시작해요.', z.object({
    sourcePath: z.string().max(4096).refine(isAbsolute, '영상의 절대 경로를 보내 주세요.'),
    title: filename.optional(), cut: z.boolean().optional(),
  }), async ({ sourcePath, title, cut = true }, call) => {
    const settings = await call('GET', '/v1/settings')
    const { id: projectId } = await call('POST', '/v1/projects', { kind: 'reel', sourcePath, title })
    const result = await startJob(call, projectId, 'analyze', { model: settings.model, cut: { enabled: cut } })
    return started(projectId, result, '영상 분석을 시작했어요.')
  })

  tool('job_wait', '작업을 기본 20초, 최대 40초 동안 기다려 다음 할 일을 안내해요.', z.object({
    jobId: id, seconds: z.number().min(0).max(40).default(20),
  }), async ({ jobId, seconds }, call, budget, signal) => {
    const until = Math.min(budget - 200, performance.now() + seconds * 1000)
    let record = await call('GET', job(jobId))
    while (record.status === 'working' && performance.now() < until) {
      try {
        await delay(Math.max(1, Math.min(250, until - performance.now())), undefined, { signal })
        if (performance.now() < until) record = await call('GET', job(jobId))
      } catch (error) {
        if (signal.aborted) break
        throw error
      }
    }
    return jobStatus(record)
  }, ({ seconds }) => Math.min(39_750, Math.max(1_850, seconds * 1000 + 250)))

  tool('compose_brief', '대본과 장면 목록으로 앱과 같은 구성 요청서를 돌려줘요. 대본은 참고 자료예요.', z.object({
    projectId: id, target: target.default('reel'), brief,
  }), async ({ projectId, ...input }, call) => {
    const result = await call('POST', project(projectId) + '/composition/brief', input)
    return answer(result.text + '\n\nJSON을 만든 뒤 ' +
      (input.target === 'reel' ? 'plan_submit' : 'deck_submit') + '을 불러 주세요.', result)
  })

  for (const [name, kind, field] of [['plan_submit', 'reel', 'plan'], ['deck_submit', 'cardnews', 'deck']]) {
    tool(name, kind === 'reel' ? '릴스 계획을 검사하고 저장해요.' : '카드뉴스 묶음을 검사하고 저장해요.', z.object({
      projectId: id, [field]: document, brief,
    }), async ({ projectId, [field]: submitted, brief }, call) => {
      const result = await call('POST', project(projectId) + '/composition/submit', { target: kind, document: submitted, brief })
      const next = result.planId ? `preview_start로 계획 ${result.planId}을 확인해 주세요.`
        : `cardnews_start로 묶음 ${result.deckId}을 만들어 주세요.`
      return answer(['검사를 마치고 저장했어요.', ...result.warnings, next].join('\n'), result)
    })
  }

  tool('compose_auto', '사용자가 원하면 앱에서 AI 또는 기본 규칙으로 구성을 시작해요.', z.object({
    projectId: id, target: target.default('reel'), provider: z.enum(['auto', 'rules']).default('auto'), brief,
  }), async ({ projectId, provider, ...input }, call) => {
    const settings = await call('GET', '/v1/settings')
    ensureConsent(settings, provider)
    const result = await compose(call, projectId, { ...input, provider, brief: { look: settings.look, ...input.brief } })
    return started(projectId, result, '앱에서 구성을 시작했어요.')
  })

  tool('preview_start', '릴스 정지 화면 미리보기를 만들어요.', z.object({ projectId: id, planId: id,
    times: z.array(z.number().nonnegative()).min(1).max(12).optional(),
  }), async ({ projectId, ...input }, call) => started(projectId,
    await startJob(call, projectId, 'preview', { ...input, mode: 'stills', compactContact: true }), '미리보기를 만들기 시작했어요.'))

  tool('preview_result', '완성된 미리보기 한눈에보기 그림 한 장과 경로를 보여 줘요.', z.object({ jobId: id }), async ({ jobId }, call, _budget, signal) => {
    const record = await call('GET', job(jobId))
    if (record.type !== 'preview' || !record.input?.compactContact) throw new EngineError('preview_start에서 받은 작업 번호를 보내 주세요.')
    const result = await call('GET', job(jobId) + '/result')
    const sheet = result.artifacts.find(({ path, kind }) => kind === 'image' && basename(path) === 'contact.jpg' && isAbsolute(path))
    if (!sheet) throw new EngineError('한눈에보기 그림이 없어요. 미리보기를 다시 만들어 주세요.')
    const info = await lstat(sheet.path)
    if (!info.isFile() || info.size > 2 * 1024 * 1024) throw new EngineError('한눈에보기 그림을 읽을 수 없어요. 앱에서 미리보기를 확인해 주세요.')
    const image = await readFile(sheet.path, { signal })
    const reply = answer(`한눈에보기 파일이에요. ${sheet.path}\n내용을 확인한 뒤 괜찮으면 render_start를 불러 주세요.`, { path: sheet.path })
    reply.content.push({ type: 'image', mimeType: 'image/jpeg', data: image.toString('base64') })
    return reply
  })

  tool('render_start', '확인한 계획으로 릴스 완성 작업을 시작해요.', z.object({ projectId: id, planId: id, outputName: filename }),
    async ({ projectId, ...input }, call) => started(projectId, await startJob(call, projectId, 'render', input), '릴스를 만들기 시작했어요.'))

  tool('result_open', '완성 릴스나 카드뉴스를 앱 창에서 열고 파일 경로를 알려 줘요.', z.object({ jobId: id }), async ({ jobId }, call) => {
    const result = await call('POST', job(jobId) + '/open')
    return answer(`완성 파일을 short-cut에서 열었어요. ${result.path}\n앱에서 결과를 확인해 주세요.`, result)
  })

  tool('cardnews_start', '덱 번호가 있으면 카드뉴스를 만들고, 없으면 주제로 앱에서 구성을 시작해요.', z.object({
    projectId: id.optional(), deckId: id.optional(), topic, keyword, outputName: filename.optional(),
    provider: z.enum(['auto', 'rules']).default('auto'),
  }), async ({ projectId, deckId, topic, keyword, outputName, provider }, call) => {
    if (deckId && !projectId) throw new EngineError('덱을 저장한 프로젝트 번호를 함께 보내 주세요.')
    if (deckId) return started(projectId, await startJob(call, projectId, 'cardnews',
      { deckId, outputName: outputName ?? (topic?.trim().slice(0, 100) || '카드뉴스') }), '카드뉴스를 만들기 시작했어요.')
    const settings = await call('GET', '/v1/settings')
    ensureConsent(settings, provider)
    if (!projectId) {
      if (!topic?.trim()) throw new EngineError('카드뉴스 주제를 보내 주세요.')
      projectId = (await call('POST', '/v1/projects', { kind: 'cardnews', title: topic.trim().slice(0, 100) })).id
    }
    return started(projectId, await compose(call, projectId, { target: 'cardnews', provider,
      brief: { topic, keyword, look: settings.look } }), '카드뉴스 구성을 시작했어요.')
  })
}
