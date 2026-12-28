import { expect, test } from 'vitest'

import {
  entriesWithGaps,
  filterEntriesByPeriod,
  formatGapLabel,
  formatGapStat,
  periodBounds,
  summarizeGaps,
  type GapSourceEntry,
} from './gaps.ts'

function entry(partial: Partial<GapSourceEntry> & Pick<GapSourceEntry, 'id' | 'date'>): GapSourceEntry {
  return {
    note: null,
    createdAt: `${partial.date}T12:00:00Z`,
    ...partial,
  }
}

test('periodBounds covers month, year, and all time', () => {
  expect(periodBounds('month', 2026, 11)).toEqual({ start: '2026-11-01', end: '2026-11-30' })
  expect(periodBounds('year', 2024, 6)).toEqual({ start: '2024-01-01', end: '2024-12-31' })
  expect(periodBounds('all', 2026, 11)).toEqual({ start: null, end: null })
})

test('entriesWithGaps lists newest first with calendar-day gaps', () => {
  const listed = entriesWithGaps([
    entry({ id: 'c', date: '2026-11-24', note: 'latest' }),
    entry({ id: 'a', date: '2026-11-01', note: 'first' }),
    entry({ id: 'b', date: '2026-11-15', createdAt: '2026-11-15T10:00:00Z' }),
    entry({ id: 'b2', date: '2026-11-15', createdAt: '2026-11-15T18:00:00Z', note: 'same day' }),
  ])
  expect(listed.map((item) => item.id)).toEqual(['c', 'b2', 'b', 'a'])
  expect(listed[0]?.daysSincePrevious).toBe(9)
  expect(listed[1]?.daysSincePrevious).toBe(0)
  expect(listed[2]?.daysSincePrevious).toBe(14)
  expect(listed[3]?.daysSincePrevious).toBeNull()
})

test('filterEntriesByPeriod keeps cross-period gaps on the oldest visible entry', () => {
  const listed = entriesWithGaps([
    entry({ id: 'oct', date: '2026-10-13' }),
    entry({ id: 'nov', date: '2026-11-01' }),
    entry({ id: 'later', date: '2026-11-20' }),
  ])
  const november = filterEntriesByPeriod(listed, periodBounds('month', 2026, 11))
  expect(november.map((item) => item.id)).toEqual(['later', 'nov'])
  expect(november[1]?.daysSincePrevious).toBe(19)
  expect(summarizeGaps(november)).toEqual({
    count: 2,
    average: 19,
    shortest: 19,
    longest: 19,
  })
})

test('summarizeGaps handles empty and single-entry scopes', () => {
  expect(summarizeGaps([])).toEqual({ count: 0, average: null, shortest: null, longest: null })
  const alone = entriesWithGaps([entry({ id: 'only', date: '2026-11-01' })])
  expect(summarizeGaps(alone)).toEqual({ count: 1, average: null, shortest: null, longest: null })
  const withPrior = filterEntriesByPeriod(
    entriesWithGaps([entry({ id: 'prior', date: '2026-10-01' }), entry({ id: 'only', date: '2026-11-01' })]),
    periodBounds('month', 2026, 11),
  )
  expect(summarizeGaps(withPrior)).toEqual({ count: 1, average: 31, shortest: 31, longest: 31 })
})

test('gap labels and summary formatting stay compact', () => {
  expect(formatGapLabel(null)).toBe('First entry')
  expect(formatGapLabel(0)).toBe('0d')
  expect(formatGapLabel(14)).toBe('+14d')
  expect(formatGapStat(null)).toBe('—')
  expect(formatGapStat(7)).toBe('7d')
  expect(formatGapStat(7.5)).toBe('7.5d')
})
