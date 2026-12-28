import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { addDays, inclusiveDays } from '../calendar/dates.ts'
import { wideQuery } from '../layout/desktop.ts'
import { allTracksChoice, resetTrackSelectionForTests, trackSelectionStorageKey } from '../tracks/selection.ts'

const mine = '11111111-1111-7111-8111-111111111111'
const healthId = '22222222-2222-7222-8222-222222222222'
const runId = '33333333-3333-7333-8333-333333333333'
const sleepId = '44444444-4444-7444-8444-444444444444'
const medsId = '55555555-5555-7555-8555-555555555555'
const readId = '66666666-6666-7666-8666-666666666666'
const waterId = '77777777-7777-7777-8777-777777777777'
const todayEntryId = '88888888-8888-7888-8888-888888888888'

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
  tracks: TrackRow[]
  logTypes: Record<string, LogTypeRow[]>
  entries: EntryRow[]
  failEntries: boolean
  failCreate: boolean
}

type Call = { method: string; path: string; search: string; body: unknown }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function track(partial: Partial<TrackRow> & Pick<TrackRow, 'id' | 'name'>): TrackRow {
  return { position: 0, isDefault: false, logTypeCount: 0, entryCount: 0, ...partial }
}

function logType(partial: Partial<LogTypeRow> & Pick<LogTypeRow, 'id' | 'name' | 'color'>): LogTypeRow {
  return {
    trackId: mine,
    iconKind: 'none',
    iconValue: null,
    position: 0,
    trackStreaks: true,
    entryCount: 0,
    ...partial,
  }
}

function entry(partial: Partial<EntryRow> & Pick<EntryRow, 'id' | 'logTypeId' | 'date'>): EntryRow {
  return {
    trackId: mine,
    note: null,
    createdAt: '2026-11-02T08:00:00Z',
    updatedAt: '2026-11-02T08:00:00Z',
    ...partial,
  }
}

function sampleWorld(): World {
  const types = [
    logType({ id: runId, name: 'Run', color: 'sage', iconKind: 'emoji', iconValue: '🏃', position: 0, entryCount: 2 }),
    logType({ id: sleepId, name: 'Sleep', color: 'lilac', iconKind: 'emoji', iconValue: '😴', position: 1, entryCount: 1 }),
    logType({ id: medsId, name: 'Meds', color: 'amber', iconKind: 'text', iconValue: 'Rx', position: 2, entryCount: 1 }),
    logType({ id: readId, name: 'Read', color: 'lake', position: 3, entryCount: 1 }),
    logType({ id: waterId, name: 'Water', color: 'rose', iconKind: 'emoji', iconValue: '💧', position: 4, entryCount: 1 }),
  ]
  return {
    tracks: [
      track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: types.length, entryCount: 6 }),
      track({ id: healthId, name: 'Health', position: 1, logTypeCount: 1, entryCount: 0 }),
    ],
    logTypes: {
      [mine]: types,
      [healthId]: [logType({ id: '99999999-9999-7999-8999-999999999999', trackId: healthId, name: 'Walk', color: 'olive' })],
    },
    entries: [
      entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa1', logTypeId: runId, date: '2026-11-02' }),
      entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa2', logTypeId: sleepId, date: '2026-11-02' }),
      entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa3', logTypeId: medsId, date: '2026-11-02' }),
      entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa4', logTypeId: readId, date: '2026-11-02' }),
      entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa5', logTypeId: waterId, date: '2026-11-02' }),
      entry({ id: todayEntryId, logTypeId: runId, date: '2026-11-24', note: 'easy pace', createdAt: '2026-11-24T09:00:00Z' }),
    ],
    failEntries: false,
    failCreate: false,
  }
}

function boot(world: World) {
  const calls: Call[] = []
  let sequence = 0
  let rangeSequence = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost')
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' && init.body ? (JSON.parse(init.body) as Record<string, unknown>) : null
      calls.push({ method, path: url.pathname, search: url.search, body })
      if (url.pathname === '/api/v1/auth/status') {
        return json({ authenticated: true, email: 'ada@example.com', registrationOpen: true })
      }
      if (url.pathname === '/health') {
        return json({ status: 'ok' })
      }
      if (url.pathname === '/api/v1/tracks' && method === 'GET') {
        return json(world.tracks)
      }
      const listMatch = /^\/api\/v1\/tracks\/([^/]+)\/log-types$/.exec(url.pathname)
      if (listMatch && method === 'GET') {
        return json(world.logTypes[listMatch[1] ?? ''] ?? [])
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
            (item) =>
              (trackIds.length === 0 || trackIds.includes(item.trackId)) && item.date >= from && item.date <= to,
          ),
        )
      }
      if (url.pathname === '/api/v1/entries/range' && method === 'POST') {
        if (world.failCreate) {
          return json({ message: 'Could not save the entry.' }, 500)
        }
        const logTypeId = String(body?.logTypeId ?? '')
        const start = String(body?.date ?? '')
        const end = String(body?.endDate ?? '')
        const note = typeof body?.note === 'string' ? body.note : null
        const owner = Object.values(world.logTypes)
          .flat()
          .find((item) => item.id === logTypeId)
        const created: EntryRow[] = []
        let skipped = 0
        for (const day of inclusiveDays(start, end) ?? []) {
          if (world.entries.some((item) => item.logTypeId === logTypeId && item.date === day)) {
            skipped += 1
            continue
          }
          sequence += 1
          created.push(
            entry({
              id: `bbbbbbbb-bbbb-7bbb-8bbb-${String(sequence).padStart(12, '0')}`,
              trackId: owner?.trackId ?? mine,
              logTypeId,
              date: day,
              note,
              createdAt: `2026-11-24T15:00:00.${String(sequence).padStart(3, '0')}Z`,
            }),
          )
        }
        rangeSequence += 1
        const rangeId = created.length >= 2 ? `dddddddd-dddd-7ddd-8ddd-${String(rangeSequence).padStart(12, '0')}` : null
        for (const row of created) {
          row.rangeId = rangeId
          world.entries = [...world.entries, row]
          const listed = world.tracks.find((item) => item.id === row.trackId)
          if (listed) {
            listed.entryCount += 1
          }
          if (owner) {
            owner.entryCount += 1
          }
        }
        return json(
          { rangeId, created, createdCount: created.length, skippedCount: skipped },
          created.length > 0 ? 201 : 200,
        )
      }
      if (url.pathname === '/api/v1/entries' && method === 'POST') {
        if (world.failCreate) {
          return json({ message: 'Could not save the entry.' }, 500)
        }
        sequence += 1
        const logTypeId = String(body?.logTypeId)
        const owner = Object.values(world.logTypes)
          .flat()
          .find((item) => item.id === logTypeId)
        const created = entry({
          id: `bbbbbbbb-bbbb-7bbb-8bbb-${String(sequence).padStart(12, '0')}`,
          trackId: owner?.trackId ?? mine,
          logTypeId,
          date: String(body?.date),
          note: typeof body?.note === 'string' ? body.note : null,
          createdAt: '2026-11-24T15:00:00Z',
          updatedAt: '2026-11-24T15:00:00Z',
        })
        world.entries = [...world.entries, created]
        const listed = world.tracks.find((item) => item.id === created.trackId)
        if (listed) {
          listed.entryCount += 1
        }
        if (owner) {
          owner.entryCount += 1
        }
        return json(created, 201)
      }
      const rangeDelete = /^\/api\/v1\/entries\/([^/]+)\/range$/.exec(url.pathname)
      if (rangeDelete && method === 'DELETE') {
        const id = rangeDelete[1] ?? ''
        const current = world.entries.find((item) => item.id === id)
        if (!current?.rangeId) {
          return json({ error: 'not_in_range', message: 'This entry is not in a range.' }, 422)
        }
        const rangeId = current.rangeId
        const doomed = world.entries.filter((item) => item.rangeId === rangeId)
        world.entries = world.entries.filter((item) => item.rangeId !== rangeId)
        for (const item of doomed) {
          const listed = world.tracks.find((trackRow) => trackRow.id === item.trackId)
          if (listed) {
            listed.entryCount -= 1
          }
          const logType = world.logTypes[item.trackId]?.find((type) => type.id === item.logTypeId)
          if (logType) {
            logType.entryCount -= 1
          }
        }
        return new Response(null, { status: 204 })
      }
      const entryMatch = /^\/api\/v1\/entries\/([^/]+)$/.exec(url.pathname)
      if (entryMatch && method === 'PATCH') {
        const id = entryMatch[1] ?? ''
        const current = world.entries.find((item) => item.id === id)
        if (!current || !body) {
          return json({ message: 'Entry not found.' }, 404)
        }
        if (typeof body.logTypeId === 'string' && body.logTypeId !== current.logTypeId) {
          for (const logType of Object.values(world.logTypes).flat()) {
            if (logType.id === current.logTypeId) {
              logType.entryCount -= 1
            }
            if (logType.id === body.logTypeId) {
              logType.entryCount += 1
            }
          }
          current.logTypeId = body.logTypeId
        }
        if (typeof body.date === 'string') {
          current.date = body.date
        }
        if ('note' in body) {
          current.note = typeof body.note === 'string' ? body.note : null
        }
        current.updatedAt = '2026-11-24T16:00:00Z'
        return json(current)
      }
      if (entryMatch && method === 'DELETE') {
        const id = entryMatch[1] ?? ''
        const current = world.entries.find((item) => item.id === id)
        world.entries = world.entries.filter((item) => item.id !== id)
        if (current) {
          const listed = world.tracks.find((item) => item.id === current.trackId)
          if (listed) {
            listed.entryCount -= 1
          }
          const logType = world.logTypes[current.trackId]?.find((item) => item.id === current.logTypeId)
          if (logType) {
            logType.entryCount -= 1
          }
        }
        return new Response(null, { status: 204 })
      }
      throw new Error(`Unhandled ${method} ${url.pathname}`)
    }),
  )
  return calls
}

function renderAt(path = '/') {
  window.history.pushState({}, '', path)
  return render(<App />)
}

function stubWide() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === wideQuery,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 24, 15, 0, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

test('shows a Monday-first month, marks today, and moves between months', async () => {
  const calls = boot(sampleWorld())
  renderAt()

  const grid = await screen.findByRole('grid', { name: 'November 2026' })
  expect(screen.getByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
  const headers = within(grid).getAllByRole('columnheader')
  expect(headers.map((header) => header.textContent?.trim())).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S'])
  expect(headers[0]?.querySelector('abbr')).toHaveAttribute('title', 'Monday')
  const weeks = within(grid).getAllByRole('row')
  const firstWeek = within(weeks[1]!).getAllByRole('gridcell')
  const leading = within(firstWeek[0]!).getByRole('button', { name: /October 26, 2026/ })
  expect(leading).toHaveClass('text-muted')
  expect(within(firstWeek[6]!).getByRole('button', { name: /November 1, 2026/ })).toHaveClass('text-ink')
  const today = within(grid).getByRole('button', { name: /November 24, 2026, Today/ })
  expect(today).toHaveAttribute('aria-current', 'date')
  expect(today).toHaveClass('ring-accent')
  const previous = screen.getByRole('button', { name: 'Previous month' })
  const next = screen.getByRole('button', { name: 'Next month' })
  const jumpToday = screen.getByRole('button', { name: 'Today' })
  expect(jumpToday).toBeDisabled()
  expect(previous.compareDocumentPosition(jumpToday) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(jumpToday.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(previous.querySelector('svg')).not.toBeNull()
  expect(next.querySelector('svg')).not.toBeNull()
  expect(previous).toHaveClass('text-muted', 'min-w-touch')
  expect(next).toHaveClass('text-muted', 'min-w-touch')
  await waitFor(() =>
    expect(calls.some((call) => call.search.includes('from=2026-09-28') && call.search.includes('to=2027-01-10'))).toBe(
      true,
    ),
  )

  fireEvent.click(previous)
  expect(await screen.findByRole('heading', { name: 'October 2026' })).toBeInTheDocument()
  await waitFor(() =>
    expect(calls.some((call) => call.search.includes('from=2026-08-31') && call.search.includes('to=2026-12-06'))).toBe(
      true,
    ),
  )
  expect(screen.getByRole('button', { name: 'Today' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
  expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
  expect(await screen.findByRole('heading', { name: 'December 2026' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Today' }))
  expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
})

test('swipes horizontally between months and ignores a vertical swipe', async () => {
  boot(sampleWorld())
  renderAt()

  expect(await screen.findByRole('grid', { name: 'November 2026' })).toBeInTheDocument()
  const surface = document.querySelector('[data-calendar-swipe]')
  expect(surface).not.toBeNull()
  expect(surface).toHaveClass('overflow-x-clip')

  fireEvent.touchStart(surface!, { touches: [{ clientX: 200, clientY: 120 }] })
  fireEvent.touchEnd(surface!, { changedTouches: [{ clientX: 120, clientY: 125 }] })
  expect(await screen.findByRole('heading', { name: 'December 2026' })).toBeInTheDocument()

  fireEvent.touchStart(surface!, { touches: [{ clientX: 120, clientY: 120 }] })
  fireEvent.touchEnd(surface!, { changedTouches: [{ clientX: 200, clientY: 118 }] })
  expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeInTheDocument()

  fireEvent.touchStart(surface!, { touches: [{ clientX: 160, clientY: 80 }] })
  fireEvent.touchEnd(surface!, { changedTouches: [{ clientX: 165, clientY: 200 }] })
  expect(screen.getByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
})

test('slides months in the direction of Next, Previous, swipe, and Today', async () => {
  boot(sampleWorld())
  renderAt()

  expect(await screen.findByRole('grid', { name: 'November 2026' })).toBeInTheDocument()
  const surface = document.querySelector('[data-calendar-swipe]')
  expect(surface).not.toBeNull()
  expect(surface?.querySelector('.animate-month-slide-next')).toBeNull()
  expect(surface?.querySelector('.animate-month-slide-prev')).toBeNull()
  expect(screen.getByRole('heading', { level: 1, name: 'November 2026' }).className).not.toMatch(
    /animate-month-heading-(next|prev)/,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'December 2026' })).toHaveClass(
    'animate-month-heading-next',
  )
  expect(surface?.querySelector('.animate-month-slide-next')).not.toBeNull()
  expect(surface?.querySelector('.animate-month-slide-prev')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'November 2026' })).toHaveClass(
    'animate-month-heading-prev',
  )
  expect(surface?.querySelector('.animate-month-slide-prev')).not.toBeNull()
  expect(surface?.querySelector('.animate-month-slide-next')).toBeNull()

  fireEvent.touchStart(surface!, { touches: [{ clientX: 200, clientY: 120 }] })
  fireEvent.touchEnd(surface!, { changedTouches: [{ clientX: 120, clientY: 125 }] })
  expect(await screen.findByRole('heading', { level: 1, name: 'December 2026' })).toHaveClass(
    'animate-month-heading-next',
  )
  expect(surface?.querySelector('.animate-month-slide-next')).not.toBeNull()

  fireEvent.touchStart(surface!, { touches: [{ clientX: 120, clientY: 120 }] })
  fireEvent.touchEnd(surface!, { changedTouches: [{ clientX: 200, clientY: 118 }] })
  expect(await screen.findByRole('heading', { level: 1, name: 'November 2026' })).toHaveClass(
    'animate-month-heading-prev',
  )
  expect(surface?.querySelector('.animate-month-slide-prev')).not.toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'October 2026' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Today' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'November 2026' })).toHaveClass(
    'animate-month-heading-next',
  )
  expect(surface?.querySelector('.animate-month-slide-next')).not.toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'December 2026' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Today' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'November 2026' })).toHaveClass(
    'animate-month-heading-prev',
  )
  expect(surface?.querySelector('.animate-month-slide-prev')).not.toBeNull()
})

test('shows one marker per logged log type and a compact overflow', async () => {
  boot(sampleWorld())
  renderAt()

  const day = await screen.findByRole('button', { name: /November 2, 2026, Run, Sleep, Meds, Read, Water/ })
  expect(day).toHaveTextContent('+2')
  expect(day).toHaveTextContent('🏃')
  expect(day).toHaveTextContent('😴')
  expect(day).not.toHaveTextContent('Rx')
  expect(day.querySelector('[data-color="sage"]')).toBeNull()
  expect(day.querySelector('[data-color="lilac"]')).toBeNull()
  expect(day.querySelector('[data-color="amber"]')).not.toBeNull()
  expect(day.querySelector('[data-color="lake"]')).toBeNull()
  expect(day.querySelector('[data-color="amber"]')).toHaveTextContent('')
})

test('arrow keys move across the month grid', async () => {
  boot(sampleWorld())
  renderAt()

  const today = await screen.findByRole('button', { name: /November 24, 2026, Today/ })
  today.focus()
  fireEvent.keyDown(today, { key: 'ArrowRight' })
  const next = screen.getByRole('button', { name: /November 25, 2026/ })
  expect(next).toHaveFocus()
  fireEvent.keyDown(next, { key: 'ArrowUp' })
  expect(screen.getByRole('button', { name: /November 18, 2026/ })).toHaveFocus()
  const first = screen.getByRole('button', { name: /November 1, 2026/ })
  first.focus()
  fireEvent.keyDown(first, { key: 'ArrowLeft' })
  expect(screen.getByRole('button', { name: /October 31, 2026/ })).toHaveFocus()
})

test('opens a neighbour-month day and keeps the empty month note on this month', async () => {
  const world = sampleWorld()
  world.entries = [entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa7', logTypeId: runId, date: '2026-10-31' })]
  boot(world)
  renderAt()

  expect(await screen.findByText('Nothing logged this month.')).toBeInTheDocument()
  const neighbour = screen.getByRole('button', { name: /October 31, 2026, Run/ })
  expect(neighbour).toHaveClass('text-muted')
  fireEvent.click(neighbour)
  expect(await screen.findByRole('dialog', { name: 'Saturday, October 31, 2026' })).toBeInTheDocument()
})

test('shows previous and next months side by side on a wide desktop', async () => {
  stubWide()
  const world = sampleWorld()
  world.entries = [
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa7', logTypeId: runId, date: '2026-10-15' }),
    entry({ id: todayEntryId, logTypeId: runId, date: '2026-11-24', note: 'easy pace' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa8', logTypeId: sleepId, date: '2026-12-03' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa9', logTypeId: runId, date: '2026-09-30' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaa10', logTypeId: runId, date: '2026-11-01' }),
  ]
  const calls = boot(world)
  renderAt()

  expect(await screen.findByRole('heading', { level: 1, name: 'November 2026' })).toBeInTheDocument()
  const octoberHeading = await screen.findByRole('heading', { level: 2, name: 'October 2026' })
  const novemberHeading = screen.getByRole('heading', { level: 2, name: 'November 2026' })
  const decemberHeading = screen.getByRole('heading', { level: 2, name: 'December 2026' })
  expect(octoberHeading).toHaveClass('text-body', 'text-muted')
  expect(novemberHeading).toHaveClass('text-h3', 'text-ink')
  expect(decemberHeading).toHaveClass('text-body', 'text-muted')
  const october = screen.getByRole('grid', { name: 'October 2026' })
  const november = screen.getByRole('grid', { name: 'November 2026' })
  const december = screen.getByRole('grid', { name: 'December 2026' })
  const octoberCard = october.parentElement
  const novemberCard = november.parentElement
  const decemberCard = december.parentElement
  const trio = octoberCard?.parentElement
  expect(trio).toHaveClass('items-center')
  expect(trio?.className).toContain('0.8fr')
  expect(trio?.className).toContain('1.1fr')
  expect(octoberCard).toHaveClass('border-line', 'bg-canvas')
  expect(novemberCard).toHaveClass('border-accent', 'bg-surface-1', 'ring-accent')
  expect(decemberCard).toHaveClass('border-line', 'bg-canvas')
  expect(within(october).getByRole('button', { name: /October 15, 2026, Run/ })).toHaveClass('min-h-touch', 'text-small')
  expect(within(november).getByRole('button', { name: /November 24, 2026, Today, Run/ })).toHaveClass(
    'min-h-day',
    'text-body',
  )
  expect(within(october).getAllByRole('row')).toHaveLength(7)
  expect(within(november).getAllByRole('row')).toHaveLength(7)
  expect(within(december).getAllByRole('row')).toHaveLength(7)
  const octoberLeading = within(october).getByRole('button', { name: /September 28, 2026/ })
  expect(octoberLeading).toHaveClass('text-muted')
  // Side calendars hide markers on adjacent-month days (including the center month).
  expect(within(october).getByRole('button', { name: /September 30, 2026$/ })).toHaveClass('text-muted')
  expect(within(october).getByRole('button', { name: /October 15, 2026, Run/ })).toHaveClass('text-ink')
  expect(within(november).getByRole('button', { name: /October 31, 2026/ })).toHaveClass('text-muted')
  expect(within(november).getByRole('button', { name: /November 24, 2026, Today, Run/ })).toHaveAttribute(
    'aria-current',
    'date',
  )
  expect(within(december).getByRole('button', { name: /December 3, 2026, Sleep/ })).toBeInTheDocument()
  // November 1 appears in the October side grid; a center-month entry must not mark it there.
  expect(within(october).getByRole('button', { name: /November 1, 2026$/ })).toHaveClass('text-muted')
  expect(within(november).getByRole('button', { name: /November 1, 2026, Run/ })).toHaveClass('text-ink')
  await waitFor(() =>
    expect(calls.some((call) => call.search.includes('from=2026-09-28') && call.search.includes('to=2027-01-10'))).toBe(
      true,
    ),
  )

  fireEvent.click(within(october).getByRole('button', { name: /October 15, 2026, Run/ }))
  expect(await screen.findByRole('dialog', { name: 'Thursday, October 15, 2026' })).toBeInTheDocument()
})

test('logs, edits, and deletes an entry from the day sheet', async () => {
  const calls = boot(sampleWorld())
  renderAt()

  fireEvent.click(await screen.findByRole('button', { name: 'Log today' }))
  const sheet = await screen.findByRole('dialog', { name: 'Tuesday, November 24, 2026' })
  expect(within(sheet).getByText('easy pace')).toBeInTheDocument()
  expect(within(sheet).queryByLabelText('Until')).not.toBeInTheDocument()
  expect(within(sheet).queryByLabelText('Note')).not.toBeInTheDocument()
  expect(within(sheet).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()

  fireEvent.click(within(sheet).getByRole('button', { name: 'Sleep' }))
  expect(within(sheet).getByRole('button', { name: 'Sleep' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(sheet).getByLabelText('Until')).toHaveValue('')
  fireEvent.change(within(sheet).getByLabelText('Note'), { target: { value: 'rest' } })
  expect(within(sheet).getByText('4 / 280')).toBeInTheDocument()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(within(sheet).queryByLabelText('Note')).not.toBeInTheDocument())
  expect(within(sheet).getByText('rest')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'POST' && call.path === '/api/v1/entries' && call.body && (call.body as { note?: string }).note === 'rest')).toBe(
    true,
  )
  expect(calls.some((call) => call.path === '/api/v1/entries/range')).toBe(false)

  fireEvent.click(within(sheet).getByRole('button', { name: 'Edit Run, easy pace' }))
  expect(within(sheet).queryByLabelText('Until')).not.toBeInTheDocument()
  fireEvent.change(within(sheet).getByLabelText('Note'), { target: { value: 'longer' } })
  fireEvent.change(within(sheet).getByLabelText('Date'), { target: { value: '2026-11-20' } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Sleep' }))
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(within(sheet).queryByText('easy pace')).not.toBeInTheDocument())
  expect(calls.some((call) => call.method === 'PATCH' && call.path === `/api/v1/entries/${todayEntryId}`)).toBe(true)
  const patch = calls.find((call) => call.method === 'PATCH')?.body
  expect(patch).toEqual({ date: '2026-11-20', note: 'longer', logTypeId: sleepId })

  fireEvent.click(within(sheet).getByRole('button', { name: 'Delete Sleep, rest' }))
  const confirm = await screen.findByRole('dialog', { name: 'Delete this entry?' })
  await waitFor(() => expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus())
  fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
  expect(within(sheet).getByText('rest')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'DELETE')).toBe(false)

  fireEvent.click(within(sheet).getByRole('button', { name: 'Delete Sleep, rest' }))
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Delete this entry?' })).getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(within(sheet).queryByText('rest')).not.toBeInTheDocument())
  expect(calls.some((call) => call.method === 'DELETE')).toBe(true)
})

test('keeps the note when a save fails', async () => {
  const world = sampleWorld()
  world.failCreate = true
  boot(world)
  renderAt()

  fireEvent.click(await screen.findByRole('button', { name: /November 24, 2026, Today/ }))
  const sheet = await screen.findByRole('dialog', { name: 'Tuesday, November 24, 2026' })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Run' }))
  fireEvent.change(within(sheet).getByLabelText('Note'), { target: { value: 'nope' } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(within(sheet).getByRole('alert')).toHaveTextContent('Could not save the entry.'))
  expect(within(sheet).getByLabelText('Note')).toHaveValue('nope')
  expect(within(sheet).getAllByRole('listitem')).toHaveLength(1)
})

test('shows an empty day, then closes and returns focus', async () => {
  boot(sampleWorld())
  renderAt()

  const emptyDay = await screen.findByRole('button', { name: 'Wednesday, November 25, 2026' })
  emptyDay.focus()
  fireEvent.click(emptyDay)
  const sheet = await screen.findByRole('dialog', { name: 'Wednesday, November 25, 2026' })
  expect(within(sheet).getByText('Nothing logged this day.')).toBeInTheDocument()
  expect(within(sheet).getByText('Pick a log type to add the first entry.')).toBeInTheDocument()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog', { name: 'Wednesday, November 25, 2026' })).not.toBeInTheDocument()
  expect(emptyDay).toHaveFocus()
})

test('points to log types when the track has none', async () => {
  const world = sampleWorld()
  world.logTypes[mine] = []
  boot(world)
  renderAt()

  expect(await screen.findByRole('heading', { name: 'No log types yet' })).toBeInTheDocument()
  expect(screen.getByText('Add a log type on the Types tab, then log it here.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log types' })).toHaveAttribute('href', `/types/${mine}`)
  expect(screen.queryByRole('button', { name: 'Log today' })).not.toBeInTheDocument()
})

test('switches the calendar to another track from the top bar', async () => {
  const calls = boot(sampleWorld())
  renderAt()

  expect(await screen.findByRole('button', { name: /November 2, 2026, Run/ })).toBeInTheDocument()
  const switcher = screen.getByRole('button', { name: 'Track, My Track' })
  fireEvent.click(switcher)
  const menu = screen.getByRole('menu', { name: 'Track' })
  const options = within(menu).getAllByRole('menuitemcheckbox')
  expect(options[0]).toHaveAccessibleName('All')
  expect(options[0]).toHaveAttribute('aria-checked', 'false')
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'My Track' })).toHaveAttribute('aria-checked', 'true')
  fireEvent.keyDown(menu, { key: 'Escape' })
  expect(screen.queryByRole('menu', { name: 'Track' })).not.toBeInTheDocument()
  expect(switcher).toHaveFocus()

  fireEvent.click(switcher)
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('menu', { name: 'Track' })).not.toBeInTheDocument()

  fireEvent.click(switcher)
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Health' }))
  expect(screen.getByRole('menu', { name: 'Track' })).toBeInTheDocument()
  expect(screen.getByRole('menuitemcheckbox', { name: 'Health' })).toHaveAttribute('aria-checked', 'true')
  expect(screen.getByRole('menuitemcheckbox', { name: 'My Track' })).toHaveAttribute('aria-checked', 'true')
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'My Track' }))
  expect(screen.getByRole('menuitemcheckbox', { name: 'My Track' })).toHaveAttribute('aria-checked', 'false')
  expect(await screen.findByRole('button', { name: 'Monday, November 2, 2026' })).toBeInTheDocument()
  await waitFor(() => expect(calls.some((call) => call.search.includes(`trackId=${healthId}`))).toBe(true))
  expect(screen.queryByRole('button', { name: /November 2, 2026, Run/ })).not.toBeInTheDocument()
  fireEvent.keyDown(screen.getByRole('menu', { name: 'Track' }), { key: 'Escape' })
  expect(screen.getByRole('button', { name: 'Track, Health' })).toHaveFocus()

  fireEvent.click(screen.getAllByRole('link', { name: 'Stats' })[0]!)
  expect(await screen.findByRole('heading', { name: 'Nothing logged yet' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Track, Health' })).toBeInTheDocument()
})

test('shows every track from All, grouped on the day, and remembers the choice', async () => {
  const walkId = '99999999-9999-7999-8999-999999999999'
  const world = sampleWorld()
  world.tracks = [
    track({ id: mine, name: 'My Track', isDefault: true, position: 0, logTypeCount: 2, entryCount: 2 }),
    track({ id: healthId, name: 'Health', position: 1, logTypeCount: 1, entryCount: 1 }),
  ]
  world.logTypes = {
    [mine]: [
      logType({ id: runId, name: 'Run', color: 'sage', iconKind: 'emoji', iconValue: '🏃', position: 0, entryCount: 1 }),
      logType({ id: medsId, name: 'Meds', color: 'amber', iconKind: 'text', iconValue: 'Rx', position: 1, entryCount: 1 }),
    ],
    [healthId]: [logType({ id: walkId, trackId: healthId, name: 'Walk', color: 'olive', position: 0, entryCount: 1 })],
  }
  world.entries = [
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa1', logTypeId: runId, date: '2026-11-02' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa3', logTypeId: medsId, date: '2026-11-02' }),
    entry({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa6', trackId: healthId, logTypeId: walkId, date: '2026-11-02' }),
  ]
  const calls = boot(world)
  renderAt()

  expect(await screen.findByRole('button', { name: /November 2, 2026, Run, Meds$/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Track, My Track' }))
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'All' }))

  const day = await screen.findByRole('button', { name: /November 2, 2026, Run, Meds, Walk/ })
  expect(day).toHaveTextContent('🏃')
  expect(day).not.toHaveTextContent('Rx')
  expect(day.querySelector('[data-color="amber"]')).not.toBeNull()
  expect(day.querySelector('[data-color="olive"]')).not.toBeNull()
  expect(day.querySelector('[data-color="sage"]')).toBeNull()
  await waitFor(() =>
    expect(
      calls.some(
        (call) =>
          call.method === 'GET' &&
          call.path === '/api/v1/entries' &&
          call.search.includes('from=2026-09-28') &&
          !call.search.includes('trackId='),
      ),
    ).toBe(true),
  )
  expect(localStorage.getItem(trackSelectionStorageKey)).toBe(allTracksChoice)

  fireEvent.click(day)
  const sheet = await screen.findByRole('dialog', { name: 'Monday, November 2, 2026' })
  expect(within(sheet).getAllByRole('heading', { name: 'My Track' }).length).toBeGreaterThan(0)
  expect(within(sheet).getAllByRole('heading', { name: 'Health' }).length).toBeGreaterThan(0)
  const healthTypes = within(sheet).getByRole('group', { name: 'Health' })
  expect(within(healthTypes).getByRole('button', { name: 'Walk' })).toBeInTheDocument()
  expect(within(sheet).getByRole('group', { name: 'My Track' })).toBeInTheDocument()

  fireEvent.click(within(sheet).getByRole('button', { name: 'Edit Run' }))
  expect(within(sheet).queryByRole('button', { name: 'Walk' })).not.toBeInTheDocument()
  expect(within(sheet).getByRole('button', { name: 'Meds' })).toBeInTheDocument()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }))

  fireEvent.click(within(within(sheet).getByRole('group', { name: 'Health' })).getByRole('button', { name: 'Walk' }))
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(calls.some((call) => call.method === 'POST' && (call.body as { logTypeId?: string }).logTypeId === walkId)).toBe(
      true,
    ),
  )
})

test('opens All from this browser, and a deleted track falls back to the default', async () => {
  localStorage.setItem(trackSelectionStorageKey, allTracksChoice)
  resetTrackSelectionForTests()
  const calls = boot(sampleWorld())
  const view = renderAt()
  expect(await screen.findByRole('button', { name: 'Track, All' })).toBeInTheDocument()
  await waitFor(() =>
    expect(
      calls.some((call) => call.path === '/api/v1/entries' && call.search.includes('from=2026-09-28') && !call.search.includes('trackId=')),
    ).toBe(true),
  )
  view.unmount()

  localStorage.setItem(trackSelectionStorageKey, 'deleted-track')
  resetTrackSelectionForTests()
  const next = boot(sampleWorld())
  renderAt()
  expect(await screen.findByRole('button', { name: 'Track, My Track' })).toBeInTheDocument()
  await waitFor(() => expect(next.some((call) => call.search.includes(`trackId=${mine}`))).toBe(true))
})

test('shows All when the account has one track', async () => {
  const world = sampleWorld()
  world.tracks = [track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 5, entryCount: 6 })]
  boot(world)
  renderAt()

  fireEvent.click(await screen.findByRole('button', { name: 'Track, My Track' }))
  const menu = screen.getByRole('menu', { name: 'Track' })
  expect(within(menu).getAllByRole('menuitemcheckbox').map((item) => item.textContent)).toEqual(['All', 'My Track'])
})

test('explains when the month cannot be loaded', async () => {
  const world = sampleWorld()
  world.failEntries = true
  boot(world)
  renderAt()

  expect(await screen.findByRole('alert')).toHaveTextContent('Entries are unavailable.')
  world.failEntries = false
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('button', { name: 'Log today' })).toBeInTheDocument()
})

test('checks two of five tracks, remembers them, and falls back to All', async () => {
  const ids = [
    'a1111111-1111-7111-8111-111111111111',
    'b2222222-2222-7222-8222-222222222222',
    'c3333333-3333-7333-8333-333333333333',
    'd4444444-4444-7444-8444-444444444444',
    'e5555555-5555-7555-8555-555555555555',
  ]
  const names = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon']
  const world = sampleWorld()
  world.tracks = names.map((name, index) =>
    track({
      id: ids[index] ?? '',
      name,
      position: index,
      isDefault: index === 0,
      logTypeCount: 1,
      entryCount: 1,
    }),
  )
  world.logTypes = {}
  world.entries = names.map((name, index) => {
    const trackId = ids[index] ?? ''
    const logTypeId = `f3333333-3333-7333-8333-${String(index + 1).padStart(12, '0')}`
    world.logTypes[trackId] = [logType({ id: logTypeId, trackId, name, color: 'sage', position: 0, entryCount: 1 })]
    return entry({
      id: `f6666666-6666-7666-8666-${String(index + 1).padStart(12, '0')}`,
      trackId,
      logTypeId,
      date: '2026-11-02',
    })
  })
  const calls = boot(world)
  renderAt()

  expect(await screen.findByRole('button', { name: /November 2, 2026, Alpha$/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Track, Alpha' }))
  const menu = screen.getByRole('menu', { name: 'Track' })
  await waitFor(() => expect(within(menu).getByRole('menuitemcheckbox', { name: 'Alpha' })).toHaveFocus())
  fireEvent.keyDown(menu, { key: 'ArrowDown' })
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'Beta' })).toHaveFocus()
  fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: 'Beta' }))

  expect(screen.getByRole('button', { name: 'Track, 2 tracks' })).toBeInTheDocument()
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'All' })).toHaveAttribute('aria-checked', 'false')
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'Alpha' })).toHaveAttribute('aria-checked', 'true')
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'Beta' })).toHaveAttribute('aria-checked', 'true')
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'Gamma' })).toHaveAttribute('aria-checked', 'false')
  expect(await screen.findByRole('button', { name: /November 2, 2026, Alpha, Beta$/ })).toBeInTheDocument()
  await waitFor(() =>
    expect(
      calls.some((call) => {
        const params = new URLSearchParams(call.search)
        return call.path === '/api/v1/entries' && params.getAll('trackId').join(',') === `${ids[0]},${ids[1]}`
      }),
    ).toBe(true),
  )
  expect(localStorage.getItem(trackSelectionStorageKey)).toBe(`${ids[0]},${ids[1]}`)

  fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: 'Alpha' }))
  expect(screen.getByRole('button', { name: 'Track, Beta' })).toBeInTheDocument()
  fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: 'Beta' }))
  expect(screen.getByRole('button', { name: 'Track, All' })).toBeInTheDocument()
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'All' })).toHaveAttribute('aria-checked', 'true')
  expect(within(menu).getByRole('menuitemcheckbox', { name: 'Beta' })).toHaveAttribute('aria-checked', 'false')
  expect(await screen.findByRole('button', { name: /November 2, 2026, Alpha, Beta, Gamma, Delta, Epsilon$/ })).toBeInTheDocument()
  expect(localStorage.getItem(trackSelectionStorageKey)).toBe(allTracksChoice)
})

test('drops a deleted track from a remembered pair', async () => {
  localStorage.setItem(trackSelectionStorageKey, `${mine},missing-track`)
  resetTrackSelectionForTests()
  const calls = boot(sampleWorld())
  renderAt()

  expect(await screen.findByRole('button', { name: 'Track, My Track' })).toBeInTheDocument()
  await waitFor(() =>
    expect(
      calls.some(
        (call) =>
          call.path === '/api/v1/entries' && call.search.includes(`trackId=${mine}`) && !call.search.includes('missing-track'),
      ),
    ).toBe(true),
  )
})

test('shows the inclusive day count and refuses an Until that cannot be saved', async () => {
  const calls = boot(sampleWorld())
  renderAt()

  fireEvent.click(await screen.findByRole('button', { name: 'Log today' }))
  const sheet = await screen.findByRole('dialog', { name: 'Tuesday, November 24, 2026' })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Sleep' }))
  fireEvent.change(within(sheet).getByLabelText('Until'), { target: { value: '2026-11-23' } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  expect(within(sheet).getByText('Until has to be this day or later.')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'POST')).toBe(false)

  fireEvent.change(within(sheet).getByLabelText('Until'), { target: { value: addDays('2026-11-24', 366) } })
  expect(within(sheet).getByText('367 days')).toBeInTheDocument()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  expect(within(sheet).getByText('A range can be at most 366 days.')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'POST')).toBe(false)

  fireEvent.change(within(sheet).getByLabelText('Until'), { target: { value: '2026-11-26' } })
  expect(within(sheet).getByText('3 days')).toBeInTheDocument()
})

test('logs a range, reports skipped days, and can delete one day or the whole range', async () => {
  const rangeId = 'cccccccc-cccc-7ccc-8ccc-cccccccccccc'
  const world = sampleWorld()
  world.entries = [
    entry({
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa1',
      logTypeId: runId,
      date: '2026-11-20',
      note: 'vacation',
      rangeId,
    }),
    entry({
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa2',
      logTypeId: runId,
      date: '2026-11-24',
      note: 'vacation',
      rangeId,
    }),
    entry({
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa3',
      logTypeId: runId,
      date: '2026-12-02',
      note: 'vacation',
      rangeId,
    }),
  ]
  const calls = boot(world)
  renderAt()

  fireEvent.click(await screen.findByRole('button', { name: /November 24, 2026, Today, Run/ }))
  const sheet = await screen.findByRole('dialog', { name: 'Tuesday, November 24, 2026' })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Sleep' }))
  fireEvent.change(within(sheet).getByLabelText('Note'), { target: { value: 'rest' } })
  fireEvent.change(within(sheet).getByLabelText('Until'), { target: { value: '2026-11-26' } })
  expect(within(sheet).getByText('3 days')).toBeInTheDocument()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(within(sheet).queryByLabelText('Note')).not.toBeInTheDocument())
  const rangePost = calls.find((call) => call.method === 'POST' && call.path === '/api/v1/entries/range')
  expect(rangePost?.body).toEqual({ logTypeId: sleepId, date: '2026-11-24', endDate: '2026-11-26', note: 'rest' })
  expect(calls.some((call) => call.method === 'POST' && call.path === '/api/v1/entries')).toBe(false)

  fireEvent.click(within(sheet).getByRole('button', { name: 'Run' }))
  fireEvent.change(within(sheet).getByLabelText('Until'), { target: { value: '2026-11-26' } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  expect(await within(sheet).findByRole('status')).toHaveTextContent(
    'Saved 2 days. Skipped 1 day that already had this log type.',
  )
  expect(await screen.findByRole('button', { name: /November 25, 2026, Run/ })).toBeInTheDocument()

  fireEvent.click(within(sheet).getByRole('button', { name: 'Delete Run, vacation' }))
  const confirm = await screen.findByRole('dialog', { name: 'Delete this entry?' })
  await waitFor(() => expect(within(confirm).getByRole('button', { name: 'All 3 days' })).toBeInTheDocument())
  expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus()
  expect(within(confirm).getByRole('button', { name: 'This day only' })).toBeInTheDocument()

  fireEvent.click(within(confirm).getByRole('button', { name: 'This day only' }))
  await waitFor(() => expect(within(sheet).queryByText('vacation')).not.toBeInTheDocument())
  expect(calls.some((call) => call.method === 'DELETE' && call.path === '/api/v1/entries/aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa2')).toBe(
    true,
  )
  expect(calls.some((call) => call.path.endsWith('/range') && call.method === 'DELETE')).toBe(false)
  expect(screen.getByRole('button', { name: /November 20, 2026, Run/ })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /November 20, 2026, Run/ }))
  const earlier = await screen.findByRole('dialog', { name: 'Friday, November 20, 2026' })
  fireEvent.click(within(earlier).getByRole('button', { name: 'Delete Run, vacation' }))
  const again = await screen.findByRole('dialog', { name: 'Delete this entry?' })
  await waitFor(() => expect(within(again).getByRole('button', { name: 'All 2 days' })).toBeInTheDocument())
  fireEvent.click(within(again).getByRole('button', { name: 'All 2 days' }))
  await waitFor(() => expect(within(earlier).queryByText('vacation')).not.toBeInTheDocument())
  expect(
    calls.some((call) => call.method === 'DELETE' && call.path === '/api/v1/entries/aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaa1/range'),
  ).toBe(true)
  expect(screen.queryByRole('button', { name: /November 20, 2026, Run/ })).not.toBeInTheDocument()
})
