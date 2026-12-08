export type CalendarDate = {
  year: number
  month: number
  day: number
}

export type MonthCell = {
  iso: string
  day: number
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatIso(date: CalendarDate): string {
  return `${String(date.year).padStart(4, '0')}-${pad(date.month)}-${pad(date.day)}`
}

export function parseIsoDate(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1) {
    return null
  }
  const utc = new Date(Date.UTC(year, month - 1, day))
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    return null
  }
  return { year, month, day }
}

export function localToday(now = new Date()): CalendarDate {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  }
}

export function addDays(iso: string, days: number): string | null {
  const date = parseIsoDate(iso)
  if (!date) {
    return null
  }
  const utc = new Date(Date.UTC(date.year, date.month - 1, date.day + days))
  return formatIso({
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  })
}

/** Matches `EntryRange.MaxInclusiveDays`. Both ends count. */
export const maxInclusiveDays = 366

export function inclusiveDayCount(start: string, end: string): number | null {
  const from = parseIsoDate(start)
  const to = parseIsoDate(end)
  if (!from || !to) {
    return null
  }
  const startUtc = Date.UTC(from.year, from.month - 1, from.day)
  const endUtc = Date.UTC(to.year, to.month - 1, to.day)
  return Math.round((endUtc - startUtc) / 86_400_000) + 1
}

export function inclusiveDays(start: string, end: string): string[] | null {
  const count = inclusiveDayCount(start, end)
  if (count == null || count < 1 || count > maxInclusiveDays) {
    return null
  }
  const days: string[] = []
  for (let index = 0; index < count; index += 1) {
    const day = addDays(start, index)
    if (!day) {
      return null
    }
    days.push(day)
  }
  return days
}

/** Two 366-day windows that together cover any logging span containing `date`. */
export function spanSearchWindows(date: string): [{ from: string; to: string }, { from: string; to: string }] | null {
  const back = addDays(date, 1 - maxInclusiveDays)
  const forward = addDays(date, maxInclusiveDays - 1)
  if (!back || !forward || !parseIsoDate(date)) {
    return null
  }
  return [
    { from: back, to: date },
    { from: date, to: forward },
  ]
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta
  const nextYear = Math.floor(index / 12)
  return { year: nextYear, month: index - nextYear * 12 + 1 }
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function mondayIndex(year: number, month: number, day: number): number {
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return (utcDay + 6) % 7
}

export function monthRange(year: number, month: number): { from: string; to: string } {
  return {
    from: formatIso({ year, month, day: 1 }),
    to: formatIso({ year, month, day: daysInMonth(year, month) }),
  }
}

export function monthCells(year: number, month: number): Array<MonthCell | null> {
  const leading = mondayIndex(year, month, 1)
  const count = daysInMonth(year, month)
  const cells: Array<MonthCell | null> = Array.from({ length: leading }, () => null)
  for (let day = 1; day <= count; day += 1) {
    cells.push({ iso: formatIso({ year, month, day }), day })
  }
  while (cells.length % 7 !== 0) {
    cells.push(null)
  }
  return cells
}

export function monthRows(year: number, month: number): Array<Array<MonthCell | null>> {
  const cells = monthCells(year, month)
  const rows: Array<Array<MonthCell | null>> = []
  for (let index = 0; index < cells.length; index += 7) {
    rows.push(cells.slice(index, index + 7))
  }
  return rows
}

const dayLabel = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

const monthLabel = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
})

export function formatDayLabel(iso: string): string {
  const date = parseIsoDate(iso)
  if (!date) {
    return iso
  }
  return dayLabel.format(new Date(date.year, date.month - 1, date.day))
}

export function formatMonthLabel(year: number, month: number): string {
  return monthLabel.format(new Date(year, month - 1, 1))
}
