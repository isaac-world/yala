import { render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { copy } from '../copy.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function stubSettings() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname
      const method = init?.method ?? 'GET'
      if (path === '/api/v1/auth/status') {
        return json({ authenticated: true, email: 'ada@example.com', registrationOpen: true })
      }
      if (path === '/health') {
        return json({ status: 'ok' })
      }
      if (path === '/api/v1/tracks' && method === 'GET') {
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
      throw new Error(`Unhandled ${method} ${path}`)
    }),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

test('settings shows account and data only, without theme or mode controls', async () => {
  stubSettings()
  window.history.pushState({}, '', '/settings')
  render(<App />)

  expect(await screen.findByRole('heading', { name: copy.settings.title })).toBeInTheDocument()
  const account = screen.getByRole('region', { name: copy.auth.account })
  const data = screen.getByRole('region', { name: copy.data.title })
  expect(within(account).getByText('ada@example.com')).toBeInTheDocument()
  expect(within(account).getByRole('button', { name: copy.auth.changePassword })).toBeInTheDocument()
  expect(within(data).getByRole('button', { name: copy.data.export }).className).toContain('border-line')
  expect(within(data).getByRole('button', { name: copy.data.import }).className).toContain('border-line')

  expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  expect(screen.queryByRole('group', { name: copy.settings.theme })).not.toBeInTheDocument()
  expect(screen.queryByRole('group', { name: copy.settings.mode })).not.toBeInTheDocument()
  expect(screen.queryByText(copy.settings.themeHint)).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: copy.settings.theme })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: copy.settings.mode })).not.toBeInTheDocument()
})
