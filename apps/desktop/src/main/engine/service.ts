import { randomBytes } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { notFound } from './errors.ts'
import { startHttp } from './http.ts'
import { enginePaths } from './paths.ts'

export async function startEngine({ dataDirectory, engineVersion }: {
  dataDirectory: string
  engineVersion: string
}) {
  const paths = enginePaths(dataDirectory)
  await mkdir(paths.dataDirectory, { recursive: true })
  const token = randomBytes(32).toString('base64url')
  const apiVersion = 'v1'
  const server = await startHttp(token, ({ method, url }) => {
    if (method === 'GET' && url.pathname === '/v1/health') {
      return {
        status: 200,
        body: { apiVersion, engineVersion, runtime: { python: 'missing', models: 'missing' } },
      }
    }
    throw notFound()
  })

  try {
    const info = {
      schemaVersion: 1, apiVersion, pid: process.pid, port: server.port, token,
      startedAt: new Date().toISOString(), engineVersion,
    }
    await rm(paths.engineInfoTemp, { force: true })
    await writeFile(paths.engineInfoTemp, JSON.stringify(info), { mode: 0o600, flag: 'wx' })
    await rename(paths.engineInfoTemp, paths.engineInfo)
  } catch (error) {
    await Promise.allSettled([server.close(), rm(paths.engineInfoTemp, { force: true })])
    throw error
  }

  let stopped: Promise<void> | undefined
  return {
    stop: () => stopped ??= server.close().finally(() => rm(paths.engineInfo, { force: true })),
  }
}
