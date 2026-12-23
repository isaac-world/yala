import { afterEach, expect, test, vi } from 'vitest'

import { readStatsLayout, statsLayoutStorageKey, writeStatsLayout } from './layout.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

test('readStatsLayout defaults to list and accepts grid', () => {
  expect(readStatsLayout()).toBe('list')
  localStorage.setItem(statsLayoutStorageKey, 'grid')
  expect(readStatsLayout()).toBe('grid')
  localStorage.setItem(statsLayoutStorageKey, 'cards')
  expect(readStatsLayout()).toBe('list')
})

test('writeStatsLayout stores the choice', () => {
  writeStatsLayout('grid')
  expect(localStorage.getItem(statsLayoutStorageKey)).toBe('grid')
  writeStatsLayout('list')
  expect(localStorage.getItem(statsLayoutStorageKey)).toBe('list')
})

test('storage errors fall back to list and do not throw', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('denied')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('denied')
  })
  expect(readStatsLayout()).toBe('list')
  expect(() => writeStatsLayout('grid')).not.toThrow()
})
