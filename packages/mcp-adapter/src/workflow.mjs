import { lstat, readFile } from 'node:fs/promises'
import { basename, isAbsolute } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { EngineError } from './engine.mjs'
import { creatorCopy } from './creator-copy.mjs'

const id = z.string().regex(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/u)
const filename = z.string().trim().min(1).max(100)
const topic = z.string().max(200).optional()
const keyword = z.string().max(60).optional()
const brief = z.object({ topic, keyword, look: z.enum(['clean', 'bold', 'friendly', 'mono', 'plain-mono', 'warm', 'navy', 'fast-open', 'calm-open', 'typewriter']).optional(),
  accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/u).optional(),
  notes: z.string().max(2000).optional() }).optional()
const target = z.enum(['reel', 'cardnews'])
const jumpcutOption = z.enum(['none', 'light', 'strong']).describe('점프컷. none은 바꾸지 않기, light는 가볍게, strong은 또렷하게예요.').optional()
export const templateNumber = z.string().trim().min(1).max(100)
export function matchesTemplate(entry, value) {
  const query = value.toLowerCase()
  const number = /^t?(\d{1,3})$/u.exec(query)?.[1]?.padStart(3, '0')
  return entry.id === query || Boolean(number && entry.legacyId === 'T' + number)
}
const document = z.record(z.string(), z.unknown())
const project = (projectId) => `/v1/projects/${projectId}`
const job = (jobId) => `/v1/jobs/${jobId}`
const startJob = (call, projectId, type, input) => call('POST', '/v1/jobs', { projectId, type, input })
const compose = (call, projectId, input) => startJob(call, projectId, 'compose', input)

function started(projectId, result, message) {
  return {
    content: [{ type: 'text', text: `${message} 만들기 진행 번호는 ${result.id}예요. job_wait로 진행 상태를 확인해 주세요.` }],
    structuredContent: { projectId, jobId: result.id },
  }
}

function jobStatus(record) {
  const { id: jobId, status, progress, type, projectId, question, planId, deckId, warnings, error, input, artifacts } = record
  const percent = progress?.percent == null ? '' : ` (${Math.round(progress.percent)}%)`
  const fitted = artifacts?.find(({ kind, path }) => kind === 'video' && basename(path) === 'reframe.mp4')
  const onlyFit = type === 'analyze' && input?.steps?.length === 1 && input.steps[0] === 'reframe'
  const next = { analyze: onlyFit ? 'preview_start로 달라진 화면을 확인해 주세요.' : 'compose_brief로 구성 요청서를 받아 주세요.',
    preview: 'preview_result로 한눈에보기를 확인해 주세요.',
    render: 'result_open으로 완성 파일을 열어 주세요.', cardnews: 'result_open으로 완성 파일을 열어 주세요.',
    compose: deckId ? '카드 묶음 번호와 함께 cardnews_start를 호출해 주세요.' : '구성 번호와 함께 preview_start를 호출해 주세요.' }
  const summary = status === 'completed' ? `만들기를 마쳤어요. ${next[type] ?? '앱에서 결과를 확인해 주세요.'}`
    : status === 'failed' ? `${error?.message ?? '만들기를 마치지 못했어요.'} 내용을 확인한 뒤 다시 시도해 주세요.`
      : status === 'cancelled' ? '만들기를 취소했어요. 계속하려면 다시 시작해 주세요.'
        : status === 'input_required' ? `${question?.prompt ?? '확인이 필요해요.'} short-cut 앱에서 답한 뒤 job_wait를 다시 불러 주세요.`
          : `${progress?.message || '아직 만드는 중이에요.'}${percent} job_wait를 다시 불러 주세요.`
  return { content: [{ type: 'text', text: creatorCopy(summary) }], structuredContent: { jobId, projectId, type, status, progress,
    ...(planId && { planId }), ...(deckId && { deckId }), ...(fitted && { reframedPath: fitted.path }),
    ...(warnings?.length && { warnings: warnings.map(creatorCopy) }) } }
}

function ensureConsent(settings, provider) {
  if (provider !== 'rules' && !settings.consentAt) {
    throw new EngineError('AI에 대본을 보내려면 쇼트컷에서 동의해 주세요. AI 없이도 만들 수 있어요.')
  }
}

export function registerWorkflow(tool, answer) {
  tool('reel_start', '고른 영상으로 릴스를 만들 준비를 시작해요.', z.object({
    sourcePath: z.string().max(4096).refine(isAbsolute, '영상의 절대 경로를 보내 주세요.'),
    title: filename.optional(), cut: z.boolean().optional(), reframe: z.boolean().optional(),
  }), async ({ sourcePath, title, cut = true, reframe }, call) => {
    const settings = await call('GET', '/v1/settings')
    const { id: projectId } = await call('POST', '/v1/projects', { kind: 'reel', sourcePath, title })
    const result = await startJob(call, projectId, 'analyze', { model: settings.model, cut: { enabled: cut }, reframe })
    return started(projectId, result, '영상 속 말을 자막으로 옮기기 시작했어요.')
  })

  tool('reel_reframe', '가로 영상이나 얼굴이 크게 나온 영상을 세로 화면에 맞추는 설정을 바꿔요.', z.object({
    projectId: id, enabled: z.boolean(),
  }), async ({ projectId, enabled }, call) => started(projectId,
    await startJob(call, projectId, 'analyze', { steps: ['reframe'], reframe: enabled }), '화면 맞추기를 적용하는 중이에요.'))

  tool('graphic_reel_new', 'M03,M31,M32처럼 장면 번호를 골라 영상 없이 릴스 구성을 만들어요.', z.object({
    assets: z.string().max(80), projectId: id.optional(), title: filename.optional(),
    texts: z.array(z.record(z.string(), z.string().max(250)).nullable()).max(8).optional(),
    background: z.string().regex(/^#[0-9a-fA-F]{6}$/u).optional(), sfx: z.boolean().optional(),
  }), async ({ assets, projectId, title, texts, background, sfx }, call) => {
    const ids = assets.split(/[,\s]+/u).filter(Boolean)
    if (ids.length < 2 || ids.length > 8 || ids.some((number) => !/^[Mm]0*(?:[1-9]\d?|100)$/u.test(number))) {
      throw new EngineError('M01에서 M100까지 장면 번호를 두 개에서 여덟 개까지 골라 주세요.')
    }
    if (texts && texts.length !== ids.length) throw new EngineError('고른 장면마다 글자 칸을 보내 주세요. 본보기 글자를 쓸 장면은 비워 주세요.')
    const selected = projectId ?? (await call('POST', '/v1/projects', { kind: 'reel', title: title || '영상 없이 만들기' })).id
    const result = await call('POST', project(selected) + '/graphic-plan', {
      scenes: ids.map((id, index) => ({ id: `M${Number(id.slice(1))}`, ...(texts?.[index] && { texts: texts[index] }) })), background, sfx,
    })
    return answer(`장면 구성을 저장했어요. 글자를 바꾸려면 이 릴스 번호로 graphic_reel_new를 다시 불러 주세요. 내용이 좋으면 preview_start로 미리보기를 시작해 주세요.`,
      { projectId: selected, ...result })
  })

  tool('job_wait', '지금 얼마나 만들어졌는지 최대 40초 동안 기다려 알려 줘요.', z.object({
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

  tool('compose_brief', '대본을 보고 어떤 자막과 장면을 넣을지 정할 수 있게 도와줘요.', z.object({
    projectId: id, target: target.default('reel'), brief,
  }), async ({ projectId, ...input }, call) => {
    const result = await call('POST', project(projectId) + '/composition/brief', input)
    const next = input.target === 'reel' ? 'plan_submit' : 'deck_submit'
    // 작성 도구가 쓰는 지시와 사용자 대본은 그대로 전달한다.
    return answer(`${result.text}\n\n장면을 고른 뒤 ${next}로 구성을 보내 주세요.`, result)
  })

  for (const [name, kind, field] of [['plan_submit', 'reel', 'plan'], ['deck_submit', 'cardnews', 'deck']]) {
    tool(name, kind === 'reel' ? '릴스에 넣을 장면과 순서를 확인하고 저장해요.' : '카드 문구와 순서를 확인하고 저장해요.', z.object({
      projectId: id, [field]: document, brief, ...(kind === 'reel' && { jumpcut: jumpcutOption }),
    }), async ({ projectId, [field]: submitted, brief, jumpcut }, call) => {
      const result = await call('POST', project(projectId) + '/composition/submit', {
        target: kind, document: jumpcut === undefined ? submitted : { ...submitted, jumpcut }, brief,
      })
      const next = result.planId ? `preview_start로 구성 ${result.planId}을 확인해 주세요.`
        : `cardnews_start로 묶음 ${result.deckId}을 만들어 주세요.`
      const warnings = result.warnings.map(creatorCopy)
      return answer(['내용을 확인하고 저장했어요.', ...(warnings.length ? ['확인할 점', ...warnings] : []), next].join('\n'), { ...result, warnings })
    })
  }

  tool('compose_auto', '사용자가 원하면 앱에서 AI 또는 기본 규칙으로 장면을 고르기 시작해요.', z.object({
    projectId: id, target: target.default('reel'), provider: z.enum(['auto', 'rules']).default('auto'), brief, jumpcut: jumpcutOption,
  }), async ({ projectId, provider, ...input }, call) => {
    if (input.target !== 'reel' && input.jumpcut !== undefined) throw new EngineError('점프컷은 말하는 영상으로 릴스를 만들 때 쓸 수 있어요.')
    const settings = await call('GET', '/v1/settings')
    ensureConsent(settings, provider)
    const result = await compose(call, projectId, { ...input, provider, brief: { look: settings.look, accent: settings.accent ?? undefined, ...input.brief } })
    return started(projectId, result, '앱에서 구성을 시작했어요.')
  })

  tool('set_apply', '말하는 영상에 세트의 효과를 넣고 수정할 수 있는 구성으로 저장해요.', z.object({
    projectId: id, setId: z.string().trim().regex(/^[Ss][0-9]{1,2}$/u), planId: id.optional(),
  }), async ({ projectId, ...input }, call) => {
    const result = await call('POST', project(projectId) + '/set-plan', input)
    return answer(`세트 효과를 넣었어요. preview_start로 구성 ${result.planId}을 확인해 주세요.`, result)
  })

  tool('preview_start', '만들기 전에 릴스의 주요 장면을 그림으로 보여 줘요.', z.object({ projectId: id, planId: id,
    times: z.array(z.number().nonnegative()).min(1).max(12).optional(),
  }), async ({ projectId, ...input }, call) => started(projectId,
    await startJob(call, projectId, 'preview', { ...input, mode: 'stills', compactContact: true }), '미리보기를 만들기 시작했어요.'))

  tool('preview_result', '주요 장면을 한 장으로 모아 보여 주고 저장 위치를 알려 줘요.', z.object({ jobId: id }), async ({ jobId }, call, _budget, signal) => {
    const record = await call('GET', job(jobId))
    if (record.type !== 'preview' || !record.input?.compactContact) throw new EngineError('미리보기를 시작할 때 받은 진행 번호를 알려 주세요.')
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

  tool('render_start', '확인한 구성대로 완성 영상을 만들어요.', z.object({ projectId: id, planId: id, outputName: filename }),
    async ({ projectId, ...input }, call) => started(projectId, await startJob(call, projectId, 'render', input), '릴스를 만들기 시작했어요.'))

  tool('result_open', '완성 릴스나 카드뉴스를 앱 창에서 열고 파일 경로를 알려 줘요.', z.object({ jobId: id }), async ({ jobId }, call) => {
    const result = await call('POST', job(jobId) + '/open')
    return answer(`완성 파일을 short-cut에서 열었어요. ${result.path}\n앱에서 결과를 확인해 주세요.`, result)
  })

  tool('cardnews_start', '카드 묶음이나 만들기 예시 번호 또는 새 주제로 카드뉴스를 시작해요.', z.object({
    projectId: id.optional(), deckId: id.optional(), topic, keyword, outputName: filename.optional(),
    template: templateNumber.optional(),
    provider: z.enum(['auto', 'rules']).default('auto'),
  }), async ({ projectId, deckId, topic, keyword, outputName, provider, template }, call) => {
    if (deckId && template) throw new EngineError('카드 묶음 번호와 만들기 예시 번호 중 하나만 골라 주세요.')
    if (deckId && !projectId) throw new EngineError('카드 묶음이 어느 영상이나 주제에 속하는지 번호도 알려 주세요.')
    if (deckId) return started(projectId, await startJob(call, projectId, 'cardnews',
      { deckId, outputName: outputName ?? (topic?.trim().slice(0, 100) || '카드뉴스') }), '카드뉴스를 만들기 시작했어요.')
    const example = template && (await call('GET', '/v1/catalog')).templates?.find((entry) => matchesTemplate(entry, template))
    if (template && !example?.deck) throw new EngineError('만들기 예시 번호를 확인해 주세요. scenes_list에서 카드 예시를 찾을 수 있어요.')
    if (example && !topic?.trim()) {
      const selected = projectId ?? (await call('POST', '/v1/projects', { kind: 'cardnews', title: example.name.slice(0, 100) })).id
      const deck = { ...example.deck, ...(keyword?.trim() && { keyword: keyword.trim() }) }
      const { id: deckId } = await call('POST', project(selected) + '/decks', deck)
      return answer(`${example.name} 예시를 열었어요. 카드 묶음 번호 ${deckId}로 만들기를 시작할 수 있어요.`,
        { projectId: selected, deckId, templateId: example.id })
    }
    const settings = await call('GET', '/v1/settings')
    ensureConsent(settings, provider)
    if (!projectId) {
      if (!topic?.trim()) throw new EngineError('카드뉴스 주제를 보내 주세요.')
      projectId = (await call('POST', '/v1/projects', { kind: 'cardnews', title: topic.trim().slice(0, 100) })).id
    }
    return started(projectId, await compose(call, projectId, { target: 'cardnews', provider, ...(example && { templateId: example.id }),
      brief: { topic, keyword, look: settings.look, accent: settings.accent ?? undefined } }), '카드뉴스 구성을 시작했어요.')
  })
}
