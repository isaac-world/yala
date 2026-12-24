import type { StatsPeriod } from '../api/statsApi.ts'
import { formatIso, formatMonthLabel, parseIsoDate } from '../calendar/dates.ts'
import { copy } from '../copy.ts'

const lastDateLabel = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

export type DaysSinceText =
  | { kind: 'none' }
  | { kind: 'word'; text: string }
  | { kind: 'count'; days: number; unit: string }

export function formatDaysSince(days: number | null): DaysSinceText {
  if (days === null) {
    return { kind: 'none' }
  }
  if (days === 0) {
    return { kind: 'word', text: copy.stats.today }
  }
  if (days === 1) {
    return { kind: 'word', text: copy.stats.yesterday }
  }
  return { kind: 'count', days, unit: copy.stats.daysAgo }
}

export function daysSinceSentence(days: number | null): string | null {
  const formatted = formatDaysSince(days)
  if (formatted.kind === 'none') {
    return null
  }
  if (formatted.kind === 'word') {
    return formatted.text
  }
  return `${formatted.days} ${formatted.unit}`
}

export function relativeAgeText(days: number | null): string | null {
  if (days === null) {
    return null
  }
  if (days === 0) {
    return copy.stats.today
  }
  if (days === 1) {
    return copy.stats.yesterday
  }
  return copy.stats.daysAgoCompact(days)
}

export function formatLastDate(iso: string | null): string | null {
  if (!iso) {
    return null
  }
  const date = parseIsoDate(iso)
  if (!date) {
    return iso
  }
  return lastDateLabel.format(new Date(date.year, date.month - 1, date.day))
}

export function entryUnit(count: number): string {
  return Math.abs(count) === 1 ? copy.stats.entry : copy.stats.entries
}

export function dayUnit(count: number): string {
  return Math.abs(count) === 1 ? copy.stats.day : copy.stats.days
}

export function countScope(period: StatsPeriod): string {
  if (period === 'year') {
    return copy.stats.thisYear
  }
  if (period === 'all') {
    return copy.stats.inAll
  }
  return copy.stats.thisMonth
}

export function periodRef(period: StatsPeriod, year: number, month: number): string {
  if (period === 'year') {
    return formatIso({ year, month: 1, day: 1 })
  }
  return formatIso({ year, month, day: 1 })
}

export function periodHeading(period: StatsPeriod, year: number, month: number): string {
  if (period === 'all') {
    return copy.stats.allTime
  }
  if (period === 'year') {
    return String(year)
  }
  return formatMonthLabel(year, month)
}

export function formatStreakPair(
  trackStreaks: boolean,
  current: number | null,
  longest: number | null,
): string {
  if (!trackStreaks || current === null || longest === null) {
    return copy.stats.streakOff
  }
  return copy.stats.streakPair(current, longest)
}

export function lastLoggedLine(lastDate: string | null, daysSinceLast: number | null): string {
  const last = formatLastDate(lastDate)
  const since = daysSinceSentence(daysSinceLast)
  if (!last) {
    return copy.stats.notLogged
  }
  if (!since) {
    return last
  }
  return `${last} · ${since}`
}

export function countLine(count: number): string {
  return `${count} ${entryUnit(count)}`
}
