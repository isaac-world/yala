import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { appearanceStorageKey } from '../generated/themes.ts'
import { copy } from '../copy.ts'

const mine = '11111111-1111-7111-8111-111111111111'
const healthId = '22222222-2222-7222-8222-222222222222'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

type TrackRow = {
  id: string
  name: string
  position: number
  isDefault: boolean
  logTypeCount: number
  entryCount: number
}

function stubApp(options: {
  tracks?: TrackRow[] | 'pending' | 'error'
  email?: string
}) {
  const defaultTracks = [
    {
      id: mine,
      name: 'My Track',
      position: 0,
      isDefault: true,
      logTypeCount: 1,
      entryCount: 0,
    },
    {
      id: healthId,
      name: 'Health',
      position: 1,
      isDefault: false,
      logTypeCount: 0,
      entryCount: 0,
    },
  ] satisfies TrackRow[]
  const tracks = options.tracks ?? defaultTracks

  let releaseTracks: (() => void) | undefined
  const tracksGate =
    tracks === 'pending'
      ? new Promise<void>((resolve) => {
          releaseTracks = resolve
        })
      : null

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname
      const method = init?.method ?? 'GET'
      if (path === '/api/v1/auth/status') {
        return json({
          authenticated: true,
          email: options.email ?? 'ada@example.com',
          registrationOpen: true,
        })
      }
      if (path === '/health') {
        return json({ status: 'ok' })
      }
      if (path === '/api/v1/tracks' && method === 'GET') {
        if (tracksGate) {
          await tracksGate
        }
        if (tracks === 'error') {
          return json({ message: 'Tracks are unavailable.' }, 500)
        }
        return json(tracks === 'pending' ? defaultTracks : tracks)
      }
      if (path.startsWith('/api/v1/tracks/') && path.endsWith('/log-types')) {
        return json([
          {
            id: '33333333-3333-7333-8333-333333333333',
            trackId: mine,
            name: 'Run',
            color: 'sage',
            iconKind: 'none',
            iconValue: null,
            position: 0,
            trackStreaks: true,
            entryCount: 0,
          },
        ])
      }
      if (path === '/api/v1/entries') {
        return json([])
      }
      throw new Error(`Unhandled ${method} ${path}`)
    }),
  )

  return {
    releaseTracks: () => releaseTracks?.(),
  }
}

test('account button is an avatar with initials and a named menu', async () => {
  stubApp({ email: 'ada.lovelace@example.com' })
  render(<App />)

  const account = await screen.findByRole('button', { name: copy.auth.account })
  expect(account).toHaveTextContent('AL')
  expect(account.className).toContain('hover:bg-surface-2')
  expect(account.className).toContain('active:bg-surface-3')
  expect(account.className).toContain('focus-visible:outline-accent')
  expect(account.className).toContain('min-h-touch')

  fireEvent.click(account)
  const menu = screen.getByRole('menu', { name: copy.auth.account })
  expect(within(menu).getByText('ada.lovelace@example.com')).toBeInTheDocument()
  expect(within(menu).getByRole('menuitem', { name: copy.nav.settings })).toHaveAttribute('href', '/settings')
  expect(within(menu).getByRole('menuitemradio', { name: `${copy.settings.theme}, Quiet Iris` })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  expect(within(menu).getByRole('menuitemradio', { name: `${copy.settings.theme}, Dusk Plum` })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  expect(within(menu).getByRole('menuitemradio', { name: `${copy.settings.mode}, ${copy.settings.system}` })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  expect(within(menu).getByRole('menuitem', { name: copy.auth.signOut })).toBeInTheDocument()
})

test('theme and mode choices change appearance at once and save it', async () => {
  stubApp({})
  render(<App />)

  fireEvent.click(await screen.findByRole('button', { name: copy.auth.account }))
  const menu = screen.getByRole('menu', { name: copy.auth.account })

  fireEvent.click(within(menu).getByRole('menuitemradio', { name: `${copy.settings.theme}, Dusk Plum` }))
  expect(within(menu).getByRole('menuitemradio', { name: `${copy.settings.theme}, Dusk Plum` })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  expect(document.documentElement.dataset.theme).toBe('dusk-plum')
  expect(JSON.parse(localStorage.getItem(appearanceStorageKey) ?? '{}')).toMatchObject({ theme: 'dusk-plum' })

  const light = within(menu).getByRole('menuitemradio', { name: `${copy.settings.mode}, ${copy.settings.light}` })
  fireEvent.click(light)
  expect(light).toHaveAttribute('aria-checked', 'true')
  expect(document.documentElement.dataset.mode).toBe('light')
  expect(document.documentElement.dataset.modePreference).toBe('light')
  expect(JSON.parse(localStorage.getItem(appearanceStorageKey) ?? '{}')).toMatchObject({ mode: 'light' })

  const dark = within(menu).getByRole('menuitemradio', { name: `${copy.settings.mode}, ${copy.settings.dark}` })
  fireEvent.click(dark)
  expect(dark).toHaveAttribute('aria-checked', 'true')
  expect(document.documentElement.dataset.mode).toBe('dark')
  expect(document.documentElement.dataset.modePreference).toBe('dark')
  expect(JSON.parse(localStorage.getItem(appearanceStorageKey) ?? '{}')).toMatchObject({ mode: 'dark' })

  const system = within(menu).getByRole('menuitemradio', { name: `${copy.settings.mode}, ${copy.settings.system}` })
  fireEvent.click(system)
  expect(system).toHaveAttribute('aria-checked', 'true')
  expect(document.documentElement.dataset.modePreference).toBe('system')
  expect(JSON.parse(localStorage.getItem(appearanceStorageKey) ?? '{}')).toMatchObject({ mode: 'system' })
  expect(screen.getByRole('menu', { name: copy.auth.account })).toBeInTheDocument()
})

test('track picker looks like a select and keeps All and checks', async () => {
  stubApp({})
  render(<App />)

  const picker = await screen.findByRole('button', { name: 'Track, My Track' })
  expect(picker.className).toContain('border-line')
  expect(picker.className).toContain('hover:bg-surface-2')
  expect(picker.className).toContain('min-h-touch')
  expect(picker.querySelector('[data-color]')).toBeNull()

  fireEvent.click(picker)
  const menu = screen.getByRole('menu', { name: copy.shell.track })
  const all = within(menu).getByRole('menuitemcheckbox', { name: copy.shell.all })
  const mineItem = within(menu).getByRole('menuitemcheckbox', { name: 'My Track' })
  expect(all.className).toContain('hover:bg-surface-2')
  expect(mineItem).toHaveAttribute('aria-checked', 'true')
  expect(menu.querySelector('[data-color]')).toBeNull()

  fireEvent.click(all)
  expect(screen.getByRole('button', { name: 'Track, All' })).toBeInTheDocument()
  expect(all).toHaveAttribute('aria-checked', 'true')
})

test('shows a track skeleton while tracks load', async () => {
  const pending = stubApp({ tracks: 'pending' })
  render(<App />)

  expect(await screen.findByText(copy.shell.loadingTracks)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Track,/ })).not.toBeInTheDocument()

  pending.releaseTracks()
  expect(await screen.findByRole('button', { name: 'Track, My Track' })).toBeInTheDocument()
})

test('hides the track picker when there are no tracks', async () => {
  stubApp({ tracks: [] })
  render(<App />)

  expect(await screen.findByRole('heading', { name: copy.calendar.noTracksTitle })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Track,/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: copy.auth.account })).toBeInTheDocument()
})

test('hides the track picker when tracks fail to load', async () => {
  stubApp({ tracks: 'error' })
  render(<App />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Tracks are unavailable.')
  await waitFor(() => expect(screen.queryByText(copy.shell.loadingTracks)).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: /Track,/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: copy.calendar.tryAgain })).toBeInTheDocument()
})
