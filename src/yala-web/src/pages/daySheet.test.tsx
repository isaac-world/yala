import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'

import { DaySheet } from './DaySheet.tsx'

function renderSheet(props: Partial<Parameters<typeof DaySheet>[0]> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DaySheet
          date="2026-11-24"
          entries={[]}
          logTypes={[]}
          tracks={[{ id: '11111111-1111-7111-8111-111111111111', name: 'My Track', position: 0 }]}
          grouped={false}
          onClose={() => {}}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('shows a loading skeleton on the day sheet', () => {
  renderSheet({ loading: true })
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(screen.queryByText('Nothing logged this day.')).not.toBeInTheDocument()
})

test('points to log types when the day sheet has none', () => {
  renderSheet()
  expect(screen.getByRole('heading', { name: 'No log types yet' })).toBeInTheDocument()
  expect(screen.getByText('Add a log type on the Types tab, then log it here.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log types' })).toHaveAttribute(
    'href',
    '/types/11111111-1111-7111-8111-111111111111',
  )
})
