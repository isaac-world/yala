import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { motionMs } from '../generated/themes.ts'
import { useDelayedBusy } from './useDelayedBusy.ts'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

test('shows after the delay and lingers after busy ends', () => {
  const { result, rerender } = renderHook(({ busy }) => useDelayedBusy(busy), {
    initialProps: { busy: true },
  })
  expect(result.current).toBe(false)
  act(() => {
    vi.advanceTimersByTime(motionMs.delay)
  })
  expect(result.current).toBe(true)
  rerender({ busy: false })
  expect(result.current).toBe(true)
  act(() => {
    vi.advanceTimersByTime(motionMs.linger - 1)
  })
  expect(result.current).toBe(true)
  act(() => {
    vi.advanceTimersByTime(1)
  })
  expect(result.current).toBe(false)
})

test('skips the bar when busy ends before the show delay', () => {
  const { result, rerender } = renderHook(({ busy }) => useDelayedBusy(busy), {
    initialProps: { busy: true },
  })
  act(() => {
    vi.advanceTimersByTime(motionMs.delay - 10)
  })
  rerender({ busy: false })
  act(() => {
    vi.advanceTimersByTime(motionMs.delay + motionMs.linger)
  })
  expect(result.current).toBe(false)
})
