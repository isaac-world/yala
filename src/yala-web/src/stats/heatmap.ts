import type { Entry } from '../api/entriesApi.ts'
import { listEntries } from '../api/entriesApi.ts'
import {
  addDays,
  daysInMonth,
  formatIso,
  mondayIndex,
  parseIsoDate,
} from '../calendar/dates.ts'
import { trackIdsFromScope } from '../tracks/selection.ts'

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export type YearHeatCell = {
  iso: string | null
}

const maxPastYears = 100
const maxFutureYears = 20

export function yearRange(year: number): { from: string; to: string } {
  return {
    from: formatIso({ year, month: 1, day: 1 }),
    to: formatIso({ year, month: 12, day: 31 }),
  }
}

export function countEntriesByDate(entries: readonly Pick<Entry, 'date'>[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    counts.set(entry.date, (counts.get(entry.date) ?? 0) + 1)
  }
  return counts
}

export function maxDayCount(counts: ReadonlyMap<string, number>): number {
  let max = 0
  for (const count of counts.values()) {
    if (count > max) {
      max = count
    }
  }
  return max
}

export function heatLevel(count: number, max: number): HeatLevel {
  if (count <= 0 || max <= 0) {
    return 0
  }
  const ratio = count / max
  if (ratio <= 0.25) {
    return 1
  }
  if (ratio <= 0.5) {
    return 2
  }
  if (ratio <= 0.75) {
    return 3
  }
  return 4
}

export function heatmapPaint(singleColor: string | null): string {
  return singleColor ?? 'var(--yala-color-accent)'
}

export function heatFill(level: HeatLevel, paint: string): string {
  if (level <= 0) {
    return 'var(--yala-color-surface-3)'
  }
  if (level >= 4) {
    return paint
  }
  const mix = level === 1 ? 28 : level === 2 ? 48 : 72
  return `color-mix(in srgb, ${paint} ${mix}%, var(--yala-color-surface-3))`
}

export function yearWeeks(year: number): YearHeatCell[][] {
  const start = formatIso({ year, month: 1, day: 1 })
  const end = formatIso({ year, month: 12, day: 31 })
  const days: YearHeatCell[] = []
  const lead = mondayIndex(year, 1, 1)
  for (let index = 0; index < lead; index += 1) {
    days.push({ iso: null })
  }
  let cursor: string | null = start
  while (cursor && cursor <= end) {
    days.push({ iso: cursor })
    cursor = addDays(cursor, 1)
  }
  while (days.length % 7 !== 0) {
    days.push({ iso: null })
  }
  const weeks: YearHeatCell[][] = []
  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7))
  }
  return weeks
}

export function monthStartIso(year: number, month: number): string {
  return formatIso({ year, month, day: 1 })
}

export function monthDayIsos(year: number, month: number): string[] {
  const count = daysInMonth(year, month)
  const days: string[] = []
  for (let day = 1; day <= count; day += 1) {
    days.push(formatIso({ year, month, day }))
  }
  return days
}

export function yearsSpanned(entries: readonly Pick<Entry, 'date'>[], fallbackYear: number): number[] {
  let min = fallbackYear
  let max = fallbackYear
  let found = false
  for (const entry of entries) {
    const date = parseIsoDate(entry.date)
    if (!date) {
      continue
    }
    if (!found) {
      min = date.year
      max = date.year
      found = true
      continue
    }
    if (date.year < min) {
      min = date.year
    }
    if (date.year > max) {
      max = date.year
    }
  }
  const years: number[] = []
  for (let year = max; year >= min; year -= 1) {
    years.push(year)
  }
  return years
}

export async function listEntriesForAllTime(scope: string, entryCount: number, todayYear: number) {
  const trackIds = trackIdsFromScope(scope)
  const byYear = new Map<number, Entry[]>()
  let collected = 0

  async function load(year: number) {
    const cached = byYear.get(year)
    if (cached) {
      return cached
    }
    const range = yearRange(year)
    const list = await listEntries({ trackIds, from: range.from, to: range.to })
    byYear.set(year, list)
    collected += list.length
    return list
  }

  await load(todayYear)
  let past = todayYear - 1
  let future = todayYear + 1
  const pastFloor = todayYear - maxPastYears
  const futureCeil = todayYear + maxFutureYears
  while (collected < entryCount && (past >= pastFloor || future <= futureCeil)) {
    if (past >= pastFloor && collected < entryCount) {
      await load(past)
      past -= 1
    }
    if (future <= futureCeil && collected < entryCount) {
      await load(future)
      future += 1
    }
  }

  const years = yearsSpanned(
    [...byYear.values()].flat(),
    todayYear,
  )
  for (const year of years) {
    await load(year)
  }
  return {
    entries: years.flatMap((year) => byYear.get(year) ?? []),
    years,
  }
}
