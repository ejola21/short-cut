import { timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { ApiError, invalidInput } from './errors.ts'

const bodyLimit = 1024 * 1024
const loopback = '127.0.0.1'

export interface RouteRequest {
  method: string
  url: URL
  body: unknown
}

export interface RouteResponse {
  status: number
  body: unknown
}

export type Route = (request: RouteRequest) => RouteResponse | Promise<RouteResponse>

function authenticate(request: IncomingMessage, token: Buffer, port: number) {
  const candidate = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(request.headers.authorization ?? '')?.[1] ?? ''
  const supplied = Buffer.from(candidate)
  if (supplied.length !== token.length || !timingSafeEqual(token, supplied)) {
    throw new ApiError(401, 'unauthorized', '유효한 엔진 접근 토큰이 필요합니다.')
  }
  if (request.headers.host !== `${loopback}:${port}`) {
    throw new ApiError(403, 'forbidden_host', '로컬 엔진 주소로 요청해 주세요.')
  }
  if (Object.hasOwn(request.headers, 'origin')) {
    throw new ApiError(403, 'forbidden_origin', '출처 헤더가 있는 요청은 허용하지 않습니다.')
  }
}

function bodyTooLarge() {
  return new ApiError(413, 'body_too_large', '요청 본문은 최대 1 MiB까지 받을 수 있습니다.')
}

function readBody(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const deadline = setTimeout(() => fail(invalidInput('요청 본문을 제시간에 받지 못했습니다.')), 1500)

    function cleanup() {
      clearTimeout(deadline)
      request.off('data', onData)
      request.off('end', onEnd)
    }

    function fail(error: Error) {
      cleanup()
      reject(error)
    }

    function onData(chunk: Buffer) {
      size += chunk.length
      if (size > bodyLimit) {
        fail(bodyTooLarge())
      } else {
        chunks.push(chunk)
      }
    }

    function onEnd() {
      cleanup()
      if (size === 0) {
        resolve(undefined)
        return
      }
      try {
        resolve(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))))
      } catch {
        reject(invalidInput('올바른 UTF-8 JSON 본문을 보내 주세요.'))
      }
    }

    request.once('error', fail)
    request.on('data', onData)
    request.once('end', onEnd)
  })
}

function send(response: ServerResponse, { status, body }: RouteResponse) {
  const payload = JSON.stringify(body)
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(payload)
}

export async function startHttp(token: string, route: Route) {
  const expected = Buffer.from(token)
  let port = 0

  async function respond(request: IncomingMessage, response: ServerResponse) {
    try {
      authenticate(request, expected, port)
      if (Number(request.headers['content-length']) > bodyLimit) throw bodyTooLarge()
      if (!request.url?.startsWith('/')) throw invalidInput()
      const url = new URL(`http://${loopback}:${port}${request.url}`)
      const body = await readBody(request)
      send(response, await route({ method: request.method ?? '', url, body }))
    } catch (cause) {
      if (response.destroyed) return
      if (!request.complete) {
        response.setHeader('Connection', 'close')
        request.resume()
      }
      const error = cause instanceof ApiError
        ? cause
        : new ApiError(500, 'internal', '엔진에서 요청을 처리하지 못했습니다.')
      send(response, { status: error.status, body: error.body })
    }
  }

  const server = createServer({ requireHostHeader: false }, (request, response) => {
    void respond(request, response)
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, loopback, () => {
      server.off('error', reject)
      resolve()
    })
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('엔진 포트를 확인할 수 없습니다.')
  port = address.port
  return {
    port,
    close: () => new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
      server.closeAllConnections()
    }),
  }
}
