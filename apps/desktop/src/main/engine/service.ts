import { randomBytes } from 'node:crypto'
import { rm } from 'node:fs/promises'
import { writeJson } from './files.ts'
import { startHttp } from './http.ts'
import { enginePaths } from './paths.ts'
import { createRouter } from './router.ts'
import { Store } from './store.ts'

export async function startEngine({ dataDirectory, engineVersion }: {
  dataDirectory: string
  engineVersion: string
}) {
  const paths = enginePaths(dataDirectory)
  const store = await Store.load(paths)
  const token = randomBytes(32).toString('base64url')
  const apiVersion = 'v1'
  const route = createRouter(store, engineVersion)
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
    stop: () => stopped ??= server.close().finally(() => rm(paths.engineInfo.file, { force: true })),
  }
}
