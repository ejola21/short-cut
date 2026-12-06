import type { ErrorBody } from '@short-cut/schema'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryable: boolean

  constructor(status: number, code: string, message: string, retryable = false) {
    super(message)
    this.status = status
    this.code = code
    this.retryable = retryable
  }

  get body(): ErrorBody {
    return { error: { code: this.code, message: this.message, retryable: this.retryable } }
  }
}

export function invalidInput(message = '입력값을 확인해 주세요.') {
  return new ApiError(400, 'invalid_input', message)
}

export function notFound(message = '요청한 항목을 찾을 수 없습니다.') {
  return new ApiError(404, 'not_found', message)
}
