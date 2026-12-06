import { randomBytes } from 'node:crypto'
import { mkdir, rm } from 'node:fs/promises'
import { writeJson } from './files.ts'
import { startHttp } from './http.ts'
import { enginePaths } from './paths.ts'
import { JobQueue } from './queue.ts'
import type { QueueOptions } from './queue.ts'
import { createRouter } from './router.ts'
import { selftestHandler } from './selftest.ts'
import { Store } from './store.ts'

export async function startEngine({ dataDirectory, engineVersion, handlers = [], timing, python }: {
  dataDirectory: string
  engineVersion: string
} & Partial<QueueOptions>) {
  const paths = enginePaths(dataDirectory)
  const store = await Store.load(paths)
  await mkdir(paths.logs, { recursive: true })
  const queue = new JobQueue(store, { handlers: [selftestHandler(paths), ...handlers], timing, python })
  const token = randomBytes(32).toString('base64url')
  const apiVersion = 'v1'
  const route = createRouter(store, queue, engineVersion)
  const server = await startHttp(token, route)

  try {
    const info = {
      schemaVersion: 1, apiVersion, pid: process.pid, port: server.port, token,
      startedAt: new Date().toISOString(), engineVersion,
    }
    await writeJson(paths.engineInfo, info)
  } catch (error) {
    await server.close()
    throw error
  }

  let stopped: Promise<void> | undefined
  return {
    route,
    registerHandler: queue.register.bind(queue),
    stop: () => stopped ??= server.close()
      .finally(async () => {
        await Promise.all([rm(paths.engineInfo.file, { force: true }), queue.stop()])
      }),
  }
}
