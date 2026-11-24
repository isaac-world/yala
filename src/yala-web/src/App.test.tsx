import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { refreshTokenStorageKey } from './api/storage.ts'
import { App } from './App.tsx'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

test('renders the calendar shell and the server status', async () => {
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
        return json({ status: 'ok' })
      }
      throw new Error(`Unhandled ${method} ${path}`)
    }),
  )

  render(<App />)

  expect((await screen.findAllByText('YALA')).length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: 'Log today' })).toBeInTheDocument()
  expect((await screen.findAllByText('Online')).length).toBeGreaterThan(0)
})
