import { ApiError, invalidInput } from './errors.ts'

export const bodyLimit = 1024 * 1024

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

export function bodyTooLarge() {
  return new ApiError(413, 'body_too_large', '요청 본문은 최대 1 MiB까지 받을 수 있습니다.')
}

export function routeUrl(path: unknown) {
  if (typeof path !== 'string' || !path.startsWith('/')) throw invalidInput()
  return new URL(`http://127.0.0.1${path}`)
}

export function errorResponse(cause: unknown): RouteResponse {
  const error = cause instanceof ApiError
    ? cause
    : new ApiError(500, 'internal', '엔진에서 요청을 처리하지 못했습니다.')
  return { status: error.status, body: error.body }
}

export async function invokeEngineRoute(route: Route, method: unknown, path: unknown, body: unknown) {
  try {
    if (typeof method !== 'string') throw invalidInput()
    const url = routeUrl(path)
    let json: string | undefined
    try {
      json = JSON.stringify(body)
    } catch {
      throw invalidInput('올바른 JSON 본문을 보내 주세요.')
    }
    if (json !== undefined && Buffer.byteLength(json) > bodyLimit) throw bodyTooLarge()
    return await route({ method: method.toUpperCase(), url, body: json === undefined ? undefined : JSON.parse(json) })
  } catch (cause) {
    return errorResponse(cause)
  }
}
