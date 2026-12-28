import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { useSession } from '../api/session.ts'
import type { StatsLogType } from '../api/statsApi.ts'
import { LogTypeEntriesSheet } from './LogTypeEntriesSheet.tsx'

const filterId = '44444444-4444-7444-8444-444444444444'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function item(partial: Partial<StatsLogType> = {}): StatsLogType {
  return {
    id: filterId,
    name: 'Filter changed',
    color: 'slate',
    iconKind: 'text',
    iconValue: 'F',
    trackStreaks: false,
    count: 1,
    lastDate: '2026-11-01',
    daysSinceLast: 23,
    currentStreak: null,
    longestStreak: null,
    trackId: '11111111-1111-7111-8111-111111111111',
    trackName: 'My Track',
    ...partial,
  }
}

function entry(partial: Record<string, unknown>) {
  return {
    id: 'entry-1',
    trackId: '11111111-1111-7111-8111-111111111111',
    logTypeId: filterId,
    date: '2026-11-01',
    note: null,
    createdAt: '2026-11-01T12:00:00Z',
    updatedAt: '2026-11-01T12:00:00Z',
    rangeId: null,
    ...partial,
  }
}

function renderSheet(period: 'month' | 'year' | 'all' = 'month') {
  useSession.setState({ accessToken: 'access-1', refreshToken: null })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <LogTypeEntriesSheet item={item()} period={period} year={2026} month={11} onClose={() => {}} />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

test('shows summary gaps and toggles from the active period to all time', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      json([
        entry({ id: 'oct', date: '2026-10-13', note: 'before' }),
        entry({ id: 'nov', date: '2026-11-01', note: 'fresh' }),
        entry({ id: 'same', date: '2026-11-01', createdAt: '2026-11-01T18:00:00Z' }),
      ]),
    ),
  )

  renderSheet('month')

  expect(await screen.findByRole('heading', { name: 'Filter changed' })).toBeInTheDocument()
  expect(screen.getByText('My Track')).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'November 2026' })).toBeChecked()
  await waitFor(() => expect(screen.getByText('Count')).toBeInTheDocument())
  expect(screen.getByText('+19d')).toBeInTheDocument()
  expect(screen.getAllByText('0d').length).toBeGreaterThan(0)
  expect(screen.getByText('fresh')).toBeInTheDocument()
  expect(screen.queryByText('before')).not.toBeInTheDocument()
  expect(screen.queryByText('First entry')).not.toBeInTheDocument()
  expect(screen.getByText('9.5d')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'All time' }))
  expect(await screen.findByText('before')).toBeInTheDocument()
  expect(screen.getByText('First entry')).toBeInTheDocument()
})

test('empty period offers a path to all time', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => json([entry({ id: 'oct', date: '2026-10-13', note: 'only older' })])),
  )

  renderSheet('month')

  expect(await screen.findByRole('heading', { name: 'Nothing in this period' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Show all time' }))
  expect(await screen.findByText('only older')).toBeInTheDocument()
  expect(screen.getByText('First entry')).toBeInTheDocument()
})

test('all-time stats hide the period toggle', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json([entry({ id: 'one', date: '2026-01-01' })])))

  renderSheet('all')

  expect(await screen.findByText('First entry')).toBeInTheDocument()
  expect(screen.queryByRole('radio', { name: 'All time' })).not.toBeInTheDocument()
})

test('shows the overview skeleton immediately while entries load', async () => {
  let finish: ((value: Response) => void) | undefined
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
    ),
  )

  renderSheet('month')

  expect(screen.getByRole('status')).toHaveTextContent('Loading entries')
  expect(screen.getByRole('heading', { name: 'Filter changed' })).toBeInTheDocument()
  expect(screen.queryByText('Count')).not.toBeInTheDocument()
  expect(panel().className).toMatch(/80dvh/)

  finish?.(json([entry({ id: 'nov', date: '2026-11-01', note: 'fresh' })]))
  expect(await screen.findByText('Count')).toBeInTheDocument()
  expect(screen.getByText('fresh')).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(panel().className).toMatch(/80dvh/)
})

test('keeps a fixed panel height class after toggling to all time', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      json([
        entry({ id: 'oct', date: '2026-10-13', note: 'before' }),
        entry({ id: 'nov', date: '2026-11-01', note: 'fresh' }),
      ]),
    ),
  )

  renderSheet('month')
  await screen.findByText('Count')
  const heightClass = panel().className
  expect(heightClass).toMatch(/80dvh/)

  fireEvent.click(screen.getByRole('radio', { name: 'All time' }))
  expect(await screen.findByText('before')).toBeInTheDocument()
  expect(panel().className).toBe(heightClass)
})

function panel() {
  const dialog = screen.getByRole('dialog')
  const frame = dialog.firstElementChild
  if (!(frame instanceof HTMLElement)) {
    throw new Error('missing overview panel')
  }
  return frame
}
