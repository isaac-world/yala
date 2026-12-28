import { inclusiveDayCount, monthRange } from '../calendar/dates.ts'
import type { StatsPeriod } from '../api/statsApi.ts'
import { copy } from '../copy.ts'

export type GapSourceEntry = {
  id: string
  date: string
  note: string | null
  createdAt: string
}

export type EntryWithGap = GapSourceEntry & {
  /** Calendar days since the previous entry of this type. Null for the earliest entry overall. */
  daysSincePrevious: number | null
}

export type GapSummary = {
  count: number
  average: number | null
  shortest: number | null
  longest: number | null
}

export type PeriodBounds = {
  start: string | null
  end: string | null
}

export function periodBounds(period: StatsPeriod, year: number, month: number): PeriodBounds {
  if (period === 'all') {
    return { start: null, end: null }
  }
  if (period === 'year') {
    return {
      start: `${String(year).padStart(4, '0')}-01-01`,
      end: `${String(year).padStart(4, '0')}-12-31`,
    }
  }
  const range = monthRange(year, month)
  return { start: range.from, end: range.to }
}

function compareGapEntries(left: GapSourceEntry, right: GapSourceEntry): number {
  if (left.date !== right.date) {
    return left.date < right.date ? -1 : 1
  }
  if (left.createdAt !== right.createdAt) {
    return left.createdAt < right.createdAt ? -1 : 1
  }
  return left.id < right.id ? -1 : 1
}

/** Assign days-since-previous from the full history, then return newest-first. */
export function entriesWithGaps(entries: readonly GapSourceEntry[]): EntryWithGap[] {
  const oldestFirst = entries.slice().sort(compareGapEntries)
  const withGaps: EntryWithGap[] = oldestFirst.map((entry, index) => {
    if (index === 0) {
      return { ...entry, daysSincePrevious: null }
    }
    const previous = oldestFirst[index - 1]!
    const days = inclusiveDayCount(previous.date, entry.date)
    return {
      ...entry,
      daysSincePrevious: days == null ? null : Math.max(0, days - 1),
    }
  })
  return withGaps.reverse()
}

export function filterEntriesByPeriod(
  entries: readonly EntryWithGap[],
  bounds: PeriodBounds,
): EntryWithGap[] {
  if (bounds.start == null || bounds.end == null) {
    return [...entries]
  }
  return entries.filter((entry) => entry.date >= bounds.start! && entry.date <= bounds.end!)
}

export function summarizeGaps(entries: readonly EntryWithGap[]): GapSummary {
  const gaps = entries
    .map((entry) => entry.daysSincePrevious)
    .filter((days): days is number => days !== null)
  if (gaps.length === 0) {
    return { count: entries.length, average: null, shortest: null, longest: null }
  }
  const total = gaps.reduce((sum, days) => sum + days, 0)
  return {
    count: entries.length,
    average: total / gaps.length,
    shortest: Math.min(...gaps),
    longest: Math.max(...gaps),
  }
}

export function formatGapLabel(days: number | null): string {
  if (days === null) {
    return copy.stats.firstEntry
  }
  if (days === 0) {
    return copy.stats.sameDayGap
  }
  return copy.stats.daysBetween(days)
}

export function formatGapStat(value: number | null): string {
  if (value === null) {
    return copy.stats.gapUnavailable
  }
  if (Number.isInteger(value)) {
    return copy.stats.gapDays(value)
  }
  const rounded = Math.round(value * 10) / 10
  return copy.stats.gapDays(rounded)
}
