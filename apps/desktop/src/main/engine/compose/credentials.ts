import { readJson, writeJson } from '../files.ts'
import type { JsonFile } from '../files.ts'
import type { ApiProviderId } from './providers.ts'

export type KeyCipher = { usable(): boolean; encrypt(text: string): Buffer; decrypt(bytes: Buffer): string }

export function composeCredentials(location: JsonFile, cipher: KeyCipher) {
  let pending = Promise.resolve()
  type Keys = Partial<Record<ApiProviderId, string>>
  return {
    async get(id: ApiProviderId) {
      if (!cipher.usable()) return undefined
      try {
        const encrypted = (await readJson<Keys>(location))?.[id]
        return encrypted ? cipher.decrypt(Buffer.from(encrypted, 'base64')) : undefined
      } catch { return undefined }
    },
    set(id: ApiProviderId, key?: string) {
      const operation = pending.then(async () => {
        try {
          if (!cipher.usable()) throw new Error()
          const keys = await readJson<Keys>(location) ?? {}
          if (key) keys[id] = cipher.encrypt(key).toString('base64')
          else delete keys[id]
          await writeJson(location, keys)
        } catch {
          throw new Error('운영체제의 암호화 저장소에 API 키를 보관하지 못했어요.')
        }
      })
      pending = operation.catch(() => undefined)
      return operation
    },
    async masked(id: ApiProviderId) {
      const key = await this.get(id)
      return key && (key.length > 8 ? key.slice(0, 4) + '…' + key.slice(-4) : '…')
    },
  }
}
