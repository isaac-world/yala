import { afterEach, expect, test, vi } from 'vitest'

import {
  addDays,
  daysInMonth,
  formatDayLabel,
  formatIso,
  formatMonthLabel,
  inclusiveDayCount,
  inclusiveDays,
  localToday,
  maxInclusiveDays,
  mondayIndex,
  monthCells,
  monthCellsFixed,
  monthGridCells,
  monthRange,
  monthRowsFixed,
  parseIsoDate,
  visibleRange,
  visibleRangeFixed,
  shiftMonth,
  spanSearchWindows,
  trioRange,
} from './dates.ts'

afterEach(() => {
  vi.useRealTimers()
})

test('formatIso and parseIsoDate keep the calendar date', () => {
  expect(formatIso({ year: 2026, month: 1, day: 2 })).toBe('2026-01-02')
  expect(parseIsoDate('2026-03-08')).toEqual({ year: 2026, month: 3, day: 8 })
  expect(formatIso(parseIsoDate('2026-03-08')!)).toBe('2026-03-08')
  expect(parseIsoDate('2026-02-31')).toBeNull()
  expect(parseIsoDate('2026-13-01')).toBeNull()
  expect(parseIsoDate('2026-1-01')).toBeNull()
  expect(parseIsoDate('')).toBeNull()
})

test('month grid starts on Monday and covers the whole month', () => {
  const march = monthCells(2026, 3)
  expect(mondayIndex(2026, 3, 1)).toBe(6)
  expect(march.slice(0, 6)).toEqual([
    { iso: '2026-02-23', day: 23, inMonth: false },
    { iso: '2026-02-24', day: 24, inMonth: false },
    { iso: '2026-02-25', day: 25, inMonth: false },
    { iso: '2026-02-26', day: 26, inMonth: false },
    { iso: '2026-02-27', day: 27, inMonth: false },
    { iso: '2026-02-28', day: 28, inMonth: false },
  ])
  expect(march[6]).toEqual({ iso: '2026-03-01', day: 1, inMonth: true })
  expect(march.filter((cell) => cell.inMonth).at(-1)).toEqual({ iso: '2026-03-31', day: 31, inMonth: true })
  expect(march.at(-1)).toEqual({ iso: '2026-04-05', day: 5, inMonth: false })
  expect(march.length % 7).toBe(0)
  expect(daysInMonth(2026, 3)).toBe(31)
  expect(visibleRange(2026, 3)).toEqual({ from: '2026-02-23', to: '2026-04-05' })

  const june = monthCells(2026, 6)
  expect(mondayIndex(2026, 6, 1)).toBe(0)
  expect(june[0]).toEqual({ iso: '2026-06-01', day: 1, inMonth: true })
  expect(june.filter((cell) => !cell.inMonth)).toHaveLength(5)
  expect(june).toHaveLength(35)
  expect(visibleRange(2026, 6)).toEqual({ from: '2026-06-01', to: '2026-07-05' })

  const february = monthCells(2024, 2)
  expect(mondayIndex(2024, 2, 1)).toBe(3)
  expect(february[3]).toEqual({ iso: '2024-02-01', day: 1, inMonth: true })
  expect(february.filter((cell) => cell.inMonth)).toHaveLength(29)
  expect(monthRange(2024, 2)).toEqual({ from: '2024-02-01', to: '2024-02-29' })
  expect(monthRange(2026, 11)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
  expect(visibleRange(2026, 11)).toEqual({ from: '2026-10-26', to: '2026-12-06' })
  expect(daysInMonth(2025, 2)).toBe(28)
})

test('month ranges stay inside a single month', () => {
  for (let month = 1; month <= 12; month += 1) {
    const range = monthRange(2024, month)
    const from = parseIsoDate(range.from)
    const to = parseIsoDate(range.to)
    expect(from?.month).toBe(month)
    expect(to?.month).toBe(month)
    expect(from?.day).toBe(1)
    const length = (to?.day ?? 0) - (from?.day ?? 0) + 1
    expect(length).toBeGreaterThan(0)
    expect(length).toBeLessThanOrEqual(31)
  }
})

test('inclusive day counts include both ends and reject an overlong span', () => {
  expect(inclusiveDayCount('2026-11-24', '2026-11-24')).toBe(1)
  expect(inclusiveDayCount('2026-11-24', '2026-11-26')).toBe(3)
  expect(inclusiveDayCount('2024-02-28', '2024-03-01')).toBe(3)
  expect(inclusiveDayCount('2026-01-01', '2026-12-31')).toBe(365)
  expect(inclusiveDayCount('2024-01-01', '2024-12-31')).toBe(366)
  expect(inclusiveDayCount('2026-11-24', '2026-11-23')).toBe(0)
  expect(inclusiveDayCount('2026-11-24', addDays('2026-11-24', maxInclusiveDays - 1)!)).toBe(maxInclusiveDays)
  expect(inclusiveDayCount('2026-11-24', addDays('2026-11-24', maxInclusiveDays)!)).toBe(maxInclusiveDays + 1)
  expect(inclusiveDayCount('2026-11-24', 'not-a-date')).toBeNull()
  expect(inclusiveDays('2026-11-24', '2026-11-26')).toEqual(['2026-11-24', '2026-11-25', '2026-11-26'])
  expect(inclusiveDays('2026-11-24', '2026-11-23')).toBeNull()
  expect(inclusiveDays('2026-11-24', addDays('2026-11-24', maxInclusiveDays)!)).toBeNull()

  const windows = spanSearchWindows('2026-11-24')
  expect(windows).toEqual([
    { from: '2025-11-24', to: '2026-11-24' },
    { from: '2026-11-24', to: '2027-11-24' },
  ])
  expect(inclusiveDayCount(windows![0].from, windows![0].to)).toBe(maxInclusiveDays)
  expect(inclusiveDayCount(windows![1].from, windows![1].to)).toBe(maxInclusiveDays)
  expect(spanSearchWindows('not-a-date')).toBeNull()
})

test('shiftMonth and addDays cross month and year boundaries', () => {
  expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
  expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
  expect(shiftMonth(2026, 11, 0)).toEqual({ year: 2026, month: 11 })
  expect(addDays('2026-03-31', 1)).toBe('2026-04-01')
  expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
  expect(addDays('2024-02-29', 1)).toBe('2024-03-01')
  expect(addDays('2025-02-28', 1)).toBe('2025-03-01')
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  expect(addDays('not-a-date', 1)).toBeNull()
})

test('monthCellsFixed pads every month to six weeks', () => {
  for (const [year, month] of [
    [2026, 6],
    [2026, 11],
    [2024, 2],
    [2025, 2],
  ] as const) {
    const cells = monthCellsFixed(year, month)
    expect(cells).toHaveLength(monthGridCells)
    expect(monthRowsFixed(year, month)).toHaveLength(6)
    expect(cells.filter((cell) => cell.inMonth).length).toBe(daysInMonth(year, month))
  }
  expect(visibleRangeFixed(2026, 11)).toEqual({ from: '2026-10-26', to: '2026-12-06' })
  expect(visibleRangeFixed(2026, 6)).toEqual({ from: '2026-06-01', to: '2026-07-12' })
})

test('trioRange covers six-week previous through next month grids', () => {
  expect(trioRange(2026, 11)).toEqual({ from: '2026-09-28', to: '2027-01-10' })
  expect(trioRange(2026, 1)).toEqual({ from: '2025-12-01', to: '2026-03-08' })
  expect(trioRange(2024, 2)).toEqual({ from: '2024-01-01', to: '2024-04-07' })
  const window = trioRange(2026, 6)
  expect(inclusiveDayCount(window.from, window.to)).toBeLessThanOrEqual(maxInclusiveDays)
  expect(inclusiveDayCount(window.from, window.to)).toBeGreaterThan(90)
})

test('labels use the calendar date rather than a time zone shift', () => {
  expect(formatMonthLabel(2026, 11)).toBe('November 2026')
  expect(formatDayLabel('2026-11-24')).toBe('Tuesday, November 24, 2026')
  expect(formatDayLabel('nope')).toBe('nope')
})

test('localToday stays on the local calendar day when UTC has moved on', () => {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  const previous = env?.TZ
  if (env) {
    env.TZ = 'Pacific/Honolulu'
  }
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    vi.setSystemTime(new Date(2026, 0, 1, 20, 0, 0))
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-01-02')
    expect(formatIso(localToday())).toBe('2026-01-01')
    expect(formatDayLabel('2026-03-08')).toBe('Sunday, March 8, 2026')
    expect(new Date('2026-03-08').getDate()).toBe(7)
  } finally {
    vi.useRealTimers()
    if (env) {
      if (previous === undefined) {
        delete env.TZ
      } else {
        env.TZ = previous
      }
    }
  }
})
