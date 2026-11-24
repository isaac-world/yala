import { authApi } from './authApi.ts'
import { ApiError } from './errors.ts'
import { copy } from '../copy.ts'

export const tracksKey = ['tracks'] as const

export function logTypesKey(trackId: string) {
  return ['tracks', trackId, 'log-types'] as const
}

export const iconKinds = ['none', 'emoji', 'text'] as const

export type IconKind = (typeof iconKinds)[number]

export type Track = {
  id: string
  name: string
  position: number
  isDefault: boolean
  logTypeCount: number
  entryCount: number
}

export type LogType = {
  id: string
  trackId: string
  name: string
  color: string
  iconKind: IconKind
  iconValue: string | null
  position: number
  trackStreaks: boolean
  entryCount: number
}

export type LogTypeWrite = {
  name: string
  color: string
  iconKind: IconKind
  iconValue: string | null
  trackStreaks: boolean
}

export type TrackPatch = {
  name?: string
  isDefault?: boolean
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
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    invalidResponse()
  }
  return value
}

function isIconKind(value: string): value is IconKind {
  return (iconKinds as readonly string[]).includes(value)
}

function byPosition<T extends { position: number }>(items: T[]): T[] {
  return items.slice().sort((left, right) => left.position - right.position)
}

export function readTrack(body: unknown): Track {
  if (
    !isRecord(body) ||
    typeof body.isDefault !== 'boolean'
  ) {
    invalidResponse()
  }
  return {
    id: readString(body.id),
    name: readString(body.name),
    position: readCount(body.position),
    isDefault: body.isDefault,
    logTypeCount: readCount(body.logTypeCount),
    entryCount: readCount(body.entryCount),
  }
}

export function readTrackList(body: unknown): Track[] {
  if (!Array.isArray(body)) {
    invalidResponse()
  }
  return byPosition(body.map(readTrack))
}

export function readLogType(body: unknown): LogType {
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
    trackId: readString(body.trackId),
    name: readString(body.name),
    color: readString(body.color),
    iconKind,
    iconValue,
    position: readCount(body.position),
    trackStreaks: body.trackStreaks,
    entryCount: readCount(body.entryCount),
  }
}

export function readLogTypeList(body: unknown): LogType[] {
  if (!Array.isArray(body)) {
    invalidResponse()
  }
  return byPosition(body.map(readLogType))
}

function trackPath(id: string) {
  return `/api/v1/tracks/${encodeURIComponent(id)}`
}

function logTypePath(id: string) {
  return `/api/v1/log-types/${encodeURIComponent(id)}`
}

export function listTracks() {
  return authApi.request<unknown>('/api/v1/tracks').then(readTrackList)
}

export function createTrack(name: string) {
  return authApi.request<unknown>('/api/v1/tracks', {
    method: 'POST',
    body: { name },
  }).then(readTrack)
}

export function updateTrack(id: string, patch: TrackPatch) {
  return authApi.request<unknown>(trackPath(id), {
    method: 'PATCH',
    body: patch,
  }).then(readTrack)
}

export function deleteTrack(id: string) {
  return authApi.request<void>(trackPath(id), { method: 'DELETE' })
}

export function reorderTracks(trackIds: string[]) {
  return authApi.request<unknown>('/api/v1/tracks/order', {
    method: 'PUT',
    body: { trackIds },
  }).then(readTrackList)
}

export function listLogTypes(trackId: string) {
  return authApi.request<unknown>(`${trackPath(trackId)}/log-types`).then(readLogTypeList)
}

export function createLogType(trackId: string, input: LogTypeWrite) {
  return authApi.request<unknown>(`${trackPath(trackId)}/log-types`, {
    method: 'POST',
    body: input,
  }).then(readLogType)
}

export function updateLogType(id: string, input: LogTypeWrite) {
  return authApi.request<unknown>(logTypePath(id), {
    method: 'PATCH',
    body: input,
  }).then(readLogType)
}

export function deleteLogType(id: string) {
  return authApi.request<void>(logTypePath(id), { method: 'DELETE' })
}

export function reorderLogTypes(trackId: string, logTypeIds: string[]) {
  return authApi.request<unknown>(`${trackPath(trackId)}/log-types/order`, {
    method: 'PUT',
    body: { logTypeIds },
  }).then(readLogTypeList)
}
