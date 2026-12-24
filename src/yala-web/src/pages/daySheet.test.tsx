import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'

import type { Entry } from '../api/entriesApi.ts'
import type { LogType } from '../api/tracksApi.ts'
import { DaySheet } from './DaySheet.tsx'

const trackId = '11111111-1111-7111-8111-111111111111'
const otherTrackId = '22222222-2222-7222-8222-222222222222'

function logType(partial: Partial<LogType> & Pick<LogType, 'id' | 'name'>): LogType {
  return {
    trackId,
    color: 'sage',
    iconKind: 'none',
    iconValue: null,
    position: 0,
    trackStreaks: true,
    entryCount: 0,
    ...partial,
  }
}

function entry(partial: Partial<Entry> & Pick<Entry, 'id' | 'logTypeId'>): Entry {
  return {
    trackId,
    date: '2026-11-24',
    note: null,
    createdAt: '2026-11-24T12:00:00Z',
    updatedAt: '2026-11-24T12:00:00Z',
    rangeId: null,
    ...partial,
  }
}

function renderSheet(props: Partial<Parameters<typeof DaySheet>[0]> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DaySheet
          date="2026-11-24"
          entries={[]}
          logTypes={[]}
          tracks={[{ id: trackId, name: 'My Track', position: 0 }]}
          grouped={false}
          onClose={() => {}}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('shows a loading skeleton on the day sheet', () => {
  renderSheet({ loading: true })
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(screen.queryByText('Nothing logged this day.')).not.toBeInTheDocument()
})

test('points to log types when the day sheet has none', () => {
  renderSheet()
  expect(screen.getByRole('heading', { name: 'No log types yet' })).toBeInTheDocument()
  expect(screen.getByText('Add a log type on the Types tab, then log it here.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log types' })).toHaveAttribute(
    'href',
    `/types/${trackId}`,
  )
})

test('opens as a compact dialog with an icon close control', () => {
  renderSheet({
    logTypes: [logType({ id: 'type-run', name: 'Run' })],
  })
  const dialog = screen.getByRole('dialog')
  expect(dialog.className).toContain('lg:open:items-center')
  expect(dialog.className).not.toContain('lg:open:justify-end')
  const close = screen.getByRole('button', { name: 'Close' })
  expect(close).toHaveAttribute('aria-label', 'Close')
  expect(close.textContent).not.toContain('Close')
})

test('lists logged entries as compact rows with note and actions', () => {
  renderSheet({
    entries: [
      entry({
        id: 'entry-1',
        logTypeId: 'type-run',
        note: 'Park loop',
      }),
    ],
    logTypes: [logType({ id: 'type-run', name: 'Run', iconKind: 'emoji', iconValue: '🏃' })],
  })
  const row = screen.getByText('Park loop').closest('li')
  expect(row).not.toBeNull()
  expect(within(row as HTMLElement).getByText('Run')).toBeInTheDocument()
  expect(within(row as HTMLElement).getByRole('button', { name: 'Edit Run, Park loop' })).toBeInTheDocument()
  expect(within(row as HTMLElement).getByRole('button', { name: 'Delete Run, Park loop' })).toBeInTheDocument()
  expect(row?.className).toContain('flex-wrap')
  expect(row?.className).not.toContain('flex-col')
})

test('log type pills wrap on one line and hide the color dot when an icon is set', () => {
  renderSheet({
    logTypes: [
      logType({ id: 'type-run', name: 'Run', iconKind: 'emoji', iconValue: '🏃', color: 'sage', position: 0 }),
      logType({ id: 'type-meds', name: 'Meds', iconKind: 'text', iconValue: 'Rx', color: 'lilac', position: 1 }),
      logType({ id: 'type-rest', name: 'Rest', iconKind: 'none', iconValue: null, color: 'amber', position: 2 }),
    ],
  })
  const run = screen.getByRole('button', { name: 'Run' })
  const meds = screen.getByRole('button', { name: 'Meds' })
  const rest = screen.getByRole('button', { name: 'Rest' })

  expect(run.className).toContain('min-h-touch')
  expect(run.className).toContain('max-w-full')
  expect(run.querySelector('[data-color]')).toBeNull()
  expect(within(run).getByText('🏃')).toBeInTheDocument()

  expect(meds.querySelector('[data-color]')).toBeNull()
  expect(within(meds).getByText('Rx')).toBeInTheDocument()

  expect(rest.querySelector('[data-color="amber"]')).not.toBeNull()

  const runName = within(run).getByText('Run')
  expect(runName.className).toContain('whitespace-nowrap')
  expect(runName.className).toContain('break-words')
  expect(runName.className).toContain('max-w-full')

  const wrap = run.parentElement
  expect(wrap?.className).toContain('flex-wrap')
  expect(wrap?.className).not.toContain('grid')
})

test('grouped tracks keep compact headings above wrapping pills', () => {
  renderSheet({
    grouped: true,
    tracks: [
      { id: trackId, name: 'Body', position: 0 },
      { id: otherTrackId, name: 'Mind', position: 1 },
    ],
    logTypes: [
      logType({ id: 'type-run', name: 'Run', trackId, position: 0 }),
      logType({
        id: 'type-read',
        name: 'Read',
        trackId: otherTrackId,
        color: 'lake',
        position: 0,
      }),
    ],
  })
  expect(screen.getByRole('heading', { name: 'Body' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Mind' })).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Body' })).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Mind' })).toBeInTheDocument()
})

test('picking a type opens Until, Note, and Save and focuses the note', async () => {
  renderSheet({
    logTypes: [logType({ id: 'type-run', name: 'Run' })],
  })
  expect(screen.queryByLabelText('Until')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Run' }))
  expect(screen.getByLabelText('Until')).toBeInTheDocument()
  expect(screen.getByLabelText('Note')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  await waitFor(() => expect(screen.getByLabelText('Note')).toHaveFocus())
})
