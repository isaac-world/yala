import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, test, vi } from 'vitest'

import { ApiError } from '../api/errors.ts'
import { useCreateTrack, useDeleteLogType, useLogTypes, useReorderTracks, useTracks } from './hooks.ts'

const mine = '11111111-1111-7111-8111-111111111111'
const health = '22222222-2222-7222-8222-222222222222'
const run = '33333333-3333-7333-8333-333333333333'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function track(id: string, name: string, position: number, isDefault = false) {
  return { id, name, position, isDefault, logTypeCount: 0, entryCount: 0 }
}

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrap({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

test('useTracks reads the list and useCreateTrack refreshes it', async () => {
  let tracks = [track(mine, 'My Track', 0, true)]
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push(`${method} ${String(input)}`)
      if (method === 'POST') {
        const body = JSON.parse(String(init?.body)) as { name: string }
        tracks = [...tracks, track(health, body.name, tracks.length)]
        return json(tracks[1], 201)
      }
      return json(tracks)
    }),
  )
  const { result } = renderHook(() => ({ tracks: useTracks(), create: useCreateTrack() }), { wrapper: wrapper() })

  await waitFor(() => expect(result.current.tracks.data?.map((item) => item.name)).toEqual(['My Track']))
  result.current.create.mutate('Health')
  await waitFor(() => expect(result.current.tracks.data?.map((item) => item.name)).toEqual(['My Track', 'Health']))
  expect(calls).toContain('POST /api/v1/tracks')
})

test('useReorderTracks stores the returned order', async () => {
  const tracks = [track(mine, 'My Track', 0, true), track(health, 'Health', 1)]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if ((init?.method ?? 'GET') === 'PUT') {
        expect(String(input)).toBe('/api/v1/tracks/order')
        const body = JSON.parse(String(init?.body)) as { trackIds: string[] }
        expect(body.trackIds).toEqual([health, mine])
        return json([
          { ...tracks[1], position: 0 },
          { ...tracks[0], position: 1 },
        ])
      }
      return json(tracks)
    }),
  )
  const { result } = renderHook(() => ({ tracks: useTracks(), reorder: useReorderTracks() }), { wrapper: wrapper() })

  await waitFor(() => expect(result.current.tracks.isSuccess).toBe(true))
  result.current.reorder.mutate([health, mine])
  await waitFor(() => expect(result.current.tracks.data?.map((item) => item.id)).toEqual([health, mine]))
})

test('useLogTypes loads a track and useDeleteLogType deletes one', async () => {
  const calls: string[] = []
  let logTypes = [
    {
      id: run,
      trackId: mine,
      name: 'Run',
      color: 'sage',
      iconKind: 'emoji',
      iconValue: '🏃',
      position: 0,
      trackStreaks: true,
      entryCount: 4,
    },
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const path = String(input)
      calls.push(`${method} ${path}`)
      if (method === 'DELETE') {
        logTypes = []
        return new Response(null, { status: 204 })
      }
      if (path === '/api/v1/tracks') {
        return json([track(mine, 'My Track', 0, true)])
      }
      return json(logTypes)
    }),
  )
  const { result } = renderHook(() => ({ logTypes: useLogTypes(mine), remove: useDeleteLogType() }), {
    wrapper: wrapper(),
  })

  await waitFor(() => expect(result.current.logTypes.data?.[0]?.entryCount).toBe(4))
  result.current.remove.mutate(run)
  await waitFor(() => expect(result.current.logTypes.data).toEqual([]))
  expect(calls).toContain(`DELETE /api/v1/log-types/${run}`)
})

test('useTracks surfaces an invalid payload', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json({ tracks: [] })))
  const { result } = renderHook(() => useTracks(), { wrapper: wrapper() })

  await waitFor(() => expect(result.current.isError).toBe(true))
  expect(result.current.error).toBeInstanceOf(ApiError)
})
