import { authApi } from './authApi.ts'
import { ApiError } from './errors.ts'
import { copy } from '../copy.ts'

export type Entry = {
  id: string
  trackId: string
  logTypeId: string
  date: string
  note: string | null
  createdAt: string
  updatedAt: string
}

export type EntryWrite = {
  logTypeId: string
  date: string
  note: string | null
}

export type EntryPatch = {
  date?: string
  note?: string | null
  logTypeId?: string
}

export type EntryQuery = {
  trackIds?: readonly string[]
  from: string
  to: string
  logTypeId?: string
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/

export function entriesKey(trackId: string, from: string, to: string, logTypeId?: string) {
  const base = ['entries', trackId, from, to] as const
  return logTypeId ? ([...base, logTypeId] as const) : base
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
  params.set('from', query.from)
  params.set('to', query.to)
  if (query.logTypeId) {
    params.set('logTypeId', query.logTypeId)
  }
  return authApi.request<unknown>(`/api/v1/entries?${params.toString()}`).then(readEntryList)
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
