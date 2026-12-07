import { expect, test, vi } from 'vitest'

import { useSession } from './session.ts'
import { ApiError } from './errors.ts'
import { getStats, readStats } from './statsApi.ts'

const trackId = '11111111-1111-7111-8111-111111111111'
const runId = '33333333-3333-7333-8333-333333333333'
const filterId = '44444444-4444-7444-8444-444444444444'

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
        count: 8,
        lastDate: '2026-11-24',
        daysSinceLast: 0,
        currentStreak: 5,
        longestStreak: 12,
        trackId,
        trackName: 'My Track',
      },
      {
        id: filterId,
        name: 'Filter changed',
        color: 'slate',
        iconKind: 'none',
        iconValue: null,
        trackStreaks: false,
        count: 1,
        lastDate: '2026-10-13',
        daysSinceLast: 42,
        currentStreak: null,
        longestStreak: null,
        trackId,
        trackName: 'My Track',
      },
    ],
  }
}

test('readStats keeps null streaks and rejects a bad payload', () => {
  const stats = readStats(statsBody())
  expect(stats.period).toBe('month')
  expect(stats.start).toBe('2026-11-01')
  expect(stats.logTypes[0]).toMatchObject({
    name: 'Run',
    currentStreak: 5,
    longestStreak: 12,
    daysSinceLast: 0,
    trackId,
    trackName: 'My Track',
  })
  expect(readStats({ ...statsBody(), trackId: null }).trackId).toBeNull()
  expect(stats.logTypes[1]).toMatchObject({
    name: 'Filter changed',
    trackStreaks: false,
    daysSinceLast: 42,
    currentStreak: null,
    longestStreak: null,
    iconValue: null,
  })
  expect(() => readStats({ trackId, period: 'week', start: null, end: null, logTypes: [] })).toThrow(ApiError)
  expect(() =>
    readStats({
      ...statsBody(),
      logTypes: [{ ...statsBody().logTypes[0], trackStreaks: 'yes' }],
    }),
  ).toThrow(ApiError)
  expect(() =>
    readStats({
      ...statsBody(),
      logTypes: [{ ...statsBody().logTypes[0], lastDate: 'November' }],
    }),
  ).toThrow(ApiError)
})

test('getStats sends the track, period, ref, and local today', async () => {
  useSession.setState({ accessToken: 'access-1', refreshToken: null })
  const calls: { path: string; authorization: string | null }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ path: String(input), authorization: new Headers(init?.headers).get('authorization') })
      return json(statsBody())
    }),
  )

  const stats = await getStats({
    trackIds: [trackId],
    period: 'year',
    ref: '2026-01-01',
    today: '2026-11-24',
  })

  expect(stats.logTypes).toHaveLength(2)
  const url = new URL(calls[0]?.path ?? '', 'http://localhost')
  expect(url.pathname).toBe('/api/v1/stats')
  expect(url.searchParams.get('trackId')).toBe(trackId)
  expect(url.searchParams.get('period')).toBe('year')
  expect(url.searchParams.get('ref')).toBe('2026-01-01')
  expect(url.searchParams.get('today')).toBe('2026-11-24')
  expect(calls[0]?.authorization).toBe('Bearer access-1')

  await getStats({ period: 'month', ref: '2026-11-01', today: '2026-11-24' })
  const allTracks = new URL(calls[1]?.path ?? '', 'http://localhost')
  expect(allTracks.pathname).toBe('/api/v1/stats')
  expect(allTracks.searchParams.has('trackId')).toBe(false)
  expect(allTracks.searchParams.get('today')).toBe('2026-11-24')

  const other = '22222222-2222-7222-8222-222222222222'
  await getStats({ trackIds: [trackId, other], period: 'month', ref: '2026-11-01', today: '2026-11-24' })
  const several = new URL(calls[2]?.path ?? '', 'http://localhost')
  expect(several.searchParams.getAll('trackId')).toEqual([trackId, other])
})
