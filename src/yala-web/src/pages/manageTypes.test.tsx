import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { desktopQuery } from '../layout/desktop.ts'

const mine = '11111111-1111-7111-8111-111111111111'
const healthId = '22222222-2222-7222-8222-222222222222'
const runId = '33333333-3333-7333-8333-333333333333'
const medsId = '44444444-4444-7444-8444-444444444444'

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

type World = {
  tracks: TrackRow[]
  logTypes: Record<string, LogTypeRow[]>
  failTracks: boolean
  rejectCreate: boolean
  holdTracks: boolean
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function track(partial: Partial<TrackRow> & Pick<TrackRow, 'id' | 'name'>): TrackRow {
  return {
    position: 0,
    isDefault: false,
    logTypeCount: 0,
    entryCount: 0,
    ...partial,
  }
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

function boot(world: World) {
  const calls: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' && init.body ? (JSON.parse(init.body) as unknown) : null
      calls.push({ method, path, body })
      if (path === '/api/v1/auth/status') {
        return json({ authenticated: true, email: 'ada@example.com', registrationOpen: true })
      }
      if (path === '/health') {
        return json({ status: 'ok' })
      }
      if (path === '/api/v1/tracks' && method === 'GET') {
        if (world.holdTracks) {
          return new Promise(() => {})
        }
        if (world.failTracks) {
          return json({ message: 'Tracks are unavailable.' }, 500)
        }
        return json(world.tracks)
      }
      if (path === '/api/v1/tracks' && method === 'POST') {
        if (world.rejectCreate) {
          return json({ error: 'invalid_track_name', message: 'A track name must be 1 to 100 characters.' }, 422)
        }
        const name = (body as { name: string }).name
        const created = track({ id: healthId, name, position: world.tracks.length })
        world.tracks = [...world.tracks, created]
        world.logTypes[healthId] = world.logTypes[healthId] ?? []
        return json(created, 201)
      }
      if (path === '/api/v1/tracks/order' && method === 'PUT') {
        const ids = (body as { trackIds: string[] }).trackIds
        world.tracks = ids.map((id, position) => {
          const found = world.tracks.find((item) => item.id === id)
          if (!found) {
            throw new Error(`missing track ${id}`)
          }
          return { ...found, position }
        })
        return json(world.tracks)
      }
      const trackMatch = /^\/api\/v1\/tracks\/([^/]+)$/.exec(path)
      if (trackMatch && method === 'PATCH') {
        const id = trackMatch[1] ?? ''
        const patch = body as { name?: string; isDefault?: boolean }
        world.tracks = world.tracks.map((item) => {
          if (item.id === id) {
            return {
              ...item,
              name: patch.name ?? item.name,
              isDefault: patch.isDefault ?? item.isDefault,
            }
          }
          if (patch.isDefault === true) {
            return { ...item, isDefault: false }
          }
          return item
        })
        const updated = world.tracks.find((item) => item.id === id)
        return updated ? json(updated) : json({ message: 'Track not found.' }, 404)
      }
      if (trackMatch && method === 'DELETE') {
        world.tracks = world.tracks.filter((item) => item.id !== trackMatch[1])
        return new Response(null, { status: 204 })
      }
      const listMatch = /^\/api\/v1\/tracks\/([^/]+)\/log-types$/.exec(path)
      if (listMatch && method === 'GET') {
        const id = listMatch[1] ?? ''
        const list = world.logTypes[id]
        return list ? json(list) : json({ error: 'track_not_found', message: 'Track not found.' }, 404)
      }
      if (listMatch && method === 'POST') {
        const id = listMatch[1] ?? ''
        const input = body as {
          name: string
          color: string
          iconKind: LogTypeRow['iconKind']
          iconValue: string | null
          trackStreaks?: boolean
        }
        const created = logType({
          id: '55555555-5555-7555-8555-555555555555',
          trackId: id,
          name: input.name,
          color: input.color,
          iconKind: input.iconKind,
          iconValue: input.iconValue,
          trackStreaks: input.trackStreaks ?? true,
          position: (world.logTypes[id] ?? []).length,
        })
        world.logTypes[id] = [...(world.logTypes[id] ?? []), created]
        const owner = world.tracks.find((item) => item.id === id)
        if (owner) {
          owner.logTypeCount += 1
        }
        return json(created, 201)
      }
      const orderMatch = /^\/api\/v1\/tracks\/([^/]+)\/log-types\/order$/.exec(path)
      if (orderMatch && method === 'PUT') {
        const id = orderMatch[1] ?? ''
        const ids = (body as { logTypeIds: string[] }).logTypeIds
        const current = world.logTypes[id] ?? []
        world.logTypes[id] = ids.map((logTypeId, position) => {
          const found = current.find((item) => item.id === logTypeId)
          if (!found) {
            throw new Error(`missing log type ${logTypeId}`)
          }
          return { ...found, position }
        })
        return json(world.logTypes[id])
      }
      const logTypeMatch = /^\/api\/v1\/log-types\/([^/]+)$/.exec(path)
      if (logTypeMatch && method === 'PATCH') {
        const id = logTypeMatch[1] ?? ''
        const input = body as {
          name: string
          color: string
          iconKind: LogTypeRow['iconKind']
          iconValue: string | null
          trackStreaks?: boolean
        }
        for (const list of Object.values(world.logTypes)) {
          const found = list.find((item) => item.id === id)
          if (found) {
            found.name = input.name
            found.color = input.color
            found.iconKind = input.iconKind
            found.iconValue = input.iconValue
            if (typeof input.trackStreaks === 'boolean') {
              found.trackStreaks = input.trackStreaks
            }
            return json(found)
          }
        }
        return json({ message: 'Log type not found.' }, 404)
      }
      if (logTypeMatch && method === 'DELETE') {
        const id = logTypeMatch[1] ?? ''
        for (const [trackId, list] of Object.entries(world.logTypes)) {
          world.logTypes[trackId] = list.filter((item) => item.id !== id)
        }
        return new Response(null, { status: 204 })
      }
      throw new Error(`Unhandled ${method} ${path}`)
    }),
  )
  return calls
}

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
}

function worldWith(tracks: TrackRow[], logTypes: Record<string, LogTypeRow[]> = {}): World {
  return { tracks, logTypes, failTracks: false, rejectCreate: false, holdTracks: false }
}

function stubDesktop() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === desktopQuery,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
}

function openActions(name: string) {
  fireEvent.click(screen.getByRole('button', { name: `More actions for ${name}` }))
}

function chooseAction(trackOrType: string, action: string) {
  openActions(trackOrType)
  fireEvent.click(screen.getByRole('menuitem', { name: action }))
}

function saveInlineName(value: string) {
  const field = screen.getByLabelText('Name')
  fireEvent.change(field, { target: { value } })
  fireEvent.submit(field.closest('form') as HTMLFormElement)
}

test('lists tracks and hides delete and reorder when there is only one', async () => {
  boot(
    worldWith([
      track({ id: mine, name: 'My Track', isDefault: true, logTypeCount: 1, entryCount: 0 }),
    ]),
  )
  renderAt('/types')

  expect(await screen.findByRole('heading', { name: 'Tracks' })).toBeInTheDocument()
  const row = await screen.findByRole('listitem', { name: 'My Track' })
  expect(within(row).getByText('Default')).toBeInTheDocument()
  expect(within(row).getByText('1 log type · 0 entries')).toBeInTheDocument()
  expect(within(row).getByRole('link', { name: 'Log types for My Track' })).toHaveAttribute('href', `/types/${mine}`)
  expect(screen.queryByRole('button', { name: 'New type' })).not.toBeInTheDocument()
  openActions('My Track')
  expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeInTheDocument()
  expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument()
  expect(screen.queryByRole('menuitem', { name: 'Move up' })).not.toBeInTheDocument()
})

test('creates, renames, and chooses the default track', async () => {
  const world = worldWith([track({ id: mine, name: 'My Track', isDefault: true })], { [mine]: [] })
  const calls = boot(world)
  renderAt('/types')

  fireEvent.click(await screen.findByRole('button', { name: 'New track' }))
  const dialog = await screen.findByRole('dialog', { name: 'New track' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(within(dialog).getByText('A track name must be 1 to 100 characters.')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'POST')).toBe(false)

  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: '  Health  ' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

  await screen.findByRole('listitem', { name: 'Health' })
  expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ name: 'Health' })
  openActions('Health')
  const deleteTrack = screen.getByRole('menuitem', { name: 'Delete' })
  expect(deleteTrack).toBeInTheDocument()
  expect(deleteTrack.className).toContain('text-danger')
  expect(deleteTrack.className).toContain('hover:bg-danger/10')
  expect(screen.getByRole('separator')).toBeInTheDocument()
  fireEvent.keyDown(screen.getByRole('menu', { name: 'More actions for Health' }), { key: 'Escape' })

  chooseAction('Health', 'Rename')
  saveInlineName('Body')

  expect(await screen.findByRole('listitem', { name: 'Body' })).toBeInTheDocument()
  chooseAction('Body', 'Make default')
  const updated = screen.getByRole('listitem', { name: 'Body' })
  expect(await within(updated).findByText('Default')).toBeInTheDocument()
  expect(within(screen.getByRole('listitem', { name: 'My Track' })).queryByText('Default')).not.toBeInTheDocument()
})

test('cancels an inline track rename with Escape', async () => {
  const calls = boot(worldWith([track({ id: mine, name: 'My Track', isDefault: true })], { [mine]: [] }))
  renderAt('/types')

  await screen.findByRole('listitem', { name: 'My Track' })
  chooseAction('My Track', 'Rename')
  const field = screen.getByLabelText('Name')
  fireEvent.change(field, { target: { value: 'Body' } })
  fireEvent.keyDown(field, { key: 'Escape' })

  expect(await screen.findByRole('listitem', { name: 'My Track' })).toBeInTheDocument()
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  expect(calls.some((call) => call.method === 'PATCH')).toBe(false)
  await waitFor(() => expect(screen.getByRole('button', { name: 'More actions for My Track' })).toHaveFocus())
})

test('reorders tracks from a keyboard-focusable up action', async () => {
  const calls = boot(
    worldWith(
      [
        track({ id: mine, name: 'My Track', isDefault: true, position: 0 }),
        track({ id: healthId, name: 'Health', position: 1, logTypeCount: 2, entryCount: 5 }),
      ],
      { [mine]: [], [healthId]: [] },
    ),
  )
  renderAt('/types')

  await screen.findByRole('listitem', { name: 'Health' })
  openActions('My Track')
  const myMenu = screen.getByRole('menu', { name: 'More actions for My Track' })
  expect(screen.getByRole('menuitem', { name: 'Move up' })).toBeDisabled()
  screen.getByRole('menuitem', { name: 'Rename' }).focus()
  fireEvent.keyDown(myMenu, { key: 'ArrowDown' })
  expect(screen.getByRole('menuitem', { name: 'Move down' })).toHaveFocus()
  fireEvent.keyDown(myMenu, { key: 'Escape' })

  openActions('Health')
  const up = screen.getByRole('menuitem', { name: 'Move up' })
  expect(up.tagName).toBe('BUTTON')
  up.focus()
  expect(up).toHaveFocus()
  fireEvent.click(up)

  await waitFor(() => {
    const items = within(screen.getByRole('list', { name: 'Tracks' })).getAllByRole('listitem')
    expect(items[0]).toHaveAccessibleName('Health')
    expect(items[1]).toHaveAccessibleName('My Track')
  })
  expect(calls.find((call) => call.path === '/api/v1/tracks/order')?.body).toEqual({
    trackIds: [healthId, mine],
  })
})

test('confirms a track delete with log type and entry counts', async () => {
  const calls = boot(
    worldWith(
      [
        track({ id: mine, name: 'My Track', isDefault: true, position: 0 }),
        track({ id: healthId, name: 'Health', position: 1, logTypeCount: 2, entryCount: 5 }),
      ],
      { [mine]: [], [healthId]: [] },
    ),
  )
  renderAt('/types')

  await screen.findByRole('listitem', { name: 'Health' })
  chooseAction('Health', 'Delete')
  const dialog = await screen.findByRole('dialog', { name: 'Delete Health?' })
  expect(within(dialog).getByText('This deletes 2 log types and 5 entries. This cannot be undone.')).toBeInTheDocument()
  const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
  expect(cancel).toHaveFocus()
  fireEvent.click(cancel)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(calls.some((call) => call.method === 'DELETE')).toBe(false)

  chooseAction('Health', 'Delete')
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Delete Health?' })).getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Health' })).not.toBeInTheDocument())
  expect(screen.getByRole('listitem', { name: 'My Track' })).toBeInTheDocument()
})

test('shows the server message when a track cannot be created', async () => {
  const world = worldWith([track({ id: mine, name: 'My Track', isDefault: true })], { [mine]: [] })
  world.rejectCreate = true
  boot(world)
  renderAt('/types')

  fireEvent.click(await screen.findByRole('button', { name: 'New track' }))
  const dialog = await screen.findByRole('dialog', { name: 'New track' })
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Health' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('A track name must be 1 to 100 characters.')
  expect(screen.getByRole('dialog', { name: 'New track' })).toBeInTheDocument()
})

test('says what to do when the track list cannot be loaded', async () => {
  const world = worldWith([track({ id: mine, name: 'My Track', isDefault: true })], { [mine]: [] })
  world.failTracks = true
  boot(world)
  renderAt('/types')

  expect(await screen.findByRole('alert')).toHaveTextContent('Tracks are unavailable.')
  world.failTracks = false
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('listitem', { name: 'My Track' })).toBeInTheDocument()
})

test('shows a loading skeleton while tracks load', async () => {
  const world = worldWith([track({ id: mine, name: 'My Track', isDefault: true })], { [mine]: [] })
  world.holdTracks = true
  boot(world)
  renderAt('/types')

  expect(await screen.findByText('Loading')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Tracks' })).toBeInTheDocument()
})

test('shows an empty track list', async () => {
  boot(worldWith([]))
  renderAt('/types')

  expect(await screen.findByRole('heading', { name: 'No tracks yet' })).toBeInTheDocument()
  expect(screen.getByText('Create a track, then add the log types you want on it.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'New track' })).toBeInTheDocument()
})

test('lists log types with a token swatch, icon, and entry count', async () => {
  boot(
    worldWith(
      [track({ id: mine, name: 'My Track', isDefault: true })],
      {
        [mine]: [
          logType({ id: runId, name: 'Run', color: 'sage', iconKind: 'emoji', iconValue: '🏃', entryCount: 4 }),
          logType({
            id: medsId,
            name: 'Meds',
            color: 'lilac',
            iconKind: 'text',
            iconValue: 'Rx',
            position: 1,
            entryCount: 1,
          }),
        ],
      },
    ),
  )
  renderAt(`/types/${mine}`)

  expect(await screen.findByRole('heading', { name: 'My Track' })).toBeInTheDocument()
  expect(screen.getByText('Default')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tracks' })).toHaveAttribute('href', '/types')
  const run = screen.getByRole('listitem', { name: 'Run' })
  expect(within(run).getByText('Sage')).toBeInTheDocument()
  expect(within(run).getByText('4 entries')).toBeInTheDocument()
  expect(run).toHaveTextContent('🏃')
  expect(run.querySelector('[data-color="sage"]')).toHaveAttribute('style', expect.stringContaining('--yala-color-log-sage'))
  expect(run).toHaveAttribute('style', expect.stringContaining('--yala-color-log-sage'))
  expect(within(screen.getByRole('listitem', { name: 'Meds' })).getByText('1 entry')).toBeInTheDocument()
  expect(screen.getByText('Lilac')).toBeInTheDocument()
  expect(screen.getByText('Rx')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Tracks' })).not.toBeInTheDocument()
})

test('creates and edits a log type from the palette and icon choices', async () => {
  const calls = boot(
    worldWith([track({ id: mine, name: 'My Track', isDefault: true })], {
      [mine]: [logType({ id: runId, name: 'Run', color: 'sage', iconKind: 'emoji', iconValue: '🏃' })],
    }),
  )
  renderAt(`/types/${mine}`)

  fireEvent.click(await screen.findByRole('button', { name: 'New type' }))
  const dialog = await screen.findByRole('dialog', { name: 'New type' })
  expect(within(dialog).getByRole('radio', { name: 'Lilac' })).toBeChecked()
  expect(within(dialog).getByRole('radio', { name: 'Sage' })).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('radio', { name: 'Rose' }))
  fireEvent.click(within(dialog).getByRole('radio', { name: 'Letters' }))
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Walk' } })
  fireEvent.change(within(dialog).getByLabelText('Letter icon'), { target: { value: '!!' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(within(dialog).getByText('Use no icon, one emoji, or one or two letters or digits.')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'POST' && call.path.endsWith('/log-types'))).toBe(false)

  fireEvent.click(within(dialog).getByRole('radio', { name: 'Emoji' }))
  fireEvent.change(within(dialog).getByLabelText('Emoji icon'), { target: { value: '🚶' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('listitem', { name: 'Walk' })).toBeInTheDocument()
  expect(calls.find((call) => call.method === 'POST' && call.path.endsWith('/log-types'))?.body).toEqual({
    name: 'Walk',
    color: 'rose',
    iconKind: 'emoji',
    iconValue: '🚶',
    trackStreaks: true,
  })

  chooseAction('Run', 'Edit')
  const edit = await screen.findByRole('dialog', { name: 'Edit type' })
  expect(within(edit).getByRole('radio', { name: 'Sage' })).toBeChecked()
  fireEvent.change(within(edit).getByLabelText('Name'), { target: { value: 'Jog' } })
  fireEvent.click(within(edit).getByRole('radio', { name: 'Lake' }))
  fireEvent.click(within(edit).getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('listitem', { name: 'Jog' })).toBeInTheDocument()
  expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({ name: 'Jog', color: 'lake', iconKind: 'emoji' })
})

test('renames a log type inline and cancels with Escape', async () => {
  const calls = boot(
    worldWith([track({ id: mine, name: 'My Track', isDefault: true })], {
      [mine]: [logType({ id: runId, name: 'Run', color: 'sage' })],
    }),
  )
  renderAt(`/types/${mine}`)

  await screen.findByRole('listitem', { name: 'Run' })
  chooseAction('Run', 'Rename')
  const field = screen.getByLabelText('Name')
  fireEvent.change(field, { target: { value: 'Jog' } })
  fireEvent.keyDown(field, { key: 'Escape' })
  expect(await screen.findByRole('listitem', { name: 'Run' })).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'PATCH')).toBe(false)

  chooseAction('Run', 'Rename')
  saveInlineName('Jog')
  expect(await screen.findByRole('listitem', { name: 'Jog' })).toBeInTheDocument()
  expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({
    name: 'Jog',
    color: 'sage',
    iconKind: 'none',
  })
})

test('reorders log types and confirms delete with the entry count', async () => {
  const calls = boot(
    worldWith([track({ id: mine, name: 'My Track', isDefault: true })], {
      [mine]: [
        logType({ id: runId, name: 'Run', color: 'sage', entryCount: 4 }),
        logType({ id: medsId, name: 'Meds', color: 'lilac', position: 1, entryCount: 1 }),
      ],
    }),
  )
  renderAt(`/types/${mine}`)

  await screen.findByRole('listitem', { name: 'Meds' })
  openActions('Meds')
  const deleteType = screen.getByRole('menuitem', { name: 'Delete' })
  expect(deleteType.className).toContain('text-danger')
  expect(screen.getByRole('separator')).toBeInTheDocument()
  const up = screen.getByRole('menuitem', { name: 'Move up' })
  up.focus()
  expect(up).toHaveFocus()
  fireEvent.click(up)
  await waitFor(() => {
    const items = within(screen.getByRole('list', { name: 'Log types' })).getAllByRole('listitem')
    expect(items[0]).toHaveAccessibleName('Meds')
  })
  expect(calls.find((call) => call.path.endsWith('/log-types/order'))?.body).toEqual({ logTypeIds: [medsId, runId] })

  chooseAction('Run', 'Delete')
  const dialog = await screen.findByRole('dialog', { name: 'Delete Run?' })
  expect(within(dialog).getByText('This deletes 4 entries. This cannot be undone.')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Run' })).not.toBeInTheDocument())
  expect(screen.getByRole('listitem', { name: 'Meds' })).toBeInTheDocument()
})

test('saves the show streaks switch', async () => {
  const calls = boot(worldWith([track({ id: mine, name: 'My Track', isDefault: true })], { [mine]: [] }))
  renderAt(`/types/${mine}`)

  fireEvent.click(await screen.findByRole('button', { name: 'New type' }))
  const dialog = await screen.findByRole('dialog', { name: 'New type' })
  const streaks = within(dialog).getByRole('switch', { name: 'Show streaks' })
  expect(streaks).toBeChecked()
  expect(
    within(dialog).getByText('Turn off for things you only want to time since, like changing a filter.'),
  ).toBeInTheDocument()
  fireEvent.click(streaks)
  expect(streaks).not.toBeChecked()
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Filter changed' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('listitem', { name: 'Filter changed' })).toBeInTheDocument()
  expect(calls.find((call) => call.method === 'POST' && call.path.endsWith('/log-types'))?.body).toMatchObject({
    name: 'Filter changed',
    trackStreaks: false,
  })

  chooseAction('Filter changed', 'Edit')
  const edit = await screen.findByRole('dialog', { name: 'Edit type' })
  const editStreaks = within(edit).getByRole('switch', { name: 'Show streaks' })
  expect(editStreaks).not.toBeChecked()
  fireEvent.click(editStreaks)
  fireEvent.click(within(edit).getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({
      name: 'Filter changed',
      trackStreaks: true,
    }),
  )
})

test('shows an empty log type list and a missing track', async () => {
  boot(worldWith([track({ id: mine, name: 'My Track', isDefault: true })], { [mine]: [] }))
  const view = renderAt(`/types/${mine}`)

  expect(await screen.findByRole('heading', { name: 'No log types yet' })).toBeInTheDocument()
  expect(screen.getByText('Add a log type to record it on this track.')).toBeInTheDocument()
  view.unmount()

  renderAt('/types/missing')
  expect(await screen.findByRole('heading', { name: 'Track not found' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tracks' })).toHaveAttribute('href', '/types')
})

test('desktop shows tracks beside the first track and follows the URL', async () => {
  stubDesktop()
  boot(
    worldWith(
      [
        track({ id: mine, name: 'My Track', isDefault: true, position: 0 }),
        track({ id: healthId, name: 'Health', position: 1 }),
      ],
      {
        [mine]: [logType({ id: runId, name: 'Run', color: 'sage', entryCount: 4 })],
        [healthId]: [logType({ id: medsId, name: 'Meds', color: 'lilac', trackId: healthId, entryCount: 1 })],
      },
    ),
  )
  renderAt('/types')

  expect(await screen.findByRole('heading', { name: 'Tracks' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: 'My Track' })).toBeInTheDocument()
  expect(screen.getByRole('listitem', { name: 'Run' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Tracks' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log types for My Track' })).toHaveAttribute('aria-current', 'page')

  fireEvent.click(screen.getByRole('link', { name: 'Log types for Health' }))
  expect(await screen.findByRole('heading', { name: 'Health' })).toBeInTheDocument()
  expect(screen.getByRole('listitem', { name: 'Meds' })).toBeInTheDocument()
  expect(window.location.pathname).toBe(`/types/${healthId}`)
})
