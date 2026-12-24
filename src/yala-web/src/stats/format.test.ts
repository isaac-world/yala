import { expect, test } from 'vitest'

import {
  countLine,
  countScope,
  daysSinceSentence,
  entryUnit,
  formatDaysSince,
  formatLastDate,
  formatStreakPair,
  lastLoggedLine,
  periodHeading,
  periodRef,
  relativeAgeText,
} from './format.ts'

test('formatDaysSince says today, yesterday, or a number of days ago', () => {
  expect(formatDaysSince(null)).toEqual({ kind: 'none' })
  expect(formatDaysSince(0)).toEqual({ kind: 'word', text: 'Today' })
  expect(formatDaysSince(1)).toEqual({ kind: 'word', text: 'Yesterday' })
  expect(formatDaysSince(42)).toEqual({ kind: 'count', days: 42, unit: 'days ago' })
  expect(daysSinceSentence(null)).toBeNull()
  expect(daysSinceSentence(0)).toBe('Today')
  expect(daysSinceSentence(1)).toBe('Yesterday')
  expect(daysSinceSentence(42)).toBe('42 days ago')
  expect(relativeAgeText(null)).toBeNull()
  expect(relativeAgeText(0)).toBe('Today')
  expect(relativeAgeText(1)).toBe('Yesterday')
  expect(relativeAgeText(11)).toBe('11d ago')
})

test('formatLastDate keeps the calendar day', () => {
  expect(formatLastDate(null)).toBeNull()
  expect(formatLastDate('2026-01-01')).toBe('Jan 1, 2026')
  expect(formatLastDate('2026-10-13')).toBe('Oct 13, 2026')
  expect(formatLastDate('2026-10-13')).not.toMatch(/Dec|Sep/)
  expect(formatLastDate('not-a-date')).toBe('not-a-date')
})

test('period ref and heading follow the month, year, or all time', () => {
  expect(periodRef('month', 2026, 11)).toBe('2026-11-01')
  expect(periodRef('year', 2026, 11)).toBe('2026-01-01')
  expect(periodRef('all', 2026, 11)).toBe('2026-11-01')
  expect(periodHeading('month', 2026, 11)).toBe('November 2026')
  expect(periodHeading('year', 2026, 11)).toBe('2026')
  expect(periodHeading('all', 2026, 11)).toBe('All time')
  expect(entryUnit(1)).toBe('entry')
  expect(entryUnit(0)).toBe('entries')
  expect(countScope('month')).toBe('this month')
  expect(countScope('year')).toBe('this year')
  expect(countScope('all')).toBe('in all')
})

test('compact last logged and streak lines stay short', () => {
  expect(lastLoggedLine(null, null)).toBe('Not logged yet')
  expect(lastLoggedLine('2026-11-24', 0)).toBe('Nov 24, 2026 · Today')
  expect(lastLoggedLine('2026-10-13', 42)).toBe('Oct 13, 2026 · 42 days ago')
  expect(formatStreakPair(true, 5, 12)).toBe('5 / 12')
  expect(formatStreakPair(false, null, null)).toBe('—')
  expect(formatStreakPair(true, null, null)).toBe('—')
  expect(countLine(1)).toBe('1 entry')
  expect(countLine(2)).toBe('2 entries')
})
