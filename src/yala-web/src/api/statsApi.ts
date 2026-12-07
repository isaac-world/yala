import { authApi } from './authApi.ts'
import { ApiError } from './errors.ts'
import { iconKinds, type IconKind } from './tracksApi.ts'
import { copy } from '../copy.ts'

export const statsPeriods = ['month', 'year', 'all'] as const

export type StatsPeriod = (typeof statsPeriods)[number]

export type StatsQuery = {
  trackId?: string
  period: StatsPeriod
  ref: string
  today: string
}

export type StatsLogType = {
  id: string
  name: string
  color: string
  iconKind: IconKind
  iconValue: string | null
  trackStreaks: boolean
  count: number
  lastDate: string | null
  daysSinceLast: number | null
  currentStreak: number | null
  longestStreak: number | null
  trackId: string
  trackName: string
}

export type TrackStats = {
  trackId: string | null
  period: StatsPeriod
  start: string | null
  end: string | null
  logTypes: StatsLogType[]
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/

export function statsTrackKey(trackId: string) {
  return ['stats', trackId] as const
}

export function statsKey(trackId: string, period: StatsPeriod, ref: string, today: string) {
  return ['stats', trackId, period, ref, today] as const
}

function invalidResponse(): never {
  throw new ApiError(copy.errors.generic, 200, 'invalid_response')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readString(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) {
    invalidResponse()
  }
  return value
}

function readCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    invalidResponse()
  }
  return value
}

function readNullableCount(value: unknown): number | null {
  if (value === null) {
    return null
  }
  return readCount(value)
}

function readIsoOrNull(value: unknown): string | null {
  if (value === null) {
    return null
  }
  if (typeof value !== 'string' || !isoDate.test(value)) {
    invalidResponse()
  }
  return value
}

function isPeriod(value: string): value is StatsPeriod {
  return (statsPeriods as readonly string[]).includes(value)
}

function isIconKind(value: string): value is IconKind {
  return (iconKinds as readonly string[]).includes(value)
}

function readStatsLogType(body: unknown): StatsLogType {
  if (
    !isRecord(body) ||
    typeof body.iconKind !== 'string' ||
    !isIconKind(body.iconKind) ||
    typeof body.trackStreaks !== 'boolean'
  ) {
    invalidResponse()
  }
  const iconKind = body.iconKind
  let iconValue: string | null = null
  if (iconKind !== 'none') {
    iconValue = readString(body.iconValue)
  }
  return {
    id: readString(body.id),
    name: readString(body.name),
    color: readString(body.color),
    iconKind,
    iconValue,
    trackStreaks: body.trackStreaks,
    count: readCount(body.count),
    lastDate: readIsoOrNull(body.lastDate),
    daysSinceLast: readNullableCount(body.daysSinceLast),
    currentStreak: readNullableCount(body.currentStreak),
    longestStreak: readNullableCount(body.longestStreak),
    trackId: readString(body.trackId),
    trackName: readString(body.trackName),
  }
}

export function readStats(body: unknown): TrackStats {
  if (!isRecord(body) || typeof body.period !== 'string' || !isPeriod(body.period) || !Array.isArray(body.logTypes)) {
    invalidResponse()
  }
  const trackId = body.trackId
  if (trackId !== null && typeof trackId !== 'string') {
    invalidResponse()
  }
  return {
    trackId: trackId === null ? null : readString(trackId),
    period: body.period,
    start: readIsoOrNull(body.start),
    end: readIsoOrNull(body.end),
    logTypes: body.logTypes.map(readStatsLogType),
  }
}

export function getStats(query: StatsQuery) {
  const params = new URLSearchParams({
    period: query.period,
    ref: query.ref,
    today: query.today,
  })
  if (query.trackId) {
    params.set('trackId', query.trackId)
  }
  return authApi.request<unknown>(`/api/v1/stats?${params.toString()}`).then(readStats)
}
