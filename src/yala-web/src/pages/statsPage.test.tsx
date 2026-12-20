import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { formatDayLabel } from '../calendar/dates.ts'
import { formatLastDate } from '../stats/format.ts'
import { allTracksChoice, resetTrackSelectionForTests, trackSelectionStorageKey } from '../tracks/selection.ts'

const mine = '11111111-1111-7111-8111-111111111111'
const healthId = '22222222-2222-7222-8222-222222222222'
const runId = '33333333-3333-7333-8333-333333333333'
const filterId = '44444444-4444-7444-8444-444444444444'
const medsId = '55555555-5555-7555-8555-555555555555'

type TrackRow = {
  id: string
  name: string
  position: number
  isDefault: boolean
  logTypeCount: number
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
  rangeId: string | null
}

type World = {
  tracks: TrackRow[]
  entries: EntryRow[]
  failStats: boolean
  failEntries: boolean
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function track(partial: Partial<TrackRow> & Pick<TrackRow, 'id' | 'name'>): TrackRow {
  return { position: 0, isDefault: false, logTypeCount: 0, entryCount: 0, ...partial }
}

function entry(partial: Partial<EntryRow> & Pick<EntryRow, 'id' | 'logTypeId' | 'date'>): EntryRow {
  return {
    trackId: mine,
    note: null,
    createdAt: '2026-11-02T08:00:00Z',
    updatedAt: '2026-11-02T08:00:00Z',
    rangeId: null,
    ...partial,
  }
}

function statsBody(period: string) {
  const runCount = period === 'year' ? 20 : period === 'all' ? 30 : 8
  return {
    trackId: mine,
    period,
    start: period === 'year' ? '2026-01-01' : '2026-11-01',
    end: period === 'year' ? '2026-12-31' : '2026-11-30',
    logTypes: [
      {
        id: runId,
        name: 'Run',
        color: 'sage',
        iconKind: 'emoji',
        iconValue: '🏃',
        trackStreaks: true,
        count: runCount,
        lastDate: '2026-11-24',
        daysSinceLast: 0,
        currentStreak: 5,
        longestStreak: 12,
        trackId: mine,
        trackName: 'My Track',
      },
      {
        id: filterId,
        name: 'Filter changed',
        color: 'slate',
        iconKind: 'text',
        iconValue: 'F',
        trackStreaks: false,
        count: period === 'month' ? 1 : 2,
        lastDate: '2026-10-13',
        daysSinceLast: 42,
        currentStreak: null,
        longestStreak: null,
        trackId: mine,
        trackName: 'My Track',
      },
      {
        id: medsId,
        name: 'Meds',
        color: 'amber',
        iconKind: 'none',
        iconValue: null,
        trackStreaks: true,
        count: 0,
        lastDate: null,
        daysSinceLast: null,
        currentStreak: 0,
        longestStreak: 0,
        trackId: mine,
        trackName: 'My Track',
      },
    ],
  }
}

function boot(world: World) {
  const calls: { method: string; path: string; search: URLSearchParams }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost')
      const method = init?.method ?? 'GET'
      calls.push({ method, path: url.pathname, search: url.searchParams })
      if (url.pathname === '/api/v1/auth/status') {
        return json({ authenticated: true, email: 'ada@example.com', registrationOpen: true })
      }
      if (url.pathname === '/health') {
        return json({ status: 'ok' })
      }
      if (url.pathname === '/api/v1/tracks' && method === 'GET') {
        return json(world.tracks)
      }
      if (url.pathname === '/api/v1/entries' && method === 'GET') {
        if (world.failEntries) {
          return json({ message: 'Entries are unavailable.' }, 500)
        }
        const trackIds = url.searchParams.getAll('trackId')
        const from = url.searchParams.get('from') ?? ''
        const to = url.searchParams.get('to') ?? ''
        return json(
          world.entries.filter(
            (item) => (trackIds.length === 0 || trackIds.includes(item.trackId)) && item.date >= from && item.date <= to,
          ),
        )
      }
      if (url.pathname === '/api/v1/stats' && method === 'GET') {
        if (world.failStats) {
          return json({ message: 'Stats are unavailable.' }, 500)
        }
        const period = url.searchParams.get('period') ?? 'month'
        const trackIds = url.searchParams.getAll('trackId')
        const body = statsBody(period)
        if (trackIds.length > 1) {
          return json({
            ...body,
            trackId: null,
            logTypes: [
              ...(trackIds.includes(mine) ? [body.logTypes[0]] : []),
              ...(trackIds.includes(healthId)
                ? [
                    {
                      id: '99999999-9999-7999-8999-999999999999',
                      name: 'Walk',
                      color: 'olive',
                      iconKind: 'none' as const,
                      iconValue: null,
                      trackStreaks: true,
                      count: 3,
                      lastDate: '2026-11-20',
                      daysSinceLast: 4,
                      currentStreak: 1,
                      longestStreak: 2,
                      trackId: healthId,
                      trackName: 'Health',
                    },
                  ]
                : []),
            ],
          })
        }
        const trackId = trackIds[0]
        if (!trackId) {
          return json({
            ...body,
            trackId: null,
            logTypes: [
              body.logTypes[0],
              {
                id: '99999999-9999-7999-8999-999999999999',
                name: 'Walk',
                color: 'olive',
                iconKind: 'none',
                iconValue: null,
                trackStreaks: true,
                count: 3,
                lastDate: '2026-11-20',
                daysSinceLast: 4,
                currentStreak: 1,
                longestStreak: 2,
                trackId: healthId,
                trackName: 'Health',
              },
            ],
          })
        }
        return json({ ...body, trackId })
      }
      throw new Error(`Unhandled ${method} ${url.pathname}`)
    }),
  )
  return calls
}

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
}

function sampleEntries(): EntryRow[] {
  return [
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa1', logTypeId: runId, date: '2026-11-02' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa2', logTypeId: runId, date: '2026-11-24' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa3', logTypeId: filterId, date: '2026-11-24' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa4', logTypeId: runId, date: '2026-10-13' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa5', logTypeId: runId, date: '2026-03-01' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa6', logTypeId: runId, date: '2026-03-02' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa7', logTypeId: runId, date: '2026-03-03' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa8', logTypeId: runId, date: '2026-03-04' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa9', logTypeId: runId, date: '2025-12-31' }),
  ]
}

function populatedWorld(): World {
  return {
    tracks: [
      track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 3, entryCount: 9 }),
      track({ id: healthId, name: 'Health', position: 1, logTypeCount: 0, entryCount: 0 }),
    ],
    entries: sampleEntries(),
    failStats: false,
    failEntries: false,
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 24, 12, 0, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

test('opens on the year heatmap and shows counts, days since, and streaks', async () => {
  const calls = boot(populatedWorld())
  renderAt('/stats')

  expect(await screen.findByRole('heading', { name: '2026' })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Year' })).toBeChecked()
  expect(await screen.findByRole('listitem', { name: 'Run' })).toBeInTheDocument()
  const statsCall = calls.find((call) => call.path === '/api/v1/stats')
  expect(statsCall?.search.get('today')).toBe('2026-11-24')
  expect(statsCall?.search.get('period')).toBe('year')
  expect(statsCall?.search.get('ref')).toBe('2026-01-01')
  expect(statsCall?.search.get('trackId')).toBe(mine)
  await waitFor(() => {
    const yearEntries = calls.find(
      (call) =>
        call.path === '/api/v1/entries' && call.search.get('from') === '2026-01-01' && call.search.get('to') === '2026-12-31',
    )
    expect(yearEntries?.search.get('trackId')).toBe(mine)
  })

  const todayCell = await screen.findByRole('button', {
    name: `${formatDayLabel('2026-11-24')}, Today, 2 entries`,
  })
  todayCell.focus()
  expect(todayCell).toHaveFocus()
  expect(screen.getAllByText(`${formatDayLabel('2026-11-24')}, Today, 2 entries`).length).toBeGreaterThan(0)
  expect(screen.getByText('Less')).toBeInTheDocument()
  expect(screen.getByText('More')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Entries by day' })).toBeInTheDocument()

  const run = screen.getByRole('listitem', { name: 'Run' })
  expect(within(run).getByText('20')).toHaveClass('text-stat-number')
  expect(within(run).getByText('Today')).toBeInTheDocument()
  expect(within(run).getByText(`Last logged ${formatLastDate('2026-11-24')}`)).toBeInTheDocument()
  expect(within(run).getByText('Current streak')).toBeInTheDocument()
  expect(within(run).getByText('Longest streak')).toBeInTheDocument()
  expect(within(run).getByText('5')).toBeInTheDocument()
  expect(within(run).getByText('12')).toBeInTheDocument()
  expect(run.querySelector('[data-color="sage"]')).toHaveAttribute('style', expect.stringContaining('--yala-color-log-sage'))
  expect(run.getAttribute('style')).toContain('--yala-color-log-sage')

  const filter = screen.getByRole('listitem', { name: 'Filter changed' })
  expect(within(filter).getByText('42')).toHaveClass('text-stat-number')
  expect(within(filter).getByText('days ago')).toBeInTheDocument()
  expect(within(filter).getByText(`Last logged ${formatLastDate('2026-10-13')}`)).toBeInTheDocument()
  expect(within(filter).getByText('2 entries this year')).toBeInTheDocument()
  expect(within(filter).queryByText('Current streak')).not.toBeInTheDocument()
  expect(within(filter).queryByText('Longest streak')).not.toBeInTheDocument()

  const meds = screen.getByRole('listitem', { name: 'Meds' })
  expect(within(meds).getByText('Not logged yet')).toBeInTheDocument()
  expect(within(meds).getByText('Current streak')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Nothing logged yet' })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'Month' }))
  expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
  await waitFor(() => expect(within(screen.getByRole('listitem', { name: 'Run' })).getByText('8')).toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Previous month' })).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: `${formatDayLabel('2026-11-24')}, Today, 2 entries` })).toBeInTheDocument()
  expect(within(screen.getByRole('listitem', { name: 'Filter changed' })).getByText('1 entry this month')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'All time' }))
  expect(await screen.findByRole('heading', { name: 'All time' })).toBeInTheDocument()
  await waitFor(() => expect(within(screen.getByRole('listitem', { name: 'Run' })).getByText('30')).toBeInTheDocument())
  expect(screen.queryByRole('button', { name: /Previous/ })).not.toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: '2026' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '2025' })).toBeInTheDocument()
  expect(within(screen.getByRole('listitem', { name: 'Filter changed' })).getByText('2 entries in all')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'Month' }))
  const previous = await screen.findByRole('button', { name: 'Previous month' })
  previous.focus()
  expect(previous).toHaveFocus()
  fireEvent.click(previous)
  expect(await screen.findByRole('heading', { name: 'October 2026' })).toBeInTheDocument()
  await waitFor(() => {
    const october = calls.filter((call) => call.path === '/api/v1/stats' && call.search.get('ref') === '2026-10-01')
    expect(october.length).toBeGreaterThan(0)
  })

  fireEvent.click(screen.getByRole('button', { name: 'Track, My Track' }))
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Health' }))
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'My Track' }))
  expect(await screen.findByRole('heading', { name: 'No log types yet' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log types' })).toHaveAttribute('href', `/types/${healthId}`)
  expect(screen.queryByRole('listitem', { name: 'Run' })).not.toBeInTheDocument()
})

test('groups every track under All and keeps the period controls', async () => {
  localStorage.setItem(trackSelectionStorageKey, allTracksChoice)
  resetTrackSelectionForTests()
  const world = populatedWorld()
  world.tracks[1] = track({ id: healthId, name: 'Health', position: 1, logTypeCount: 1, entryCount: 1 })
  world.entries = [
    ...sampleEntries(),
    entry({
      id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbb1',
      trackId: healthId,
      logTypeId: '99999999-9999-7999-8999-999999999999',
      date: '2026-11-20',
    }),
  ]
  const calls = boot(world)
  renderAt('/stats')

  const mineGroup = await screen.findByRole('region', { name: 'My Track' })
  const healthGroup = screen.getByRole('region', { name: 'Health' })
  expect(within(mineGroup).getByRole('listitem', { name: 'Run' })).toBeInTheDocument()
  expect(within(healthGroup).getByRole('listitem', { name: 'Walk' })).toBeInTheDocument()
  expect(within(mineGroup).getAllByRole('listitem')).toHaveLength(1)
  expect(within(healthGroup).getAllByRole('listitem')).toHaveLength(1)
  expect(screen.queryByRole('region', { name: /total/i })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Track, All' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: '2026' })).toBeInTheDocument()
  const statsCall = calls.find((call) => call.path === '/api/v1/stats')
  expect(statsCall?.search.has('trackId')).toBe(false)
  expect(statsCall?.search.get('period')).toBe('year')
  await waitFor(() => {
    const entriesCall = calls.find((call) => call.path === '/api/v1/entries' && call.search.get('from') === '2026-01-01')
    expect(entriesCall?.search.has('trackId')).toBe(false)
  })

  fireEvent.click(screen.getByRole('radio', { name: 'Month' }))
  expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: 'All time' }))
  expect(await screen.findByRole('heading', { name: 'All time' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Previous/ })).not.toBeInTheDocument()
})

test('shows two checked tracks together and sends both ids', async () => {
  localStorage.setItem(trackSelectionStorageKey, `${mine},${healthId}`)
  resetTrackSelectionForTests()
  const world = populatedWorld()
  world.tracks[1] = track({ id: healthId, name: 'Health', position: 1, logTypeCount: 1, entryCount: 1 })
  world.entries = [
    ...sampleEntries(),
    entry({
      id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbb1',
      trackId: healthId,
      logTypeId: '99999999-9999-7999-8999-999999999999',
      date: '2026-11-20',
    }),
  ]
  const calls = boot(world)
  renderAt('/stats')

  expect(await screen.findByRole('button', { name: 'Track, 2 tracks' })).toBeInTheDocument()
  const mineGroup = await screen.findByRole('region', { name: 'My Track' })
  const healthGroup = screen.getByRole('region', { name: 'Health' })
  expect(within(mineGroup).getByRole('listitem', { name: 'Run' })).toBeInTheDocument()
  expect(within(healthGroup).getByRole('listitem', { name: 'Walk' })).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: /total/i })).not.toBeInTheDocument()
  await waitFor(() => {
    const statsCall = calls.find((call) => call.path === '/api/v1/stats')
    expect(statsCall?.search.getAll('trackId')).toEqual([mine, healthId])
    const entriesCall = calls.find((call) => call.path === '/api/v1/entries')
    expect(entriesCall?.search.getAll('trackId')).toEqual([mine, healthId])
  })
})

test('sends the local calendar day when UTC has already moved on', async () => {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  const previous = env?.TZ
  if (env) {
    env.TZ = 'Pacific/Honolulu'
  }
  vi.setSystemTime(new Date(2026, 0, 1, 20, 0, 0))
  try {
    const calls = boot(populatedWorld())
    renderAt('/stats')
    expect(await screen.findByRole('heading', { name: '2026' })).toBeInTheDocument()
    await waitFor(() => {
      const statsCall = calls.find((call) => call.path === '/api/v1/stats')
      expect(statsCall?.search.get('today')).toBe('2026-01-01')
      expect(statsCall?.search.get('ref')).toBe('2026-01-01')
      expect(statsCall?.search.get('period')).toBe('year')
    })
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-01-02')
  } finally {
    if (env) {
      if (previous === undefined) {
        delete env.TZ
      } else {
        env.TZ = previous
      }
    }
  }
})

test('points an empty track at the calendar and a track with no types at Types', async () => {
  boot({
    tracks: [track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 2, entryCount: 0 })],
    entries: [],
    failStats: false,
    failEntries: false,
  })
  const view = renderAt('/stats')

  expect(await screen.findByRole('heading', { name: 'Nothing logged yet' })).toBeInTheDocument()
  expect(screen.getByText('Log a day on the calendar. Counts, days since, and streaks will show up here.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Open the calendar' })).toHaveAttribute('href', '/')
  expect(screen.queryByText('Current streak')).not.toBeInTheDocument()
  view.unmount()

  boot({
    tracks: [track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 0, entryCount: 0 })],
    entries: [],
    failStats: false,
    failEntries: false,
  })
  renderAt('/stats')
  expect(await screen.findByRole('heading', { name: 'No log types yet' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log types' })).toHaveAttribute('href', `/types/${mine}`)
})

test('says what to do when stats cannot be loaded', async () => {
  const world = populatedWorld()
  world.failStats = true
  boot(world)
  renderAt('/stats')

  expect(await screen.findByRole('alert')).toHaveTextContent('Stats are unavailable.')
  world.failStats = false
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('listitem', { name: 'Run' })).toBeInTheDocument()
})
