import { readJson, writeJson } from '../files.ts'
import type { JsonFile } from '../files.ts'
import type { ApiProviderId } from './providers.ts'
export type KeySlot = ApiProviderId | 'youtube-data-api' | 'alibaba-tts'

export type KeyCipher = {
  usable(): boolean | Promise<boolean>
  encrypt(text: string): Buffer | Promise<Buffer>
  decrypt(bytes: Buffer): string | Promise<string>
}
const keychainWaitMs = 1_400
type StoredKey = string | { encrypted: string; masked: string }
const cipherText = (entry: StoredKey) => typeof entry === 'string' ? entry : entry.encrypted
const mask = (key: string) => key.length > 8 ? key.slice(0, 4) + '…' + key.slice(-4) : '…'

async function beforeDeadline<T>(work: Promise<T>, signal: AbortSignal) {
  let abort!: () => void
  const deadline = new Promise<never>((_resolve, reject) => {
    abort = () => reject(signal.reason)
    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })
  })
  try { return await Promise.race([work, deadline]) }
  finally { signal.removeEventListener('abort', abort) }
}

export function composeCredentials(location: JsonFile, cipher: KeyCipher) {
  let pending = Promise.resolve()
  type Keys = Partial<Record<KeySlot, StoredKey>>
  const unreadable = new Set<KeySlot>()
  function update(change: () => Promise<void>) {
    const operation = pending.then(change)
    pending = operation.catch(() => undefined)
    return operation
  }
  async function useCipher<T>(run: () => T | Promise<T>) {
    if (!await cipher.usable()) throw new Error('키 보관함을 사용할 수 없습니다.')
    return run()
  }
  async function keyStatus(id: KeySlot) {
    const entry = (await readJson<Keys>(location).catch(() => undefined))?.[id]
    return { masked: typeof entry === 'string' ? '…' : entry?.masked, unreadable: unreadable.has(id) }
  }
  return {
    async get(id: KeySlot) {
      const entry = (await readJson<Keys>(location).catch(() => undefined))?.[id]
      if (!entry) return undefined
      try {
        const encrypted = cipherText(entry)
        const read = useCipher(async () => {
          const key = await cipher.decrypt(Buffer.from(encrypted, 'base64'))
          if (!key) throw new Error('저장된 키를 읽을 수 없습니다.')
          return key
        }).catch(async () => {
          // A replaced key may already have been written while the system prompt was open.
          await update(async () => {
            const keys = await readJson<Keys>(location) ?? {}
            if (!keys[id] || cipherText(keys[id]) !== encrypted) return
            delete keys[id]
            await writeJson(location, keys)
            unreadable.add(id)
          }).catch(() => undefined)
          return undefined
        })
        return await beforeDeadline(read, AbortSignal.timeout(keychainWaitMs))
      } catch { return undefined }
    },
    async set(id: KeySlot, key?: string) {
      const signal = AbortSignal.timeout(keychainWaitMs)
      try {
        await beforeDeadline(update(async () => {
          signal.throwIfAborted()
          const keys = await readJson<Keys>(location) ?? {}
          if (key) {
            const encrypted = await beforeDeadline(useCipher(() => cipher.encrypt(key)), signal)
            keys[id] = { encrypted: encrypted.toString('base64'), masked: mask(key) }
          } else delete keys[id]
          signal.throwIfAborted()
          await writeJson(location, keys, signal)
          unreadable.delete(id)
        }), signal)
      } catch { throw new Error('운영체제의 암호화 저장소에 API 키를 보관하지 못했어요.') }
    },
    async has(id: KeySlot) {
      return Boolean((await keyStatus(id)).masked)
    },
    async masked(id: KeySlot) {
      return (await keyStatus(id)).masked
    },
    keyStatus,
  }
}
