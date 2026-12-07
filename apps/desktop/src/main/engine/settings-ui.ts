import { isAbsolute } from 'node:path'
import type { ProviderStatus, Settings } from '../../shared/workflow.ts'
import { loadComposeSettings, makeProviders } from './compose/settings.ts'
import type { composeCredentials } from './compose/credentials.ts'
import { providerIds } from './compose/providers.ts'
import { ApiError, invalidInput, notFound } from './errors.ts'
import { readJson, writeJson } from './files.ts'
import type { enginePaths } from './paths.ts'
import type { Route } from './transport.ts'
import { ajv } from './validation.ts'
import planSchema from '../../../../../packages/schema/plan.schema.json' with { type: 'json' }

const themeSchema = planSchema.properties.theme.properties
const validate = ajv.compile<Partial<Settings>>({
  type: 'object', additionalProperties: false, properties: {
    outputDir: { type: 'string', maxLength: 2000 }, fps: { enum: [30, 60] }, look: { enum: themeSchema.preset.enum },
    accent: { ...themeSchema.overrides.properties.accent, type: ['string', 'null'] },
    sfx: { type: 'boolean' }, model: { enum: ['small', 'medium'] }, consentAt: { enum: [null, 'accepted'] },
    showRelease020: { const: false },
    priority: { type: 'array', uniqueItems: true, minItems: 4, maxItems: 4, items: { enum: providerIds } },
  },
})
const validateKey = ajv.compile<{ key: string | null }>({ type: 'object', required: ['key'], additionalProperties: false,
  properties: { key: { type: ['string', 'null'], minLength: 1, maxLength: 1024 } } })

export async function createDesktopSettings(paths: ReturnType<typeof enginePaths>, outputDir: string,
  credentials: ReturnType<typeof composeCredentials>, cliAllowed: boolean, showRelease020?: boolean) {
  const compose = await loadComposeSettings(paths.composeSettings).catch((): import('./compose/settings.ts').ComposeSettings => ({}))
  const saved = await readJson<Settings>(paths.uiSettings).catch(() => undefined)
  const current = { outputDir, fps: 30, look: 'clean', sfx: true, model: 'medium', consentAt: null,
    priority: makeProviders(compose, credentials, cliAllowed).priority,
    ...saved } as Settings
  if (showRelease020 !== undefined && saved?.showRelease020 === undefined) {
    current.showRelease020 = Boolean(saved || showRelease020)
    await writeJson(paths.uiSettings, current).catch(() => undefined)
  }
  const providerSettings = { providers: { ...compose.providers, priority: makeProviders(compose, credentials, cliAllowed).priority } }
  function updatePriority() {
    providerSettings.providers.priority = current.priority.filter((id): id is typeof providerIds[number] =>
      providerIds.some((allowed) => allowed === id))
  }
  updatePriority()
  const config = makeProviders(providerSettings, credentials, cliAllowed)
  const composition = { ...config, get priority() { return makeProviders(providerSettings, credentials, cliAllowed).priority } }
  let pending = Promise.resolve()
  let checked = 0
  let detecting: Promise<void> | undefined
  let providers: ProviderStatus[] = providerIds.map((id) => ({ id, status: 'checking' }))
  const refresh = () => {
    if (!detecting && Date.now() - checked > 10_000) {
      detecting = Promise.all(config.providers.map(async (provider): Promise<ProviderStatus> => {
        const id = provider.id
        if (id === 'anthropic-api' || id === 'openai-api') {
          const masked = await credentials.masked(id)
          return { id, status: masked ? 'ready' : 'key', masked }
        }
        if (!cliAllowed) return { id, status: 'disabled' }
        const status = await provider.detect().catch(() => ({ available: false, version: undefined }))
        return { id, status: status.available ? 'ready' : status.version ? 'login' : 'missing' }
      })).then((items) => { providers = items; checked = Date.now() }).finally(() => { detecting = undefined })
    }
  }
  const route: Route = async ({ method, url, body }) => {
    if (url.pathname === '/v1/settings') {
      if (method === 'GET') return { status: 200, body: { ...current } }
      if (method === 'PUT') {
        if (!validate(body) || (body.outputDir !== undefined && !isAbsolute(body.outputDir))) throw invalidInput()
        const input = body
        const write = pending.then(async () => {
          const consentAt = input.consentAt === undefined ? current.consentAt : input.consentAt === null ? null : new Date().toISOString()
          const next = { ...current, ...input, consentAt }
          await writeJson(paths.uiSettings, next)
          Object.assign(current, next)
          updatePriority()
        })
        pending = write.catch(() => undefined)
        await write
        return { status: 200, body: { ...current } }
      }
    }
    if (method === 'GET' && url.pathname === '/v1/providers') {
      refresh()
      return { status: 200, body: providers }
    }
    const id = url.pathname.split('/').at(-1)
    if (method === 'PUT' && (id === 'anthropic-api' || id === 'openai-api')) {
      if (!validateKey(body)) throw invalidInput()
      try { await credentials.set(id, body.key?.trim() || undefined) } catch {
        throw new ApiError(503, 'storage_unavailable', '키를 저장할 수 없습니다.')
      }
      checked = 0
      const masked = await credentials.masked(id)
      providers = providers.map((item) => item.id === id ? { id, status: masked ? 'ready' : 'key', masked } : item)
      if (detecting) void detecting.finally(() => { checked = 0; refresh() })
      else refresh()
      return { status: 200, body: { saved: Boolean(body.key?.trim()) } }
    }
    throw notFound()
  }
  return { current, composition, route }
}
