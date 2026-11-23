import { expect, test, vi } from 'vitest'

import { copy } from '../copy.ts'
import { createApiClient, type ApiClientDeps } from './client.ts'
import { ApiError } from './errors.ts'
import type { TokenPair } from './types.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function pair(accessToken: string, refreshToken = 'refresh-2'): TokenPair {
  return { accessToken, refreshToken, expiresIn: 900 }
}

function clientWith(fetchImpl: ApiClientDeps['fetch'], extras: Partial<ApiClientDeps> = {}) {
  const loseSession = vi.fn()
  const applyTokens = vi.fn()
  const client = createApiClient({
    fetch: fetchImpl,
    getAccessToken: () => 'access-1',
    getRefreshToken: () => 'refresh-1',
    applyTokens,
    loseSession,
    ...extras,
  })
  return { client, loseSession, applyTokens }
}

test('concurrent 401s share one refresh and each request retries once', async () => {
  let refreshCalls = 0
  let protectedCalls = 0
  let markStarted: () => void = () => {}
  const started = new Promise<void>((resolve) => {
    markStarted = resolve
  })
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/api/v1/auth/refresh')) {
      refreshCalls += 1
      const body = JSON.parse(String(init?.body)) as { refreshToken: string }
      expect(body.refreshToken).toBe('refresh-1')
      if (refreshCalls === 1) {
        markStarted()
      }
      await gate
      return json(pair('access-2'))
    }
    protectedCalls += 1
    const authorization = new Headers(init?.headers).get('authorization')
    if (authorization === 'Bearer access-2') {
      return json({ ok: true })
    }
    return json({ error: 'unauthorized', message: 'Sign in again.' }, 401)
  })
  const { client, loseSession, applyTokens } = clientWith(fetchMock)
  const pending = Promise.all([
    client.request<{ ok: boolean }>('/api/v1/notes'),
    client.request<{ ok: boolean }>('/api/v1/notes'),
  ])

  await started
  expect(refreshCalls).toBe(1)
  release()

  await expect(pending).resolves.toEqual([{ ok: true }, { ok: true }])
  expect(protectedCalls).toBe(4)
  expect(applyTokens).toHaveBeenCalledTimes(1)
  expect(loseSession).not.toHaveBeenCalled()
})

test('retries one 401 with the fresh access token', async () => {
  let protectedCalls = 0
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith('/api/v1/auth/refresh')) {
      return json(pair('fresh'))
    }
    protectedCalls += 1
    const authorization = new Headers(init?.headers).get('authorization')
    if (authorization === 'Bearer fresh') {
      return json({ ok: true })
    }
    return json({ message: 'expired' }, 401)
  })
  const { client, loseSession } = clientWith(fetchMock)

  await expect(client.request('/api/v1/notes')).resolves.toEqual({ ok: true })
  expect(protectedCalls).toBe(2)
  expect(loseSession).not.toHaveBeenCalled()
})

test('does not refresh a second time when the retry is still unauthorized', async () => {
  let protectedCalls = 0
  let refreshCalls = 0
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/api/v1/auth/refresh')) {
      refreshCalls += 1
      return json(pair('fresh'))
    }
    protectedCalls += 1
    return json({ message: 'no' }, 401)
  })
  const { client, loseSession } = clientWith(fetchMock)

  await expect(client.request('/api/v1/notes')).rejects.toBeInstanceOf(ApiError)
  expect(protectedCalls).toBe(2)
  expect(refreshCalls).toBe(1)
  expect(loseSession).toHaveBeenCalledTimes(1)
})

test('clears the session once when refresh fails for concurrent requests', async () => {
  let refreshCalls = 0
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/api/v1/auth/refresh')) {
      refreshCalls += 1
      return json({ error: 'invalid_refresh_token', message: 'The refresh token is invalid.' }, 401)
    }
    return json({ message: 'expired' }, 401)
  })
  const { client, loseSession } = clientWith(fetchMock)
  const results = await Promise.allSettled([
    client.request('/api/v1/notes'),
    client.request('/api/v1/notes'),
  ])

  expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected'])
  expect(refreshCalls).toBe(1)
  expect(loseSession).toHaveBeenCalledTimes(1)
  for (const result of results) {
    expect(result.status === 'rejected' && result.reason).toBeInstanceOf(ApiError)
    if (result.status === 'rejected') {
      expect(result.reason).toMatchObject({ message: 'The refresh token is invalid.', status: 401 })
    }
  }
})

test('maps validation, rate limit, and network failures from responses', async () => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/login')) {
      return json(
        {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { password: ['Password must be 8 to 128 characters.'] },
        },
        400,
      )
    }
    if (url.endsWith('/register')) {
      return json({ error: 'rate_limited', message: 'Too many attempts. Try again later.' }, 429)
    }
    throw new TypeError('Failed to fetch')
  })
  const { client, loseSession } = clientWith(fetchMock)

  await expect(client.login('ada@example.com', 'short')).rejects.toMatchObject({
    message: 'Password must be 8 to 128 characters.',
    status: 400,
    code: 'validation',
  })
  await expect(client.register('ada@example.com', 'correct-horse')).rejects.toMatchObject({
    message: 'Too many attempts. Try again later.',
    status: 429,
    code: 'rate_limited',
  })
  await expect(client.forgotPassword('ada@example.com')).rejects.toMatchObject({
    message: copy.errors.offline,
    status: 0,
    code: 'network',
  })
  expect(loseSession).not.toHaveBeenCalled()
})
