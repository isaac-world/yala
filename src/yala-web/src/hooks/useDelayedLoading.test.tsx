import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { motionMs } from '../generated/themes.ts'
import { useDelayedLoading } from './useDelayedLoading.ts'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

test('stays false until the delay elapses while loading', () => {
  const { result, rerender } = renderHook(({ loading }) => useDelayedLoading(loading), {
    initialProps: { loading: true },
  })
  expect(result.current).toBe(false)
  act(() => {
    vi.advanceTimersByTime(motionMs.delay - 1)
  })
  expect(result.current).toBe(false)
  act(() => {
    vi.advanceTimersByTime(1)
  })
  expect(result.current).toBe(true)
  rerender({ loading: false })
  expect(result.current).toBe(false)
})

test('never shows when loading clears before the delay', () => {
  const { result, rerender } = renderHook(({ loading }) => useDelayedLoading(loading), {
    initialProps: { loading: true },
  })
  act(() => {
    vi.advanceTimersByTime(motionMs.delay - 20)
  })
  rerender({ loading: false })
  act(() => {
    vi.advanceTimersByTime(motionMs.delay)
  })
  expect(result.current).toBe(false)
})
