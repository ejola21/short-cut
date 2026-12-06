import defaults from './default-settings.json' with { type: 'json' }
import { readJson } from '../files.ts'
import type { JsonFile } from '../files.ts'
import { apiProvider, cliProvider, providerIds } from './providers.ts'
import type { Credentials, ProviderId, Tier } from './providers.ts'

export type ComposeSettings = {
  providers?: { priority?: ProviderId[]; models?: Partial<Record<ProviderId, Partial<Record<Tier, string>>>> }
}

export async function loadComposeSettings(location: JsonFile) {
  return await readJson<ComposeSettings>(location) ?? {}
}

export function makeProviders(settings: ComposeSettings, credentials: Credentials, cliAllowed: boolean) {
  const model = (id: ProviderId, tier: Tier) => settings.providers?.models?.[id]?.[tier] ?? defaults.providers.models[id][tier]
  const configured = settings.providers?.priority?.filter((id) => providerIds.includes(id)) ?? []
  const priority = [...new Set([...configured, ...defaults.providers.priority as ProviderId[]])]
  return {
    priority,
    model,
    providers: [
      cliProvider('claude-cli', model, cliAllowed), cliProvider('codex-cli', model, cliAllowed),
      apiProvider('anthropic-api', model, credentials), apiProvider('openai-api', model, credentials),
    ],
  }
}
