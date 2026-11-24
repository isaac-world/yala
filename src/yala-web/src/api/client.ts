import { copy } from '../copy.ts'
import { ApiError, networkError, toApiError } from './errors.ts'
import type { AuthStatus, TokenPair } from './types.ts'

const paths = {
  status: '/api/v1/auth/status',
  register: '/api/v1/auth/register',
  login: '/api/v1/auth/login',
  refresh: '/api/v1/auth/refresh',
  logout: '/api/v1/auth/logout',
  password: '/api/v1/auth/password',
  forgot: '/api/v1/auth/password/forgot',
  reset: '/api/v1/auth/password/reset',
} as const

type RequestOptions = {
  method?: string
  body?: unknown
  auth?: boolean
}

export type ApiClientDeps = {
  fetch?: typeof fetch
  getAccessToken: () => string | null
  getRefreshToken: () => string | null
  applyTokens: (tokens: TokenPair) => void
  loseSession: () => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readTokenPair(body: unknown): TokenPair {
  if (
    !isRecord(body) ||
    typeof body.accessToken !== 'string' ||
    typeof body.refreshToken !== 'string' ||
    typeof body.expiresIn !== 'number'
  ) {
    throw new ApiError(copy.errors.generic, 200, 'invalid_response')
  }
  return {
    accessToken: body.accessToken,
    refreshToken: body.refreshToken,
    expiresIn: body.expiresIn,
  }
}

export function readAuthStatus(body: unknown): AuthStatus {
  if (!isRecord(body) || typeof body.authenticated !== 'boolean' || typeof body.registrationOpen !== 'boolean') {
    throw new ApiError(copy.errors.generic, 200, 'invalid_response')
  }
  return {
    authenticated: body.authenticated,
    email: typeof body.email === 'string' ? body.email : null,
    registrationOpen: body.registrationOpen,
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) {
    return null
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

export function createApiClient(deps: ApiClientDeps) {
  const fetchImpl = deps.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init))
  let refreshInFlight: Promise<TokenPair> | null = null

  async function send(path: string, options: RequestOptions, accessToken: string | null): Promise<Response> {
    const headers = new Headers()
    if (options.body !== undefined) {
      headers.set('content-type', 'application/json')
    }
    if (accessToken) {
      headers.set('authorization', `Bearer ${accessToken}`)
    }
    try {
      return await fetchImpl(path, {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      })
    } catch {
      throw networkError()
    }
  }

  async function exchangeRefreshToken(): Promise<TokenPair> {
    const refreshToken = deps.getRefreshToken()
    if (!refreshToken) {
      throw new ApiError(copy.errors.signInAgain, 401, 'invalid_refresh_token')
    }
    const response = await send(paths.refresh, { method: 'POST', body: { refreshToken } }, null)
    const body = await readBody(response)
    if (!response.ok) {
      throw toApiError(response.status, body)
    }
    return readTokenPair(body)
  }

  function singleFlightRefresh(): Promise<TokenPair> {
    if (!refreshInFlight) {
      refreshInFlight = exchangeRefreshToken()
        .then((tokens) => {
          deps.applyTokens(tokens)
          return tokens
        })
        .catch((error: unknown) => {
          deps.loseSession()
          throw error
        })
        .finally(() => {
          refreshInFlight = null
        })
    }
    return refreshInFlight
  }

  async function finish(response: Response): Promise<unknown> {
    if (response.status === 204) {
      return undefined
    }
    const body = await readBody(response)
    if (!response.ok) {
      throw toApiError(response.status, body)
    }
    return body
  }

  async function sendAuthorized(path: string, options: RequestOptions): Promise<Response> {
    const auth = options.auth ?? true
    const accessToken = auth ? deps.getAccessToken() : null
    const response = await send(path, options, accessToken)
    if (response.status !== 401 || !auth) {
      return response
    }

    if (!deps.getRefreshToken()) {
      if (accessToken) {
        deps.loseSession()
      }
      return response
    }

    const tokens = await singleFlightRefresh()
    const retried = await send(path, options, tokens.accessToken)
    if (retried.status === 401) {
      deps.loseSession()
    }
    return retried
  }

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return (await finish(await sendAuthorized(path, options))) as T
  }

  async function requestResponse(path: string, options: RequestOptions = {}): Promise<Response> {
    const response = await sendAuthorized(path, options)
    if (!response.ok) {
      throw toApiError(response.status, await readBody(response))
    }
    return response
  }

  return {
    request,
    requestResponse,
    exchangeRefreshToken,
    resetForTests() {
      refreshInFlight = null
    },
    getStatus() {
      return request<unknown>(paths.status).then(readAuthStatus)
    },
    register(email: string, password: string) {
      return request<unknown>(paths.register, {
        method: 'POST',
        auth: false,
        body: { email, password },
      }).then(readTokenPair)
    },
    login(email: string, password: string) {
      return request<unknown>(paths.login, {
        method: 'POST',
        auth: false,
        body: { email, password },
      }).then(readTokenPair)
    },
    logout(refreshToken: string) {
      return request<void>(paths.logout, {
        method: 'POST',
        auth: false,
        body: { refreshToken },
      })
    },
    forgotPassword(email: string) {
      return request<void>(paths.forgot, {
        method: 'POST',
        auth: false,
        body: { email },
      })
    },
    resetPassword(token: string, newPassword: string) {
      return request<void>(paths.reset, {
        method: 'POST',
        auth: false,
        body: { token, newPassword },
      })
    },
    changePassword(currentPassword: string, newPassword: string) {
      return request<unknown>(paths.password, {
        method: 'POST',
        body: { currentPassword, newPassword },
      }).then(readTokenPair)
    },
  }
}

export type ApiClient = ReturnType<typeof createApiClient>
