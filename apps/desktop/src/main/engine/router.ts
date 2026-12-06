import Ajv from 'ajv'
import { isAbsolute } from 'node:path'
import { invalidInput, notFound } from './errors.ts'
import type { Route } from './http.ts'
import type { Store } from './store.ts'
import type { Project } from './types.ts'
import { isId } from './types.ts'

export const ajv = new Ajv({ strict: true, ownProperties: true })

const validateProject = ajv.compile<Pick<Project, 'kind' | 'sourcePath'> & { title?: string }>({
  type: 'object', required: ['kind'], additionalProperties: false,
  properties: {
    kind: { enum: ['reel', 'cardnews'] },
    title: { type: 'string', maxLength: 100 },
    sourcePath: { type: 'string' },
  },
})

export function requireId(id: string) {
  if (!isId(id)) throw invalidInput('식별자 형식을 확인해 주세요.')
  return id
}

export function createRouter(store: Store, engineVersion: string): Route {
  return async ({ method, url, body }) => {
    const path = url.pathname
    if (method === 'GET' && path === '/v1/health') {
      return { status: 200, body: { apiVersion: 'v1', engineVersion, runtime: { python: 'missing', models: 'missing' } } }
    }
    if (path === '/v1/projects') {
      if (method === 'GET') return { status: 200, body: store.listProjects() }
      if (method === 'POST') {
        if (!validateProject(body)) throw invalidInput()
        if (body.sourcePath !== undefined && !isAbsolute(body.sourcePath)) {
          throw invalidInput('원본 영상의 절대 경로를 보내 주세요.')
        }
        return { status: 201, body: await store.createProject(body) }
      }
    }
    const project = /^\/v1\/projects\/([^/]+)$/.exec(path)
    if (method === 'GET' && project) return { status: 200, body: store.getProject(requireId(project[1])) }
    throw notFound()
  }
}
