import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { lstat, mkdir, open, rename, rm, statfs } from 'node:fs/promises'
import { dirname } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export type DownloadItem = { url: string; bytes: number; sha256: string }
export type DownloadFailure = 'space' | 'hash' | 'network' | 'tools' | 'path'
export class SetupError extends Error {
  readonly code: DownloadFailure
  constructor(code: DownloadFailure) {
    super(code)
    this.code = code
  }
}
export async function fileHash(file: string, signal: AbortSignal) {
  const hash = createHash('sha256')
  for await (const block of createReadStream(file, { signal })) hash.update(block)
  return hash.digest('hex')
}
export async function fileSize(file: string) {
  try {
    const stat = await lstat(file)
    return stat.isFile() ? stat.size : -1
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return -1
    throw error
  }
}
export async function downloadModel(item: DownloadItem, destination: string, signal: AbortSignal,
  progress: (bytes: number) => void, free = async (folder: string) => {
    const filesystem = await statfs(folder)
    return filesystem.bavail * filesystem.bsize
  }) {
  const folder = dirname(destination), partial = destination + '.part'
  await mkdir(folder, { recursive: true, mode: 0o700 })
  if (await fileSize(destination) === item.bytes && await fileHash(destination, signal) === item.sha256) {
    progress(item.bytes)
    return
  }
  let offset = Math.max(0, await fileSize(partial))
  if (offset > item.bytes) { await rm(partial, { force: true }); offset = 0 }
  const available = await free(folder)
  if (available < item.bytes - offset + 2_000_000_000) throw new SetupError('space')
  signal.throwIfAborted()
  progress(offset)
  if (offset < item.bytes) {
    const request = (start: number) => fetch(item.url, { signal, headers: {
      'accept-encoding': 'identity', ...(start > 0 && { range: `bytes=${start}-` }),
    } })
    let response = await request(offset)
    if (offset > 0 && response.status === 416) {
      await response.body?.cancel()
      offset = 0
      response = await request(0)
    }
    if (response.status === 200) {
      offset = 0
    } else {
      const range = /^bytes (\d+)-(\d+)\/(\d+)$/u.exec(response.headers.get('content-range') ?? '')
      if (response.status !== 206 || !range || Number(range[1]) !== offset ||
          Number(range[2]) !== item.bytes - 1 || Number(range[3]) !== item.bytes) {
        await response.body?.cancel()
        throw new SetupError('network')
      }
    }
    if (available < item.bytes - offset + 2_000_000_000) {
      await response.body?.cancel()
      throw new SetupError('space')
    }
    if (!response.body) throw new SetupError('network')
    let size = offset
    const counter = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        size += chunk.length
        if (size > item.bytes) { done(new SetupError('network')); return }
        progress(size)
        done(null, chunk)
      },
    })
    const flags = constants.O_WRONLY | constants.O_CREAT | (offset ? constants.O_APPEND : constants.O_TRUNC) |
      (constants.O_NOFOLLOW ?? 0)
    const file = await open(partial, flags, 0o600)
    const reader = response.body.getReader()
    async function* chunks() {
      try {
        for (;;) {
          const result = await reader.read()
          if (result.done) return
          yield result.value
        }
      } finally { await reader.cancel().catch(() => undefined) }
    }
    await pipeline(chunks(), counter, file.createWriteStream(), { signal })
    if (size !== item.bytes) throw new SetupError('network')
  }
  if (await fileHash(partial, signal) !== item.sha256) {
    await rm(partial, { force: true })
    throw new SetupError('hash')
  }
  signal.throwIfAborted()
  await rename(partial, destination)
}
