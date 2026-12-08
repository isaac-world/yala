import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, test, vi } from 'vitest'

import { useLogTypes, useTracks } from '../tracks/hooks.ts'
import {
  useCreateEntry,
  useCreateEntryRange,
  useDeleteEntry,
  useDeleteEntryRange,
  useEntries,
  useEntry,
  useUpdateEntry,
} from './hooks.ts'

const trackId = '11111111-1111-7111-8111-111111111111'
const runId = '33333333-3333-7333-8333-333333333333'
const sleepId = '44444444-4444-7444-8444-444444444444'
const entryId = '55555555-5555-7555-8555-555555555555'

type TrackRow = {
  id: string
  name: string
  position: number
  isDefault: boolean
  logTypeCount: number
  entryCount: number
}

type LogTypeRow = {
  id: string
  trackId: string
  name: string
  color: string
  iconKind: 'none' | 'emoji' | 'text'
  iconValue: string | null
  position: number
  trackStreaks: boolean
  entryCount: number
}

type EntryRow = {
  id: string
  trackId: string
  logTypeId: string
  date: string
  note: string | null
  createdAt: string
  updatedAt: string
  rangeId?: string | null
}

type World = {
  track: TrackRow
  logTypes: LogTypeRow[]
  entries: EntryRow[]
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function world(): World {
  return {
    track: {
      id: trackId,
      name: 'My Track',
      position: 0,
      isDefault: true,
      logTypeCount: 2,
      entryCount: 1,
    },
    logTypes: [
      {
        id: runId,
        trackId,
        name: 'Run',
        color: 'sage',
        iconKind: 'emoji',
        iconValue: '🏃',
        position: 0,
        trackStreaks: true,
        entryCount: 1,
      },
      {
        id: sleepId,
        trackId,
        name: 'Sleep',
        color: 'lilac',
        iconKind: 'none',
        iconValue: null,
        position: 1,
        trackStreaks: true,
        entryCount: 0,
      },
    ],
    entries: [
      {
        id: entryId,
        trackId,
        logTypeId: runId,
        date: '2026-11-02',
        note: 'easy',
        createdAt: '2026-11-02T08:00:00Z',
        updatedAt: '2026-11-02T08:00:00Z',
      },
    ],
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

function install(
  state: World,
  respond?: (
    method: string,
    path: string,
    body: Record<string, unknown> | null,
  ) => Response | Promise<Response> | undefined,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost')
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' && init.body ? (JSON.parse(init.body) as Record<string, unknown>) : null
      const custom = respond?.(method, url.pathname, body)
      if (custom) {
        return custom
      }
      if (url.pathname === '/api/v1/tracks') {
        return json([state.track])
      }
      if (url.pathname === `/api/v1/tracks/${trackId}/log-types`) {
        return json(state.logTypes)
      }
      if (url.pathname === '/api/v1/entries' && method === 'GET') {
        const from = url.searchParams.get('from') ?? ''
        const to = url.searchParams.get('to') ?? ''
        const logTypeId = url.searchParams.get('logTypeId')
        return json(
          state.entries.filter(
            (entry) =>
              entry.trackId === url.searchParams.get('trackId') &&
              entry.date >= from &&
              entry.date <= to &&
              (!logTypeId || entry.logTypeId === logTypeId),
          ),
        )
      }
      if (url.pathname === `/api/v1/entries/${entryId}` && method === 'GET') {
        const found = state.entries.find((entry) => entry.id === entryId)
        return found ? json(found) : json({ message: 'Entry not found.' }, 404)
      }
      return json({ message: `Unhandled ${method} ${url.pathname}` }, 500)
    }),
  )
}

test('useEntries loads a month and useCreateEntry updates it before the response returns', async () => {
  const state = world()
  state.entries = []
  state.track.entryCount = 0
  state.logTypes[0]!.entryCount = 0
  let release: (response: Response) => void = () => {}
  const pending = new Promise<Response>((resolve) => {
    release = resolve
  })
  install(state, (method, path, body) => {
    if (method === 'POST' && path === '/api/v1/entries') {
      const created: EntryRow = {
        id: '66666666-6666-7666-8666-666666666666',
        trackId,
        logTypeId: String(body?.logTypeId),
        date: String(body?.date),
        note: typeof body?.note === 'string' ? body.note : null,
        createdAt: '2026-11-24T15:00:00Z',
        updatedAt: '2026-11-24T15:00:00Z',
      }
      state.entries = [created]
      state.track.entryCount += 1
      const logType = state.logTypes.find((item) => item.id === created.logTypeId)
      if (logType) {
        logType.entryCount += 1
      }
      return pending.then(() => json(created, 201))
    }
    return undefined
  })
  const { result } = renderHook(
    () => ({
      tracks: useTracks(),
      logTypes: useLogTypes(trackId),
      entries: useEntries(trackId, '2026-11-01', '2026-11-30'),
      create: useCreateEntry(),
    }),
    { wrapper: wrapper() },
  )

  await waitFor(() => expect(result.current.entries.data).toEqual([]))
  result.current.create.mutate({ trackId, logTypeId: runId, date: '2026-11-24', note: '  easy pace  ' })
  await waitFor(() => expect(result.current.entries.data?.[0]?.id.startsWith('optimistic-')).toBe(true))
  expect(result.current.entries.data?.[0]).toMatchObject({ date: '2026-11-24', note: 'easy pace', logTypeId: runId })
  expect(result.current.tracks.data?.[0]?.entryCount).toBe(1)
  expect(result.current.logTypes.data?.[0]?.entryCount).toBe(1)

  release(json(state.entries[0], 201))
  await waitFor(() => expect(result.current.entries.data?.[0]?.id).toBe('66666666-6666-7666-8666-666666666666'))
  expect(result.current.tracks.data?.[0]?.entryCount).toBe(1)
})

test('useCreateEntry rolls the month and the counts back when the save fails', async () => {
  const state = world()
  state.entries = []
  state.track.entryCount = 0
  state.logTypes[0]!.entryCount = 0
  let release: (response: Response) => void = () => {}
  const pending = new Promise<Response>((resolve) => {
    release = resolve
  })
  let listCalls = 0
  let trackCalls = 0
  let typeCalls = 0
  let releaseList: (response: Response) => void = () => {}
  const listGate = new Promise<Response>((resolve) => {
    releaseList = resolve
  })
  install(state, (method, path) => {
    if (method === 'POST' && path === '/api/v1/entries') {
      return pending
    }
    if (method === 'GET' && path === '/api/v1/entries') {
      listCalls += 1
      if (listCalls > 1) {
        return listGate
      }
    }
    if (method === 'GET' && path === '/api/v1/tracks') {
      trackCalls += 1
      if (trackCalls > 1) {
        return listGate
      }
    }
    if (method === 'GET' && path.endsWith('/log-types')) {
      typeCalls += 1
      if (typeCalls > 1) {
        return listGate
      }
    }
    return undefined
  })
  const { result } = renderHook(
    () => ({
      tracks: useTracks(),
      logTypes: useLogTypes(trackId),
      entries: useEntries(trackId, '2026-11-01', '2026-11-30'),
      create: useCreateEntry(),
    }),
    { wrapper: wrapper() },
  )

  await waitFor(() => expect(result.current.entries.isSuccess).toBe(true))
  result.current.create.mutate({ trackId, logTypeId: runId, date: '2026-11-24', note: 'nope' })
  await waitFor(() => expect(result.current.entries.data).toHaveLength(1))
  release(json({ message: 'Could not save the entry.' }, 500))
  await waitFor(() => expect(result.current.entries.data).toEqual([]))
  expect(result.current.tracks.data?.[0]?.entryCount).toBe(0)
  expect(result.current.logTypes.data?.[0]?.entryCount).toBe(0)
  expect(result.current.create.error).toBeTruthy()
  releaseList(json([]))
})

test('useUpdateEntry moves a cached entry and useDeleteEntry drops it', async () => {
  const state = world()
  install(state, (method, path, body) => {
    if (method === 'PATCH' && path === `/api/v1/entries/${entryId}`) {
      const current = state.entries[0]
      if (!current) {
        return json({ message: 'Entry not found.' }, 404)
      }
      const nextLogTypeId = typeof body?.logTypeId === 'string' ? body.logTypeId : current.logTypeId
      if (nextLogTypeId !== current.logTypeId) {
        for (const logType of state.logTypes) {
          if (logType.id === current.logTypeId) {
            logType.entryCount -= 1
          }
          if (logType.id === nextLogTypeId) {
            logType.entryCount += 1
          }
        }
      }
      current.logTypeId = nextLogTypeId
      current.date = typeof body?.date === 'string' ? body.date : current.date
      current.note = body && 'note' in body ? (typeof body.note === 'string' ? body.note : null) : current.note
      current.updatedAt = '2026-11-20T12:00:00Z'
      return json(current)
    }
    if (method === 'DELETE' && path === `/api/v1/entries/${entryId}`) {
      state.entries = []
      state.track.entryCount = 0
      for (const logType of state.logTypes) {
        logType.entryCount = 0
      }
      return new Response(null, { status: 204 })
    }
    return undefined
  })
  const { result } = renderHook(
    () => ({
      tracks: useTracks(),
      logTypes: useLogTypes(trackId),
      entries: useEntries(trackId, '2026-11-01', '2026-11-30'),
      one: useEntry(entryId),
      update: useUpdateEntry(),
      remove: useDeleteEntry(),
    }),
    { wrapper: wrapper() },
  )

  await waitFor(() => expect(result.current.one.data?.note).toBe('easy'))
  result.current.update.mutate({
    id: entryId,
    trackId,
    logTypeId: sleepId,
    previousLogTypeId: runId,
    previousDate: '2026-11-02',
    previousNote: 'easy',
    date: '2026-11-20',
    note: '  longer  ',
  })
  await waitFor(() =>
    expect(result.current.entries.data?.[0]).toMatchObject({
      id: entryId,
      date: '2026-11-20',
      note: 'longer',
      logTypeId: sleepId,
    }),
  )
  expect(result.current.logTypes.data?.find((item) => item.id === runId)?.entryCount).toBe(0)
  expect(result.current.logTypes.data?.find((item) => item.id === sleepId)?.entryCount).toBe(1)
  expect(result.current.tracks.data?.[0]?.entryCount).toBe(1)

  result.current.remove.mutate({ id: entryId, trackId, logTypeId: sleepId })
  await waitFor(() => expect(result.current.entries.data).toEqual([]))
  expect(result.current.tracks.data?.[0]?.entryCount).toBe(0)
  expect(result.current.logTypes.data?.every((item) => item.entryCount === 0)).toBe(true)
})

test('useUpdateEntry sends only the note and keeps rangeId', async () => {
  const state = world()
  const rangeId = 'cccccccc-cccc-7ccc-8ccc-cccccccccccc'
  state.entries[0]!.rangeId = rangeId
  let patch: Record<string, unknown> | null = null
  install(state, (method, path, body) => {
    if (method === 'PATCH' && path === `/api/v1/entries/${entryId}`) {
      patch = body
      const current = state.entries[0]
      if (!current) {
        return json({ message: 'Entry not found.' }, 404)
      }
      current.note = typeof body?.note === 'string' ? body.note : current.note
      current.updatedAt = '2026-11-03T00:00:00Z'
      return json(current)
    }
    return undefined
  })
  const { result } = renderHook(
    () => ({
      entries: useEntries(trackId, '2026-11-01', '2026-11-30'),
      update: useUpdateEntry(),
    }),
    { wrapper: wrapper() },
  )

  await waitFor(() => expect(result.current.entries.data?.[0]?.rangeId).toBe(rangeId))
  result.current.update.mutate({
    id: entryId,
    trackId,
    logTypeId: runId,
    previousLogTypeId: runId,
    previousDate: '2026-11-02',
    previousNote: 'easy',
    date: '2026-11-02',
    note: 'longer',
  })
  await waitFor(() => expect(patch).toEqual({ note: 'longer' }))
  expect(result.current.entries.data?.[0]).toMatchObject({ note: 'longer', rangeId })
})

test('useCreateEntryRange skips a cached day and useDeleteEntryRange drops the group', async () => {
  const state = world()
  const rangeId = 'cccccccc-cccc-7ccc-8ccc-cccccccccccc'
  state.entries[0]!.rangeId = rangeId
  state.entries.push({
    id: '66666666-6666-7666-8666-666666666666',
    trackId,
    logTypeId: runId,
    date: '2026-11-03',
    note: 'vacation',
    createdAt: '2026-11-03T08:00:00Z',
    updatedAt: '2026-11-03T08:00:00Z',
    rangeId,
  })
  state.track.entryCount = 2
  state.logTypes[0]!.entryCount = 2
  let rangeBody: Record<string, unknown> | null = null
  install(state, (method, path, body) => {
    if (method === 'POST' && path === '/api/v1/entries/range') {
      rangeBody = body
      const created: EntryRow = {
        id: '77777777-7777-7777-8777-777777777777',
        trackId,
        logTypeId: runId,
        date: '2026-11-04',
        note: 'vacation',
        createdAt: '2026-11-04T08:00:00Z',
        updatedAt: '2026-11-04T08:00:00Z',
        rangeId,
      }
      state.entries.push(created)
      state.track.entryCount += 1
      state.logTypes[0]!.entryCount += 1
      return json({ rangeId, created: [created], createdCount: 1, skippedCount: 2 }, 201)
    }
    if (method === 'DELETE' && path === `/api/v1/entries/${entryId}/range`) {
      state.entries = state.entries.filter((entry) => entry.rangeId !== rangeId)
      state.track.entryCount = 0
      state.logTypes[0]!.entryCount = 0
      return new Response(null, { status: 204 })
    }
    return undefined
  })
  const { result } = renderHook(
    () => ({
      tracks: useTracks(),
      logTypes: useLogTypes(trackId),
      entries: useEntries(trackId, '2026-11-01', '2026-11-30'),
      createRange: useCreateEntryRange(),
      removeRange: useDeleteEntryRange(),
    }),
    { wrapper: wrapper() },
  )

  await waitFor(() => expect(result.current.entries.data).toHaveLength(2))
  result.current.createRange.mutate({
    trackId,
    logTypeId: runId,
    date: '2026-11-02',
    endDate: '2026-11-04',
    note: 'vacation',
  })
  await waitFor(() => expect(result.current.entries.data?.some((entry) => entry.date === '2026-11-04')).toBe(true))
  expect(rangeBody).toEqual({ logTypeId: runId, date: '2026-11-02', endDate: '2026-11-04', note: 'vacation' })
  expect(result.current.entries.data?.filter((entry) => entry.date === '2026-11-02')).toHaveLength(1)
  expect(result.current.tracks.data?.[0]?.entryCount).toBe(3)

  result.current.removeRange.mutate({ id: entryId, trackId, logTypeId: runId, rangeId, count: 3 })
  await waitFor(() => expect(result.current.entries.data).toEqual([]))
  expect(result.current.tracks.data?.[0]?.entryCount).toBe(0)
  expect(result.current.logTypes.data?.[0]?.entryCount).toBe(0)
})
