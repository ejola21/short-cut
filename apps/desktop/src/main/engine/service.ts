import { randomBytes } from 'node:crypto'
import { mkdir, rm } from 'node:fs/promises'
import { writeJson } from './files.ts'
import { startHttp } from './http.ts'
import { JobUpdates } from './job-updates.ts'
import { enginePaths } from './paths.ts'
import type { PythonCommand } from './paths.ts'
import { engineLogger } from './logger.ts'
import { PythonSupervisor } from './python-worker.ts'
import { JobQueue } from './queue.ts'
import type { QueueOptions } from './queue.ts'
import { createRouter } from './router.ts'
import { selftestHandler } from './selftest.ts'
import { Store } from './store.ts'

export async function startEngine({ dataDirectory, engineVersion, handlers = [], timing, python, pythonCommand }: {
  dataDirectory: string
  engineVersion: string
  pythonCommand?: PythonCommand
} & Partial<QueueOptions>) {
  const paths = enginePaths(dataDirectory)
  const updates = new JobUpdates()
  const store = await Store.load(paths, (job) => updates.publish(job))
  await mkdir(paths.logs, { recursive: true })
  const supervisor = new PythonSupervisor(pythonCommand, { log: engineLogger(paths) })
  const queue = new JobQueue(store, { handlers: [selftestHandler(paths), ...handlers], timing, python: python ?? supervisor })
  const token = randomBytes(32).toString('base64url')
  const apiVersion = 'v1'
  const route = createRouter(store, queue, engineVersion, supervisor.ready)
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
    onJobUpdate: updates.subscribe.bind(updates),
    registerHandler: queue.register.bind(queue),
    stop: () => stopped ??= server.close()
      .finally(async () => {
        try {
          await Promise.all([rm(paths.engineInfo.file, { force: true }), queue.stop()])
        } finally {
          updates.close()
          await supervisor.stop()
        }
      }),
  }
}
