import { afterEach, expect, test, vi } from 'vitest'

import {
  addDays,
  daysInMonth,
  formatDayLabel,
  formatIso,
  formatMonthLabel,
  localToday,
  mondayIndex,
  monthCells,
  monthRange,
  parseIsoDate,
  shiftMonth,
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
  expect(march.slice(0, 6).every((cell) => cell === null)).toBe(true)
  expect(march[6]).toEqual({ iso: '2026-03-01', day: 1 })
  expect(march.filter((cell) => cell !== null).at(-1)).toEqual({ iso: '2026-03-31', day: 31 })
  expect(march.at(-1)).toBeNull()
  expect(march.length % 7).toBe(0)
  expect(daysInMonth(2026, 3)).toBe(31)

  const june = monthCells(2026, 6)
  expect(mondayIndex(2026, 6, 1)).toBe(0)
  expect(june[0]).toEqual({ iso: '2026-06-01', day: 1 })
  expect(june.filter((cell) => cell === null)).toHaveLength(5)
  expect(june).toHaveLength(35)

  const february = monthCells(2024, 2)
  expect(mondayIndex(2024, 2, 1)).toBe(3)
  expect(february[3]).toEqual({ iso: '2024-02-01', day: 1 })
  expect(february.filter((cell) => cell !== null)).toHaveLength(29)
  expect(monthRange(2024, 2)).toEqual({ from: '2024-02-01', to: '2024-02-29' })
  expect(monthRange(2026, 11)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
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
