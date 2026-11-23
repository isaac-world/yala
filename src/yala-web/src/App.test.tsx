import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { App } from './App.tsx'

test('renders the calendar shell and the server status', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'ok' }),
    }),
  )

  render(<App />)

  expect(screen.getAllByText('YALA').length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: 'Log today' })).toBeInTheDocument()
  expect((await screen.findAllByText('Online')).length).toBeGreaterThan(0)
})
