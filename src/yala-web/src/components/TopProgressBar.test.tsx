import { notifyManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { motionMs } from '../generated/themes.ts'
import { TopProgressBar } from './TopProgressBar.tsx'

notifyManager.setScheduler((callback) => {
  callback()
})

function wrapper(client: QueryClient) {
  return function Wrap({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

function HeldQuery({ queryKey }: { queryKey: readonly unknown[] }) {
  useQuery({
    queryKey,
    queryFn: () => new Promise(() => {}),
  })
  return null
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

test('ignores the health query for the top progress bar', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <>
      <TopProgressBar />
      <HeldQuery queryKey={['health']} />
    </>,
    { wrapper: wrapper(client) },
  )

  act(() => {
    vi.advanceTimersByTime(motionMs.delay + motionMs.linger)
  })
  expect(view.container.querySelector('.bg-accent')).toBeNull()
})

test('shows a delayed accent bar for non-health fetches', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <>
      <TopProgressBar />
      <HeldQuery queryKey={['entries', 'track-a', '2026-01-01', '2026-01-31']} />
    </>,
    { wrapper: wrapper(client) },
  )

  expect(view.container.querySelector('.bg-accent')).toBeNull()
  act(() => {
    vi.advanceTimersByTime(motionMs.delay)
  })
  expect(view.container.querySelector('.bg-accent')).not.toBeNull()
  expect(view.container.querySelector('[aria-hidden="true"]')).not.toBeNull()
})
