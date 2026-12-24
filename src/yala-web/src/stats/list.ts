import type { StatsLogType } from '../api/statsApi.ts'

export const statsSortKeys = ['type', 'track', 'entries', 'last', 'streak'] as const

export type StatsSortKey = (typeof statsSortKeys)[number]

export type StatsSortDirection = 'asc' | 'desc'

export function defaultStatsSortKey(grouped: boolean): StatsSortKey {
  return grouped ? 'track' : 'type'
}

export function filterStatsItems(items: readonly StatsLogType[], query: string): StatsLogType[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) {
    return [...items]
  }
  return items.filter(
    (item) =>
      item.name.toLocaleLowerCase().includes(needle) || item.trackName.toLocaleLowerCase().includes(needle),
  )
}

export function sortStatsItems(
  items: readonly StatsLogType[],
  key: StatsSortKey,
  direction: StatsSortDirection,
): StatsLogType[] {
  const dir = direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    const primary = compareByKey(a, b, key, dir)
    if (primary !== 0) {
      return primary
    }
    if (key === 'track') {
      const byType = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      if (byType !== 0) {
        return byType
      }
    }
    if (key === 'type') {
      const byTrack = a.trackName.localeCompare(b.trackName, undefined, { sensitivity: 'base' })
      if (byTrack !== 0) {
        return byTrack
      }
    }
    return a.id.localeCompare(b.id)
  })
}

function compareByKey(a: StatsLogType, b: StatsLogType, key: StatsSortKey, dir: number): number {
  switch (key) {
    case 'type':
      return dir * a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    case 'track':
      return dir * a.trackName.localeCompare(b.trackName, undefined, { sensitivity: 'base' })
    case 'entries':
      return dir * (a.count - b.count)
    case 'last':
      return compareNullLast(a.lastDate, b.lastDate, dir, (left, right) => left.localeCompare(right))
    case 'streak': {
      const aCurrent = streakValue(a)
      const bCurrent = streakValue(b)
      const byCurrent = compareNullLast(aCurrent, bCurrent, dir, (left, right) => left - right)
      if (byCurrent !== 0) {
        return byCurrent
      }
      const aLongest = streakLongest(a)
      const bLongest = streakLongest(b)
      return compareNullLast(aLongest, bLongest, dir, (left, right) => left - right)
    }
  }
}

function streakValue(item: StatsLogType): number | null {
  if (!item.trackStreaks) {
    return null
  }
  return item.currentStreak
}

function streakLongest(item: StatsLogType): number | null {
  if (!item.trackStreaks) {
    return null
  }
  return item.longestStreak
}

function compareNullLast<T>(
  a: T | null,
  b: T | null,
  dir: number,
  compare: (left: T, right: T) => number,
): number {
  if (a === null && b === null) {
    return 0
  }
  if (a === null) {
    return 1
  }
  if (b === null) {
    return -1
  }
  return dir * compare(a, b)
}
