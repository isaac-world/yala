import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { copy } from '../copy.ts'

const mine = '11111111-1111-7111-8111-111111111111'
const healthId = '22222222-2222-7222-8222-222222222222'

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
  failTracks: boolean
  importStatus: number
  importBody: unknown
}

function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

function track(partial: Partial<TrackRow> & Pick<TrackRow, 'id' | 'name'>): TrackRow {
  return { position: 0, isDefault: false, logTypeCount: 0, entryCount: 0, ...partial }
}

function boot(world: World) {
  const calls: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost')
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' && init.body ? (JSON.parse(init.body) as unknown) : null
      calls.push({ method, path: url.pathname, body })
      if (url.pathname === '/api/v1/auth/status') {
        return json({ authenticated: true, email: 'ada@example.com', registrationOpen: true })
      }
      if (url.pathname === '/health') {
        return json({ status: 'ok' })
      }
      if (url.pathname === '/api/v1/tracks' && method === 'GET') {
        if (world.failTracks) {
          return json({ message: 'Tracks are unavailable.' }, 500)
        }
        return json(world.tracks)
      }
      if (url.pathname === '/api/v1/export' && method === 'GET') {
        return json(
          { version: 1 },
          200,
          { 'content-disposition': 'attachment; filename="yala-export-2026-11-24.json"' },
        )
      }
      if (url.pathname === '/api/v1/import' && method === 'POST') {
        if (world.importStatus === 204) {
          return new Response(null, { status: 204 })
        }
        return json(world.importBody, world.importStatus)
      }
      throw new Error(`Unhandled ${method} ${url.pathname}`)
    }),
  )
  return calls
}

function renderSettings() {
  window.history.pushState({}, '', '/settings')
  return render(<App />)
}

afterEach(() => {
  vi.restoreAllMocks()
})

function sampleTracks(): TrackRow[] {
  return [
    track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 3, entryCount: 100 }),
    track({ id: healthId, name: 'Health', position: 1, logTypeCount: 2, entryCount: 42 }),
  ]
}

const documentBody = {
  version: 1,
  exportedAt: '2026-11-24T12:00:00+00:00',
  tracks: [{ name: 'My Track', isDefault: true, logTypes: [] }],
  entries: [],
}

function pickFile(contents: string, name = 'yala-export.json') {
  const input = screen.getByLabelText(copy.data.chooseFile)
  const file = new File([contents], name, { type: 'application/json' })
  fireEvent.change(input, { target: { files: [file] } })
}

test('asks before replacing counted data, then refreshes after import', async () => {
  const world: World = { tracks: sampleTracks(), failTracks: false, importStatus: 204, importBody: null }
  const calls = boot(world)
  renderSettings()

  expect(await screen.findByRole('heading', { name: 'Data' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Import' }))
  pickFile(JSON.stringify(documentBody))

  const dialog = await screen.findByRole('dialog', { name: 'Replace your data?' })
  expect(
    await within(dialog).findByText('2 tracks, 5 log types and 142 entries will be replaced.'),
  ).toBeInTheDocument()
  const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
  await waitFor(() => expect(cancel).toHaveFocus())
  expect(within(dialog).getByRole('button', { name: 'Replace' })).toHaveClass('bg-danger')
  fireEvent.click(cancel)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(calls.some((call) => call.path === '/api/v1/import')).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: 'Import' }))
  pickFile(JSON.stringify(documentBody))
  const again = await screen.findByRole('dialog', { name: 'Replace your data?' })
  const before = calls.filter((call) => call.method === 'GET' && call.path === '/api/v1/tracks').length
  fireEvent.click(within(again).getByRole('button', { name: 'Replace' }))

  expect(await screen.findByText(copy.data.imported)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  const posted = calls.find((call) => call.method === 'POST' && call.path === '/api/v1/import')
  expect(posted?.body).toEqual(documentBody)
  await waitFor(() => {
    const after = calls.filter((call) => call.method === 'GET' && call.path === '/api/v1/tracks').length
    expect(after).toBeGreaterThan(before)
  })
})

test('shows a 422 from the server and says nothing changed', async () => {
  const world: World = {
    tracks: sampleTracks(),
    failTracks: false,
    importStatus: 422,
    importBody: {
      errors: {
        color: ['A log type color must be a palette key.'],
        note: ['A note must be 280 characters or fewer.'],
      },
    },
  }
  const calls = boot(world)
  renderSettings()

  await screen.findByRole('heading', { name: 'Data' })
  fireEvent.click(screen.getByRole('button', { name: 'Import' }))
  pickFile(JSON.stringify({ version: 2 }))
  const dialog = await screen.findByRole('dialog', { name: 'Replace your data?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Replace' }))

  const alert = await within(dialog).findByRole('alert')
  expect(alert).toHaveTextContent('A log type color must be a palette key.')
  expect(alert).toHaveTextContent('A note must be 280 characters or fewer.')
  expect(alert).toHaveTextContent('Nothing was changed.')
  expect(screen.queryByText(copy.data.imported)).not.toBeInTheDocument()
  expect(world.tracks).toHaveLength(2)
  expect(calls.filter((call) => call.path === '/api/v1/import')).toHaveLength(1)
})

test('shows a single server message when the import is rejected', async () => {
  const world: World = {
    tracks: sampleTracks(),
    failTracks: false,
    importStatus: 422,
    importBody: { error: 'unknown_version', message: 'Yala reads export version 1.' },
  }
  boot(world)
  renderSettings()

  await screen.findByRole('heading', { name: 'Data' })
  fireEvent.click(screen.getByRole('button', { name: 'Import' }))
  pickFile(JSON.stringify({ version: 2 }))
  const dialog = await screen.findByRole('dialog', { name: 'Replace your data?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Replace' }))

  const alert = await within(dialog).findByRole('alert')
  expect(alert).toHaveTextContent('Yala reads export version 1.')
  expect(alert).toHaveTextContent('Nothing was changed.')
})

test('downloads the export file using the server file name', async () => {
  let downloadName = ''
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
    downloadName = this.download
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:yala')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const calls = boot({ tracks: sampleTracks(), failTracks: false, importStatus: 204, importBody: null })
  renderSettings()

  fireEvent.click(await screen.findByRole('button', { name: 'Export' }))
  await waitFor(() => expect(downloadName).toBe('yala-export-2026-11-24.json'))
  expect(calls.some((call) => call.method === 'GET' && call.path === '/api/v1/export')).toBe(true)
})

test('explains when tracks cannot be loaded', async () => {
  boot({ tracks: [], failTracks: true, importStatus: 204, importBody: null })
  renderSettings()

  expect(await screen.findByRole('alert')).toHaveTextContent('Tracks are unavailable.')
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument()
})
