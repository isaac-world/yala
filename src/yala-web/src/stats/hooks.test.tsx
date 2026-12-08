import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, test, vi } from 'vitest'

import { useCreateEntry, useDeleteEntry, useUpdateEntry } from '../entries/hooks.ts'
import { useStats } from './hooks.ts'

const trackId = '11111111-1111-7111-8111-111111111111'
const runId = '33333333-3333-7333-8333-333333333333'
const entryId = '55555555-5555-7555-8555-555555555555'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function statsBody() {
  return {
    trackId,
    period: 'month',
    start: '2026-11-01',
    end: '2026-11-30',
    logTypes: [
      {
        id: runId,
        name: 'Run',
        color: 'sage',
        iconKind: 'emoji',
        iconValue: '🏃',
        trackStreaks: true,
        count: 1,
        lastDate: '2026-11-24',
        daysSinceLast: 0,
        currentStreak: 1,
        longestStreak: 1,
        trackId,
        trackName: 'My Track',
      },
    ],
  }
}

function entryBody() {
  return {
    id: entryId,
    trackId,
    logTypeId: runId,
    date: '2026-11-24',
    note: null,
    createdAt: '2026-11-24T15:00:00Z',
    updatedAt: '2026-11-24T15:00:00Z',
  }
}

function wrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  })
  return function Wrap({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

function statsGets(calls: string[]) {
  return calls.filter((call) => call.startsWith('GET /api/v1/stats')).length
}

test('useStats loads the window and refetches after an entry is created, updated, or deleted', async () => {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost')
      const method = init?.method ?? 'GET'
      calls.push(`${method} ${url.pathname}${url.search}`)
      if (url.pathname === '/api/v1/stats' && method === 'GET') {
        return json(statsBody())
      }
      if (url.pathname === '/api/v1/entries' && method === 'POST') {
        return json(entryBody(), 201)
      }
      if (url.pathname === `/api/v1/entries/${entryId}` && method === 'PATCH') {
        return json(entryBody())
      }
      if (url.pathname === `/api/v1/entries/${entryId}` && method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      return json({ message: `Unhandled ${method} ${url.pathname}` }, 500)
    }),
  )
  const { result } = renderHook(
    () => ({
      stats: useStats(trackId, 'month', '2026-11-01', '2026-11-24'),
      create: useCreateEntry(),
      update: useUpdateEntry(),
      remove: useDeleteEntry(),
    }),
    { wrapper: wrapper() },
  )

  await waitFor(() => expect(result.current.stats.data?.logTypes[0]?.name).toBe('Run'))
  expect(calls.some((call) => call.includes('period=month') && call.includes('ref=2026-11-01') && call.includes('today=2026-11-24'))).toBe(
    true,
  )
  expect(statsGets(calls)).toBe(1)

  result.current.create.mutate({ trackId, logTypeId: runId, date: '2026-11-24', note: null })
  await waitFor(() => expect(statsGets(calls)).toBe(2))

  result.current.update.mutate({
    id: entryId,
    trackId,
    logTypeId: runId,
    previousLogTypeId: runId,
    previousDate: '2026-11-24',
    previousNote: null,
    date: '2026-11-23',
    note: null,
  })
  await waitFor(() => expect(statsGets(calls)).toBe(3))

  result.current.remove.mutate({ id: entryId, trackId, logTypeId: runId })
  await waitFor(() => expect(statsGets(calls)).toBe(4))
})

test('useStats surfaces an invalid payload', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json({ logTypes: [] })))
  const { result } = renderHook(() => useStats(trackId, 'month', '2026-11-01', '2026-11-24'), { wrapper: wrapper() })

  await waitFor(() => expect(result.current.isError).toBe(true))
})
