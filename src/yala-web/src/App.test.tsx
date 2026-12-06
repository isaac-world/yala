import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { refreshTokenStorageKey } from './api/storage.ts'
import { App } from './App.tsx'
import { copy } from './copy.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function stubSignedInApi(health: () => Response | Promise<Response>) {
  const payload = btoa(JSON.stringify({ email: 'ada@example.com' })).replaceAll('=', '')
  localStorage.setItem(refreshTokenStorageKey, 'stored-refresh')
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname
      const method = init?.method ?? 'GET'
      if (method === 'POST' && path === '/api/v1/auth/refresh') {
        return json({ accessToken: `header.${payload}.sig`, refreshToken: 'fresh-refresh', expiresIn: 900 })
      }
      if (path === '/api/v1/auth/status') {
        return json({ authenticated: true, email: 'ada@example.com', registrationOpen: true })
      }
      if (path === '/health') {
        return health()
      }
      if (path === '/api/v1/tracks') {
        return json([
          {
            id: '11111111-1111-7111-8111-111111111111',
            name: 'My Track',
            position: 0,
            isDefault: true,
            logTypeCount: 1,
            entryCount: 0,
          },
        ])
      }
      if (path === '/api/v1/tracks/11111111-1111-7111-8111-111111111111/log-types') {
        return json([
          {
            id: '33333333-3333-7333-8333-333333333333',
            trackId: '11111111-1111-7111-8111-111111111111',
            name: 'Run',
            color: 'sage',
            iconKind: 'none',
            iconValue: null,
            position: 0,
            trackStreaks: true,
            entryCount: 0,
          },
        ])
      }
      if (path === '/api/v1/entries') {
        return json([])
      }
      throw new Error(`Unhandled ${method} ${path}`)
    }),
  )
}

test('renders the calendar shell without an online label', async () => {
  stubSignedInApi(() => json({ status: 'ok' }))

  render(<App />)

  expect((await screen.findAllByText('YALA')).length).toBeGreaterThan(0)
  expect(await screen.findByRole('button', { name: 'Log today' })).toBeInTheDocument()
  expect(screen.queryByText('Online')).not.toBeInTheDocument()
  expect(screen.queryByText(copy.status.offline)).not.toBeInTheDocument()
})

test('warns when the server cannot be reached', async () => {
  stubSignedInApi(() => {
    throw new TypeError('offline')
  })

  render(<App />)

  expect(await screen.findAllByText(copy.status.offline)).toHaveLength(2)
  expect(screen.queryByText('Online')).not.toBeInTheDocument()
})

test('warns when the health check is not ok', async () => {
  stubSignedInApi(() => json({ status: 'down' }))

  render(<App />)

  expect(await screen.findAllByText(copy.status.offline)).toHaveLength(2)
  expect(screen.queryByText('Online')).not.toBeInTheDocument()
})
