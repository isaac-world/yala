import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, test } from 'vitest'

import { keepPreviousDataForScope } from './keepScopeData.ts'

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrap({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

test('keeps previous data when the track scope matches and drops it when the scope changes', async () => {
  let resolve: (value: { scope: string; period: string }) => void = () => {}
  const { result, rerender } = renderHook(
    ({ scope, period }: { scope: string; period: string }) =>
      useQuery({
        queryKey: ['stats', scope, period],
        queryFn: () =>
          new Promise<{ scope: string; period: string }>((done) => {
            resolve = done
          }),
        placeholderData: keepPreviousDataForScope(scope),
      }),
    { wrapper: wrapper(), initialProps: { scope: 'track-a', period: '2026-01' } },
  )

  expect(result.current.isLoading).toBe(true)
  resolve({ scope: 'track-a', period: '2026-01' })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))

  rerender({ scope: 'track-a', period: '2026-02' })
  await waitFor(() => expect(result.current.isPlaceholderData).toBe(true))
  expect(result.current.isLoading).toBe(false)
  expect(result.current.data).toEqual({ scope: 'track-a', period: '2026-01' })

  resolve({ scope: 'track-a', period: '2026-02' })
  await waitFor(() => expect(result.current.isPlaceholderData).toBe(false))
  expect(result.current.data).toEqual({ scope: 'track-a', period: '2026-02' })

  rerender({ scope: 'track-b', period: '2026-02' })
  await waitFor(() => expect(result.current.isLoading).toBe(true))
  expect(result.current.isPlaceholderData).toBe(false)
  expect(result.current.data).toBeUndefined()
})
