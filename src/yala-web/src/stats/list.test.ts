import { expect, test } from 'vitest'

import type { StatsLogType } from '../api/statsApi.ts'
import { defaultStatsSortKey, filterStatsItems, sortStatsItems } from './list.ts'

function item(partial: Partial<StatsLogType> & Pick<StatsLogType, 'id' | 'name'>): StatsLogType {
  return {
    color: 'sage',
    iconKind: 'none',
    iconValue: null,
    trackStreaks: true,
    count: 0,
    lastDate: null,
    daysSinceLast: null,
    currentStreak: null,
    longestStreak: null,
    trackId: 'track-a',
    trackName: 'Alpha',
    ...partial,
  }
}

const rows = [
  item({
    id: '1',
    name: 'Run',
    trackId: 'mine',
    trackName: 'My Track',
    count: 8,
    lastDate: '2026-11-24',
    daysSinceLast: 0,
    currentStreak: 5,
    longestStreak: 12,
  }),
  item({
    id: '2',
    name: 'Filter changed',
    trackId: 'mine',
    trackName: 'My Track',
    trackStreaks: false,
    count: 1,
    lastDate: '2026-10-13',
    daysSinceLast: 42,
    currentStreak: null,
    longestStreak: null,
  }),
  item({
    id: '3',
    name: 'Meds',
    trackId: 'mine',
    trackName: 'My Track',
    count: 0,
    lastDate: null,
    daysSinceLast: null,
    currentStreak: 0,
    longestStreak: 0,
  }),
  item({
    id: '4',
    name: 'Walk',
    trackId: 'health',
    trackName: 'Health',
    count: 3,
    lastDate: '2026-11-20',
    daysSinceLast: 4,
    currentStreak: 1,
    longestStreak: 2,
  }),
]

test('default sort prefers track when grouped', () => {
  expect(defaultStatsSortKey(true)).toBe('track')
  expect(defaultStatsSortKey(false)).toBe('type')
})

test('filters by type or track name without caring about case', () => {
  expect(filterStatsItems(rows, '  RUN ').map((row) => row.id)).toEqual(['1'])
  expect(filterStatsItems(rows, 'health').map((row) => row.id)).toEqual(['4'])
  expect(filterStatsItems(rows, 'my track').map((row) => row.id)).toEqual(['1', '2', '3'])
  expect(filterStatsItems(rows, 'missing')).toEqual([])
  expect(filterStatsItems(rows, '   ').map((row) => row.id)).toEqual(['1', '2', '3', '4'])
})

test('sorts each column and keeps null last dates and streaks last', () => {
  expect(sortStatsItems(rows, 'type', 'asc').map((row) => row.name)).toEqual([
    'Filter changed',
    'Meds',
    'Run',
    'Walk',
  ])
  expect(sortStatsItems(rows, 'type', 'desc').map((row) => row.name)).toEqual([
    'Walk',
    'Run',
    'Meds',
    'Filter changed',
  ])
  expect(sortStatsItems(rows, 'track', 'asc').map((row) => row.id)).toEqual(['4', '2', '3', '1'])
  expect(sortStatsItems(rows, 'entries', 'desc').map((row) => row.id)).toEqual(['1', '4', '2', '3'])
  expect(sortStatsItems(rows, 'last', 'desc').map((row) => row.id)).toEqual(['1', '4', '2', '3'])
  expect(sortStatsItems(rows, 'last', 'asc').map((row) => row.id)).toEqual(['2', '4', '1', '3'])
  expect(sortStatsItems(rows, 'streak', 'desc').map((row) => row.id)).toEqual(['1', '4', '3', '2'])
  expect(sortStatsItems(rows, 'streak', 'asc').map((row) => row.id)).toEqual(['3', '4', '1', '2'])
})

test('streak sort uses longest streak as a tiebreak', () => {
  const tied = [
    item({ id: 'a', name: 'A', currentStreak: 2, longestStreak: 9 }),
    item({ id: 'b', name: 'B', currentStreak: 2, longestStreak: 4 }),
    item({ id: 'c', name: 'C', trackStreaks: false, currentStreak: null, longestStreak: null }),
  ]
  expect(sortStatsItems(tied, 'streak', 'desc').map((row) => row.id)).toEqual(['a', 'b', 'c'])
  expect(sortStatsItems(tied, 'streak', 'asc').map((row) => row.id)).toEqual(['b', 'a', 'c'])
})
