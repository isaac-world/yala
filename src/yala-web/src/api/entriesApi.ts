import { spanSearchWindows } from '../calendar/dates.ts'
import { copy } from '../copy.ts'
import { authApi } from './authApi.ts'
import { ApiError } from './errors.ts'

export type Entry = {
  id: string
  trackId: string
  logTypeId: string
  date: string
  note: string | null
  createdAt: string
  updatedAt: string
  rangeId: string | null
}

export type EntryRangeResult = {
  rangeId: string | null
  created: Entry[]
  createdCount: number
  skippedCount: number
}

export type EntryWrite = {
  logTypeId: string
  date: string
  note: string | null
}

export type EntryRangeWrite = EntryWrite & {
  endDate: string
}

export type EntryPatch = {
  date?: string
  note?: string | null
  logTypeId?: string
}

export type EntryQuery = {
  trackIds?: readonly string[]
  from?: string
  to?: string
  logTypeId?: string
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/

export function entriesKey(trackId: string, from: string, to: string, logTypeId?: string) {
  const base = ['entries', trackId, from, to] as const
  return logTypeId ? ([...base, logTypeId] as const) : base
}

/** Cache key for a log type's full history (no date window). */
export function logTypeEntriesKey(logTypeId: string) {
  return ['entries', 'log-type', logTypeId] as const
}

export function entryKey(id: string) {
  return ['entry', id] as const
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

function readRangeId(body: Record<string, unknown>): string | null {
  if (!Object.hasOwn(body, 'rangeId') || body.rangeId === null) {
    return null
  }
  return readString(body.rangeId)
}

function readCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    invalidResponse()
  }
  return value
}

export function noteOrNull(value: string | null | undefined): string | null {
  if (value == null) {
    return null
  }
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export function compareEntries(left: Entry, right: Entry): number {
  if (left.date !== right.date) {
    return left.date < right.date ? -1 : 1
  }
  if (left.createdAt !== right.createdAt) {
    return left.createdAt < right.createdAt ? -1 : 1
  }
  return left.id < right.id ? -1 : 1
}

export function readEntry(body: unknown): Entry {
  if (!isRecord(body) || (body.note !== null && typeof body.note !== 'string')) {
    invalidResponse()
  }
  const date = readString(body.date)
  if (!isoDate.test(date)) {
    invalidResponse()
  }
  const note = typeof body.note === 'string' && body.note.length > 0 ? body.note : null
  return {
    id: readString(body.id),
    trackId: readString(body.trackId),
    logTypeId: readString(body.logTypeId),
    date,
    note,
    createdAt: readString(body.createdAt),
    updatedAt: readString(body.updatedAt),
    rangeId: readRangeId(body),
  }
}

export function readEntryRange(body: unknown): EntryRangeResult {
  if (!isRecord(body) || !Array.isArray(body.created)) {
    invalidResponse()
  }
  return {
    rangeId: readRangeId(body),
    created: body.created.map(readEntry),
    createdCount: readCount(body.createdCount),
    skippedCount: readCount(body.skippedCount),
  }
}

export function readEntryList(body: unknown): Entry[] {
  if (!Array.isArray(body)) {
    invalidResponse()
  }
  return body.map(readEntry).sort(compareEntries)
}

function entryPath(id: string) {
  return `/api/v1/entries/${encodeURIComponent(id)}`
}

export function listEntries(query: EntryQuery) {
  const params = new URLSearchParams()
  for (const trackId of query.trackIds ?? []) {
    params.append('trackId', trackId)
  }
  if (query.from) {
    params.set('from', query.from)
  }
  if (query.to) {
    params.set('to', query.to)
  }
  if (query.logTypeId) {
    params.set('logTypeId', query.logTypeId)
  }
  return authApi.request<unknown>(`/api/v1/entries?${params.toString()}`).then(readEntryList)
}

export function listLogTypeEntries(logTypeId: string) {
  return listEntries({ logTypeId })
}

export function createEntry(input: EntryWrite) {
  return authApi
    .request<unknown>('/api/v1/entries', {
      method: 'POST',
      body: {
        logTypeId: input.logTypeId,
        date: input.date,
        note: noteOrNull(input.note),
      },
    })
    .then(readEntry)
}

export function createEntryRange(input: EntryRangeWrite) {
  return authApi
    .request<unknown>('/api/v1/entries/range', {
      method: 'POST',
      body: {
        logTypeId: input.logTypeId,
        date: input.date,
        endDate: input.endDate,
        note: noteOrNull(input.note),
      },
    })
    .then(readEntryRange)
}

export async function countRangeMembers(trackId: string, date: string, rangeId: string) {
  const windows = spanSearchWindows(date)
  if (!windows) {
    return 0
  }
  const lists = await Promise.all(
    windows.map((window) => listEntries({ trackIds: [trackId], from: window.from, to: window.to })),
  )
  const ids = new Set<string>()
  for (const list of lists) {
    for (const entry of list) {
      if (entry.rangeId === rangeId) {
        ids.add(entry.id)
      }
    }
  }
  return ids.size
}

export function getEntry(id: string) {
  return authApi.request<unknown>(entryPath(id)).then(readEntry)
}

export function updateEntry(id: string, patch: EntryPatch) {
  const body: EntryPatch = {}
  if (patch.date !== undefined) {
    body.date = patch.date
  }
  if (patch.note !== undefined) {
    body.note = noteOrNull(patch.note)
  }
  if (patch.logTypeId !== undefined) {
    body.logTypeId = patch.logTypeId
  }
  return authApi.request<unknown>(entryPath(id), { method: 'PATCH', body }).then(readEntry)
}

export function deleteEntry(id: string) {
  return authApi.request<void>(entryPath(id), { method: 'DELETE' })
}

export function deleteEntryRange(id: string) {
  return authApi.request<void>(`${entryPath(id)}/range`, { method: 'DELETE' })
}
