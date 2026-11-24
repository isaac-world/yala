import { copy } from '../copy.ts'

export class ApiError extends Error {
  readonly status: number
  readonly code: string | null
  readonly details: readonly string[]

  constructor(
    message: string,
    status: number,
    code: string | null = null,
    details: readonly string[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

const genericTitles = new Set([
  'One or more validation errors occurred.',
  'Bad Request',
  'Unauthorized',
  'Forbidden',
  'Not Found',
  'Conflict',
  'Unprocessable Entity',
  'Too Many Requests',
  'Internal Server Error',
  'Service Unavailable',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function validationMessages(errors: unknown): string[] {
  if (!isRecord(errors)) {
    return []
  }
  const messages: string[] = []
  for (const value of Object.values(errors)) {
    if (typeof value === 'string' && value.trim()) {
      messages.push(value.trim())
      continue
    }
    if (!Array.isArray(value)) {
      continue
    }
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) {
        messages.push(item.trim())
      }
    }
  }
  return messages
}

export function fallbackMessage(status: number): string {
  if (status === 0) {
    return copy.errors.offline
  }
  if (status === 400 || status === 422) {
    return copy.errors.checkForm
  }
  if (status === 401) {
    return copy.errors.signInAgain
  }
  if (status === 403) {
    return copy.errors.notAllowed
  }
  if (status === 409) {
    return copy.errors.conflict
  }
  if (status === 429) {
    return copy.errors.rateLimited
  }
  if (status === 503) {
    return copy.errors.unavailable
  }
  return copy.errors.generic
}

export function messageFromErrorBody(status: number, body: unknown): { message: string; code: string | null } {
  if (isRecord(body)) {
    const validation = validationMessages(body.errors)
    if (validation.length > 0) {
      return { message: validation.join(' '), code: 'validation' }
    }
    if (typeof body.message === 'string' && body.message.trim()) {
      const code = typeof body.error === 'string' ? body.error : null
      return { message: body.message.trim(), code }
    }
    if (typeof body.detail === 'string' && body.detail.trim() && !genericTitles.has(body.detail.trim())) {
      return { message: body.detail.trim(), code: null }
    }
    if (typeof body.title === 'string' && body.title.trim() && !genericTitles.has(body.title.trim())) {
      return { message: body.title.trim(), code: null }
    }
  }
  return { message: fallbackMessage(status), code: status === 429 ? 'rate_limited' : null }
}

export function toApiError(status: number, body: unknown): ApiError {
  const mapped = messageFromErrorBody(status, body)
  const details = isRecord(body) ? validationMessages(body.errors) : []
  return new ApiError(mapped.message, status, mapped.code, details)
}

export function networkError(): ApiError {
  return new ApiError(fallbackMessage(0), 0, 'network')
}
