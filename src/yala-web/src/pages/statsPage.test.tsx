import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { formatLastDate } from '../stats/format.ts'
import { statsLayoutStorageKey } from '../stats/layout.ts'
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

type World = {
  tracks: TrackRow[]
  failStats: boolean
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
      if (url.pathname === '/api/v1/entries' && method === 'GET') {
        const logTypeId = url.searchParams.get('logTypeId')
        if (!logTypeId) {
          return json([])
        }
        return json([
          {
            id: `entry-${logTypeId}`,
            trackId: mine,
            logTypeId,
            date: '2026-11-01',
            note: null,
            createdAt: '2026-11-01T12:00:00Z',
            updatedAt: '2026-11-01T12:00:00Z',
            rangeId: null,
          },
        ])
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

function populatedWorld(): World {
  return {
    tracks: [
      track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 3, entryCount: 9 }),
      track({ id: healthId, name: 'Health', position: 1, logTypeCount: 0, entryCount: 0 }),
    ],
    failStats: false,
  }
}

function listRow(name: string) {
  return screen.getByRole('row', { name })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 24, 12, 0, 0))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('shows counts, last logged, and hides streaks when the log type turns them off', async () => {
  const calls = boot(populatedWorld())
  renderAt('/stats')

  expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  const statsCall = calls.find((call) => call.path === '/api/v1/stats')
  expect(statsCall?.search.get('today')).toBe('2026-11-24')
  expect(statsCall?.search.get('period')).toBe('month')
  expect(statsCall?.search.get('ref')).toBe('2026-11-01')
  expect(statsCall?.search.get('trackId')).toBe(mine)

  expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByPlaceholderText('Filter types…')).toBeInTheDocument()
  expect(screen.queryByRole('columnheader', { name: /Track/ })).not.toBeInTheDocument()

  const run = listRow('Run')
  expect(within(run).getByText('8')).toHaveClass('tabular-nums')
  expect(within(run).getByText('8')).not.toHaveClass('text-stat-number')
  expect(within(run).getByText(formatLastDate('2026-11-24')!)).toBeInTheDocument()
  expect(within(run).getByText('Today')).toHaveClass('text-accent', 'font-semibold')
  expect(within(run).getByText('5 / 12')).toBeInTheDocument()
  expect(within(run).getByText('Current streak 5, longest streak 12')).toBeInTheDocument()
  expect(run.querySelector('[data-color="sage"]')).toBeNull()

  const filter = listRow('Filter changed')
  expect(within(filter).getByText('1')).toHaveClass('tabular-nums')
  expect(within(filter).queryByText('days ago')).not.toBeInTheDocument()
  expect(within(filter).getByText(formatLastDate('2026-10-13')!)).toBeInTheDocument()
  expect(within(filter).getByText('42d ago')).toBeInTheDocument()
  expect(within(filter).queryByText(/Current streak/)).not.toBeInTheDocument()
  expect(within(filter).getByText('No streak')).toBeInTheDocument()
  expect(within(filter).getByText('—')).toBeInTheDocument()
  expect(filter.querySelector('[data-color="slate"]')).toHaveAttribute('style', expect.stringContaining('--yala-color-log-slate'))
  expect(screen.queryByText('1 entry this month')).not.toBeInTheDocument()

  const meds = listRow('Meds')
  expect(within(meds).getByText('Not logged yet')).toBeInTheDocument()
  expect(within(meds).getByText('0 / 0')).toBeInTheDocument()
  expect(meds.querySelector('[data-color="amber"]')).toHaveAttribute('style', expect.stringContaining('--yala-color-log-amber'))
  expect(screen.queryByRole('heading', { name: 'Nothing logged yet' })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'Year' }))
  expect(await screen.findByRole('heading', { name: '2026' })).toBeInTheDocument()
  await waitFor(() => expect(within(listRow('Run')).getByText('20')).toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Previous year' })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'All time' }))
  expect(await screen.findByRole('heading', { name: 'All time' })).toBeInTheDocument()
  await waitFor(() => expect(within(listRow('Run')).getByText('30')).toBeInTheDocument())
  expect(screen.queryByRole('button', { name: /Previous/ })).not.toBeInTheDocument()
  expect(within(listRow('Filter changed')).getByText('2')).toBeInTheDocument()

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
  expect(screen.queryByRole('row', { name: 'Run' })).not.toBeInTheDocument()
})

test('groups every track under All with a Track column and keeps the period controls', async () => {
  localStorage.setItem(trackSelectionStorageKey, allTracksChoice)
  resetTrackSelectionForTests()
  const calls = boot(populatedWorld())
  renderAt('/stats')

  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  expect(listRow('Walk')).toBeInTheDocument()
  expect(within(listRow('Run')).getByText('My Track')).toBeInTheDocument()
  expect(within(listRow('Walk')).getByText('Health')).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: /Track/ })).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'My Track' })).not.toBeInTheDocument()
  expect(screen.queryByRole('region', { name: /total/i })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Track, All' })).toBeInTheDocument()
  const statsCall = calls.find((call) => call.path === '/api/v1/stats')
  expect(statsCall?.search.has('trackId')).toBe(false)
  expect(statsCall?.search.get('period')).toBe('month')

  fireEvent.click(screen.getByRole('radio', { name: 'Year' }))
  expect(await screen.findByRole('heading', { name: '2026' })).toBeInTheDocument()
  await waitFor(() => {
    const year = calls.filter((call) => call.path === '/api/v1/stats' && call.search.get('period') === 'year')
    expect(year.some((call) => !call.search.has('trackId'))).toBe(true)
  })
  fireEvent.click(screen.getByRole('radio', { name: 'All time' }))
  expect(await screen.findByRole('heading', { name: 'All time' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Previous/ })).not.toBeInTheDocument()
})

test('shows two checked tracks together and sends both ids', async () => {
  localStorage.setItem(trackSelectionStorageKey, `${mine},${healthId}`)
  resetTrackSelectionForTests()
  const world = populatedWorld()
  world.tracks[1] = track({ id: healthId, name: 'Health', position: 1, logTypeCount: 1, entryCount: 1 })
  const calls = boot(world)
  renderAt('/stats')

  expect(await screen.findByRole('button', { name: 'Track, 2 tracks' })).toBeInTheDocument()
  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  expect(listRow('Walk')).toBeInTheDocument()
  expect(within(listRow('Run')).getByText('My Track')).toBeInTheDocument()
  expect(within(listRow('Walk')).getByText('Health')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: /total/i })).not.toBeInTheDocument()
  await waitFor(() => {
    const statsCall = calls.find((call) => call.path === '/api/v1/stats')
    expect(statsCall?.search.getAll('trackId')).toEqual([mine, healthId])
  })
})

test('filters list and grid rows and clears an empty match', async () => {
  boot(populatedWorld())
  renderAt('/stats')

  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  const filter = screen.getByPlaceholderText('Filter types…')
  fireEvent.change(filter, { target: { value: 'med' } })
  expect(screen.getByRole('row', { name: 'Meds' })).toBeInTheDocument()
  expect(screen.queryByRole('row', { name: 'Run' })).not.toBeInTheDocument()

  fireEvent.change(filter, { target: { value: 'zzz' } })
  expect(screen.getByText('No matching log types')).toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: 'Clear filter' })[0]!)
  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  expect(filter).toHaveValue('')

  fireEvent.change(filter, { target: { value: 'Filter' } })
  fireEvent.click(screen.getByRole('button', { name: 'Grid view' }))
  expect(screen.getByRole('listitem', { name: 'Filter changed' })).toBeInTheDocument()
  expect(screen.queryByRole('listitem', { name: 'Run' })).not.toBeInTheDocument()
})

test('sorts list columns from the header buttons', async () => {
  boot(populatedWorld())
  renderAt('/stats')

  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  let rows = screen.getAllByRole('row').filter((row) => row.querySelector('th[scope="row"]'))
  expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Filter changed', 'Meds', 'Run'])

  fireEvent.click(screen.getByRole('button', { name: /^Type/ }))
  rows = screen.getAllByRole('row').filter((row) => row.querySelector('th[scope="row"]'))
  expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Run', 'Meds', 'Filter changed'])
  expect(screen.getByRole('columnheader', { name: /^Type/ })).toHaveAttribute('aria-sort', 'descending')

  fireEvent.click(screen.getByRole('button', { name: /^Entries/ }))
  rows = screen.getAllByRole('row').filter((row) => row.querySelector('th[scope="row"]'))
  expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Meds', 'Filter changed', 'Run'])

  fireEvent.click(screen.getByRole('button', { name: /^Last logged/ }))
  rows = screen.getAllByRole('row').filter((row) => row.querySelector('th[scope="row"]'))
  expect(rows.at(-1)?.getAttribute('aria-label')).toBe('Meds')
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
    expect(await screen.findByRole('heading', { name: 'January 2026' })).toBeInTheDocument()
    await waitFor(() => {
      const statsCall = calls.find((call) => call.path === '/api/v1/stats')
      expect(statsCall?.search.get('today')).toBe('2026-01-01')
      expect(statsCall?.search.get('ref')).toBe('2026-01-01')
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
    failStats: false,
  })
  const view = renderAt('/stats')

  expect(await screen.findByRole('heading', { name: 'Nothing logged yet' })).toBeInTheDocument()
  expect(screen.getByText('Log a day on the calendar. Counts, days since, and streaks will show up here.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Open the calendar' })).toHaveAttribute('href', '/')
  expect(screen.queryByText(/Current streak/)).not.toBeInTheDocument()
  view.unmount()

  boot({
    tracks: [track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 0, entryCount: 0 })],
    failStats: false,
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
  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
})

test('switches List and Grid and remembers the choice', async () => {
  boot(populatedWorld())
  const view = renderAt('/stats')

  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('aria-pressed', 'false')

  fireEvent.click(screen.getByRole('button', { name: 'Grid view' }))
  expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('aria-pressed', 'true')
  expect(localStorage.getItem(statsLayoutStorageKey)).toBe('grid')
  const run = screen.getByRole('listitem', { name: 'Run' })
  expect(within(run).getByText('8')).toHaveClass('text-stat-number', 'tabular-nums')
  expect(run.querySelector('[data-color="sage"]')).toBeNull()
  expect(within(run).getByText(`${formatLastDate('2026-11-24')} · Today · 5 / 12`)).toBeInTheDocument()
  const filter = screen.getByRole('listitem', { name: 'Filter changed' })
  expect(within(filter).getByText('42')).toHaveClass('text-stat-number', 'tabular-nums')
  expect(within(filter).getByText('42').parentElement).toContainElement(within(filter).getByText('days ago'))
  expect(within(filter).getByText(`${formatLastDate('2026-10-13')} · 1 entry`)).toBeInTheDocument()
  expect(filter.querySelector('[data-color="slate"]')).not.toBeNull()

  view.unmount()
  renderAt('/stats')
  expect(await screen.findByRole('listitem', { name: 'Run' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(screen.getByRole('listitem', { name: 'Run' })).getByText(`${formatLastDate('2026-11-24')} · Today · 5 / 12`)).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'List view' }))
  expect(localStorage.getItem(statsLayoutStorageKey)).toBe('list')
  expect(within(listRow('Run')).getByText('5 / 12')).toBeInTheDocument()
})

test('keeps List when layout storage cannot be read', async () => {
  const read = Storage.prototype.getItem
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string) {
    if (key === statsLayoutStorageKey) {
      throw new Error('denied')
    }
    return read.call(this, key)
  })
  boot(populatedWorld())
  renderAt('/stats')
  expect(await screen.findByRole('row', { name: 'Run' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
})

test('keeps track headers in Grid when several tracks are shown', async () => {
  localStorage.setItem(trackSelectionStorageKey, allTracksChoice)
  localStorage.setItem(statsLayoutStorageKey, 'grid')
  resetTrackSelectionForTests()
  boot(populatedWorld())
  renderAt('/stats')

  const mineGroup = await screen.findByRole('region', { name: 'My Track' })
  const healthGroup = screen.getByRole('region', { name: 'Health' })
  expect(within(mineGroup).getByRole('listitem', { name: 'Run' })).toBeInTheDocument()
  expect(within(healthGroup).getByRole('listitem', { name: 'Walk' })).toBeInTheDocument()
})

test('prefetches log type entries on row hover and opens a fixed-height overview', async () => {
  const calls = boot(populatedWorld())
  renderAt('/stats')

  const run = await screen.findByRole('row', { name: 'Run' })
  fireEvent.pointerEnter(run)
  await waitFor(() =>
    expect(
      calls.some((call) => call.path === '/api/v1/entries' && call.search.get('logTypeId') === runId),
    ).toBe(true),
  )

  fireEvent.click(run)
  expect(await screen.findByRole('heading', { name: 'Run' })).toBeInTheDocument()
  const dialog = screen.getByRole('dialog')
  const panel = dialog.firstElementChild
  expect(panel).toBeInstanceOf(HTMLElement)
  expect((panel as HTMLElement).className).toMatch(/80dvh/)
  expect(await screen.findByText('Count')).toBeInTheDocument()
})
