import { expect, test } from 'vitest'

import {
  countEntriesByDate,
  heatFill,
  heatLevel,
  maxDayCount,
  monthDayIsos,
  yearRange,
  yearsSpanned,
  yearWeeks,
} from './heatmap.ts'

test('year range covers a leap day and stays inside the 366-day cap', () => {
  expect(yearRange(2024)).toEqual({ from: '2024-01-01', to: '2024-12-31' })
  expect(yearRange(2026)).toEqual({ from: '2026-01-01', to: '2026-12-31' })
})

test('counts every entry on a day, including several of the same type', () => {
  const counts = countEntriesByDate([
    { date: '2026-11-02' },
    { date: '2026-11-02' },
    { date: '2026-11-24' },
  ])
  expect(counts.get('2026-11-02')).toBe(2)
  expect(counts.get('2026-11-24')).toBe(1)
  expect(maxDayCount(counts)).toBe(2)
})

test('heat level is empty at zero and strongest at the peak', () => {
  expect(heatLevel(0, 8)).toBe(0)
  expect(heatLevel(1, 8)).toBe(1)
  expect(heatLevel(4, 8)).toBe(2)
  expect(heatLevel(6, 8)).toBe(3)
  expect(heatLevel(8, 8)).toBe(4)
  expect(heatFill(0, 'var(--yala-color-accent)')).toBe('var(--yala-color-surface-3)')
  expect(heatFill(4, 'var(--yala-color-accent)')).toBe('var(--yala-color-accent)')
  expect(heatFill(2, 'var(--yala-color-log-sage)')).toContain('var(--yala-color-log-sage)')
})

test('year weeks start on Monday and keep every day of the year', () => {
  const weeks = yearWeeks(2026)
  expect(weeks[0]?.[0]).toEqual({ iso: null })
  expect(weeks[0]?.[3]).toEqual({ iso: '2026-01-01' })
  const days = weeks.flatMap((week) => week).filter((cell) => cell.iso)
  expect(days).toHaveLength(365)
  expect(days[0]?.iso).toBe('2026-01-01')
  expect(days.at(-1)?.iso).toBe('2026-12-31')
  expect(yearWeeks(2024).flatMap((week) => week).filter((cell) => cell.iso)).toHaveLength(366)
})

test('all-time years run from the newest year with an entry to the oldest', () => {
  expect(yearsSpanned([{ date: '2024-06-01' }, { date: '2026-01-02' }], 2026)).toEqual([2026, 2025, 2024])
  expect(yearsSpanned([], 2026)).toEqual([2026])
  expect(monthDayIsos(2026, 2)).toHaveLength(28)
})
