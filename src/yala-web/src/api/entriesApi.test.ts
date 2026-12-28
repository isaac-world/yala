import { expect, test, vi } from 'vitest'

import { useSession } from './session.ts'
import { ApiError } from './errors.ts'
import {
  countRangeMembers,
  createEntry,
  createEntryRange,
  deleteEntry,
  deleteEntryRange,
  getEntry,
  listEntries,
  noteOrNull,
  readEntry,
  readEntryList,
  readEntryRange,
  updateEntry,
} from './entriesApi.ts'

const mine = '11111111-1111-7111-8111-111111111111'
const other = '22222222-2222-7222-8222-222222222222'
const run = '33333333-3333-7333-8333-333333333333'
const entryId = '55555555-5555-7555-8555-555555555555'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function entryBody(partial: Record<string, unknown> = {}) {
  return {
    id: entryId,
    trackId: mine,
    logTypeId: run,
    date: '2026-11-02',
    note: 'easy pace',
    createdAt: '2026-11-02T15:00:00Z',
    updatedAt: '2026-11-02T15:00:00Z',
    ...partial,
  }
}

test('readEntryList sorts by date then creation and drops a blank note', () => {
  const entries = readEntryList([
    entryBody({ id: 'b', date: '2026-11-02', createdAt: '2026-11-02T00:00:02Z' }),
    entryBody({ id: 'a', date: '2026-11-01', createdAt: '2026-11-01T00:00:01Z', note: null }),
    entryBody({ id: 'c', date: '2026-11-02', createdAt: '2026-11-02T00:00:01Z', note: '' }),
  ])
  expect(entries.map((entry) => entry.id)).toEqual(['a', 'c', 'b'])
  expect(entries[0]?.note).toBeNull()
  expect(entries[1]?.note).toBeNull()
  expect(readEntry(entryBody()).note).toBe('easy pace')
  expect(readEntry(entryBody()).rangeId).toBeNull()
  expect(readEntry(entryBody({ rangeId: null })).rangeId).toBeNull()
  expect(readEntry(entryBody({ rangeId: 'range-1' })).rangeId).toBe('range-1')
  expect(noteOrNull('  easy pace  ')).toBe('easy pace')
  expect(noteOrNull('   ')).toBeNull()
  expect(() => readEntry({ id: entryId })).toThrow(ApiError)
  expect(() => readEntry(entryBody({ date: 'November 2' }))).toThrow(ApiError)
  expect(() => readEntry(entryBody({ rangeId: 4 }))).toThrow(ApiError)
  expect(() => readEntryList({ entries: [] })).toThrow(ApiError)
  expect(
    readEntryRange({
      rangeId: 'range-1',
      created: [entryBody({ rangeId: 'range-1' })],
      createdCount: 1,
      skippedCount: 2,
    }),
  ).toMatchObject({ rangeId: 'range-1', createdCount: 1, skippedCount: 2 })
  expect(() => readEntryRange({ created: [] })).toThrow(ApiError)
})

test('entry requests use the signed-in client', async () => {
  useSession.setState({ accessToken: 'access-1', refreshToken: null })
  const calls: { method: string; path: string; body: unknown; authorization: string | null }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : null
      calls.push({ method, path, body, authorization: new Headers(init?.headers).get('authorization') })
      if (method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      if (method === 'GET' && path.startsWith('/api/v1/entries?')) {
        return json([entryBody()])
      }
      return json(entryBody(), method === 'POST' ? 201 : 200)
    }),
  )

  await listEntries({ trackIds: [mine], from: '2026-11-01', to: '2026-11-30', logTypeId: run })
  await listEntries({ from: '2026-11-01', to: '2026-11-30' })
  await listEntries({ trackIds: [mine, other], from: '2026-11-01', to: '2026-11-30' })
  await listEntries({ logTypeId: run })
  await createEntry({ logTypeId: run, date: '2026-11-02', note: '  easy pace  ' })
  await getEntry(entryId)
  await updateEntry(entryId, { note: null, date: '2026-11-05' })
  await deleteEntry(entryId)

  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    `GET /api/v1/entries?trackId=${mine}&from=2026-11-01&to=2026-11-30&logTypeId=${run}`,
    'GET /api/v1/entries?from=2026-11-01&to=2026-11-30',
    `GET /api/v1/entries?trackId=${mine}&trackId=${other}&from=2026-11-01&to=2026-11-30`,
    `GET /api/v1/entries?logTypeId=${run}`,
    'POST /api/v1/entries',
    `GET /api/v1/entries/${entryId}`,
    `PATCH /api/v1/entries/${entryId}`,
    `DELETE /api/v1/entries/${entryId}`,
  ])
  expect(calls.every((call) => call.authorization === 'Bearer access-1')).toBe(true)
  expect(calls[4]?.body).toEqual({ logTypeId: run, date: '2026-11-02', note: 'easy pace' })
  expect(calls[6]?.body).toEqual({ date: '2026-11-05', note: null })
})

test('range create and range delete use the range routes', async () => {
  useSession.setState({ accessToken: 'access-1', refreshToken: null })
  const calls: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : null
      calls.push({ method, path, body })
      if (method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      return json(
        {
          rangeId: 'range-1',
          created: [entryBody({ id: 'a', date: '2026-01-03', rangeId: 'range-1', note: 'vacation' })],
          createdCount: 1,
          skippedCount: 2,
        },
        201,
      )
    }),
  )

  const created = await createEntryRange({ logTypeId: run, date: '2026-01-01', endDate: '2026-01-03', note: '  vacation  ' })
  await deleteEntryRange(entryId)

  expect(created).toMatchObject({ rangeId: 'range-1', createdCount: 1, skippedCount: 2 })
  expect(created.created[0]?.date).toBe('2026-01-03')
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    'POST /api/v1/entries/range',
    `DELETE /api/v1/entries/${entryId}/range`,
  ])
  expect(calls[0]?.body).toEqual({ logTypeId: run, date: '2026-01-01', endDate: '2026-01-03', note: 'vacation' })
})

test('countRangeMembers unions both windows and ignores other ranges', async () => {
  useSession.setState({ accessToken: 'access-1', refreshToken: null })
  const seen: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input)
      seen.push(path)
      if (path.includes('from=2025-11-24')) {
        return json([
          entryBody({ id: 'a', date: '2026-11-20', rangeId: 'range-1' }),
          entryBody({ id: 'b', date: '2026-11-24', rangeId: 'range-1' }),
          entryBody({ id: 'c', date: '2026-11-24', rangeId: 'range-2' }),
        ])
      }
      return json([
        entryBody({ id: 'b', date: '2026-11-24', rangeId: 'range-1' }),
        entryBody({ id: 'd', date: '2026-12-02', rangeId: 'range-1' }),
      ])
    }),
  )

  await expect(countRangeMembers(mine, '2026-11-24', 'range-1')).resolves.toBe(3)
  expect(seen).toHaveLength(2)
  expect(seen.every((path) => path.startsWith('/api/v1/entries?'))).toBe(true)
})
