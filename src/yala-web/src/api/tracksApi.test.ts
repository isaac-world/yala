import { expect, test, vi } from 'vitest'

import { useSession } from './session.ts'
import { ApiError } from './errors.ts'
import {
  createLogType,
  createTrack,
  deleteLogType,
  listTracks,
  readLogType,
  readTrack,
  readTrackList,
  reorderTracks,
} from './tracksApi.ts'

const mine = '11111111-1111-7111-8111-111111111111'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function trackBody(name = 'My Track') {
  return {
    id: mine,
    name,
    position: 0,
    isDefault: true,
    logTypeCount: 1,
    entryCount: 0,
  }
}

test('readTrackList sorts by position and rejects a bad payload', () => {
  const tracks = readTrackList([
    { ...trackBody('Health'), id: '22222222-2222-7222-8222-222222222222', position: 2, isDefault: false },
    trackBody(),
  ])
  expect(tracks.map((track) => track.name)).toEqual(['My Track', 'Health'])
  expect(readTrack(trackBody()).isDefault).toBe(true)
  expect(() => readTrack({ id: mine })).toThrow(ApiError)
  expect(() => readTrackList({ tracks: [] })).toThrow(ApiError)
  expect(() =>
    readLogType({
      id: mine,
      trackId: mine,
      name: 'Run',
      color: 'sage',
      iconKind: 'emoji',
      iconValue: null,
      position: 0,
      trackStreaks: true,
      entryCount: 0,
    }),
  ).toThrow(ApiError)
})

test('readLogType keeps a text icon and drops a value on none', () => {
  expect(
    readLogType({
      id: mine,
      trackId: mine,
      name: 'Meds',
      color: 'lilac',
      iconKind: 'text',
      iconValue: 'Rx',
      position: 1,
      trackStreaks: true,
      entryCount: 4,
    }),
  ).toMatchObject({ iconKind: 'text', iconValue: 'Rx', trackStreaks: true, entryCount: 4 })
  expect(
    readLogType({
      id: mine,
      trackId: mine,
      name: 'Sleep',
      color: 'amber',
      iconKind: 'none',
      iconValue: null,
      position: 0,
      trackStreaks: false,
      entryCount: 0,
    }).iconValue,
  ).toBeNull()
  expect(
    readLogType({
      id: mine,
      trackId: mine,
      name: 'Filter changed',
      color: 'slate',
      iconKind: 'none',
      iconValue: null,
      position: 2,
      trackStreaks: false,
      entryCount: 1,
    }).trackStreaks,
  ).toBe(false)
})

test('track and log type requests use the signed-in client', async () => {
  useSession.setState({ accessToken: 'access-1', refreshToken: null })
  const calls: { method: string; path: string; body: unknown; authorization: string | null }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : null
      calls.push({ method, path, body, authorization: new Headers(init?.headers).get('authorization') })
      if (method === 'GET') {
        return json([trackBody()])
      }
      if (method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      if (path.endsWith('/log-types')) {
        return json(
          {
            id: mine,
            trackId: mine,
            name: 'Run',
            color: 'rose',
            iconKind: 'emoji',
            iconValue: '🏃',
            position: 0,
            trackStreaks: true,
            entryCount: 0,
          },
          201,
        )
      }
      if (path.endsWith('/order')) {
        return json([trackBody(), { ...trackBody('Health'), id: '22222222-2222-7222-8222-222222222222', position: 1, isDefault: false }])
      }
      return json(trackBody('Health'), 201)
    }),
  )

  await listTracks()
  await createTrack('Health')
  await reorderTracks([mine, '22222222-2222-7222-8222-222222222222'])
  await createLogType(mine, { name: 'Run', color: 'rose', iconKind: 'emoji', iconValue: '🏃', trackStreaks: true })
  await deleteLogType(mine)

  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    'GET /api/v1/tracks',
    'POST /api/v1/tracks',
    'PUT /api/v1/tracks/order',
    `POST /api/v1/tracks/${mine}/log-types`,
    `DELETE /api/v1/log-types/${mine}`,
  ])
  expect(calls.every((call) => call.authorization === 'Bearer access-1')).toBe(true)
  expect(calls[1]?.body).toEqual({ name: 'Health' })
  expect(calls[2]?.body).toEqual({ trackIds: [mine, '22222222-2222-7222-8222-222222222222'] })
  expect(calls[3]?.body).toEqual({ name: 'Run', color: 'rose', iconKind: 'emoji', iconValue: '🏃', trackStreaks: true })
})
