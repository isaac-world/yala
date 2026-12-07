import { expect, test, vi } from 'vitest'

import { useSession } from './session.ts'
import { ApiError } from './errors.ts'
import {
  createEntry,
  deleteEntry,
  getEntry,
  listEntries,
  noteOrNull,
  readEntry,
  readEntryList,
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
  expect(noteOrNull('  easy pace  ')).toBe('easy pace')
  expect(noteOrNull('   ')).toBeNull()
  expect(() => readEntry({ id: entryId })).toThrow(ApiError)
  expect(() => readEntry(entryBody({ date: 'November 2' }))).toThrow(ApiError)
  expect(() => readEntryList({ entries: [] })).toThrow(ApiError)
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
  await createEntry({ logTypeId: run, date: '2026-11-02', note: '  easy pace  ' })
  await getEntry(entryId)
  await updateEntry(entryId, { note: null, date: '2026-11-05' })
  await deleteEntry(entryId)

  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    `GET /api/v1/entries?trackId=${mine}&from=2026-11-01&to=2026-11-30&logTypeId=${run}`,
    'GET /api/v1/entries?from=2026-11-01&to=2026-11-30',
    `GET /api/v1/entries?trackId=${mine}&trackId=${other}&from=2026-11-01&to=2026-11-30`,
    'POST /api/v1/entries',
    `GET /api/v1/entries/${entryId}`,
    `PATCH /api/v1/entries/${entryId}`,
    `DELETE /api/v1/entries/${entryId}`,
  ])
  expect(calls.every((call) => call.authorization === 'Bearer access-1')).toBe(true)
  expect(calls[3]?.body).toEqual({ logTypeId: run, date: '2026-11-02', note: 'easy pace' })
  expect(calls[5]?.body).toEqual({ date: '2026-11-05', note: null })
})
