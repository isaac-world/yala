import { useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'

import {
  compareEntries,
  createEntry,
  deleteEntry,
  entriesKey,
  entryKey,
  getEntry,
  listEntries,
  noteOrNull,
  updateEntry,
  type Entry,
  type EntryPatch,
} from '../api/entriesApi.ts'
import { statsTrackKey } from '../api/statsApi.ts'
import { logTypesKey, tracksKey, type LogType, type Track } from '../api/tracksApi.ts'
import { allTracksChoice } from '../tracks/selection.ts'

type EntrySnapshot = Array<[QueryKey, Entry[] | undefined]>

type CountSnapshot = {
  tracks: Track[] | undefined
  logTypes: LogType[] | undefined
}

type CacheSnapshot = {
  entries: EntrySnapshot
  counts: CountSnapshot
}

export type CreateEntryInput = {
  trackId: string
  logTypeId: string
  date: string
  note: string | null
}

export type UpdateEntryInput = CreateEntryInput & {
  id: string
  previousLogTypeId: string
}

export type DeleteEntryInput = {
  id: string
  trackId: string
  logTypeId: string
}

function entryQueries(queryClient: QueryClient, trackId: string) {
  const own = queryClient.getQueriesData<Entry[]>({ queryKey: ['entries', trackId] })
  if (trackId === allTracksChoice) {
    return own
  }
  return [...own, ...queryClient.getQueriesData<Entry[]>({ queryKey: ['entries', allTracksChoice] })]
}

function snapshots(queryClient: QueryClient, trackId: string): CacheSnapshot {
  return {
    entries: entryQueries(queryClient, trackId),
    counts: {
      tracks: queryClient.getQueryData<Track[]>(tracksKey),
      logTypes: queryClient.getQueryData<LogType[]>(logTypesKey(trackId)),
    },
  }
}

function restore(queryClient: QueryClient, trackId: string, snap: CacheSnapshot) {
  for (const [key, data] of snap.entries) {
    if (data) {
      queryClient.setQueryData(key, data)
    }
  }
  if (snap.counts.tracks) {
    queryClient.setQueryData(tracksKey, snap.counts.tracks)
  }
  if (snap.counts.logTypes) {
    queryClient.setQueryData(logTypesKey(trackId), snap.counts.logTypes)
  }
}

function rangeOf(key: QueryKey): { from: string; to: string } | null {
  const from = key[2]
  const to = key[3]
  if (typeof from !== 'string' || typeof to !== 'string') {
    return null
  }
  return { from, to }
}

function includesDate(from: string, to: string, date: string) {
  return date >= from && date <= to
}

function placeEntry(queryClient: QueryClient, entry: Entry, replaceId?: string) {
  const queries = entryQueries(queryClient, entry.trackId)
  for (const [key, current] of queries) {
    const range = rangeOf(key)
    if (!range || current === undefined) {
      continue
    }
    const typeFilter = key[4]
    const typeMatches = typeof typeFilter !== 'string' || typeFilter.length === 0 || typeFilter === entry.logTypeId
    const without = current.filter((item) => item.id !== entry.id && item.id !== replaceId)
    const next =
      includesDate(range.from, range.to, entry.date) && typeMatches
        ? [...without, entry].sort(compareEntries)
        : without
    queryClient.setQueryData(key, next)
  }
}

function removeEntry(queryClient: QueryClient, trackId: string, id: string) {
  const queries = entryQueries(queryClient, trackId)
  for (const [key, current] of queries) {
    if (!current) {
      continue
    }
    queryClient.setQueryData(
      key,
      current.filter((item) => item.id !== id),
    )
  }
}

function bumpTrack(queryClient: QueryClient, trackId: string, delta: number) {
  queryClient.setQueryData<Track[]>(tracksKey, (tracks) =>
    tracks?.map((track) =>
      track.id === trackId ? { ...track, entryCount: Math.max(0, track.entryCount + delta) } : track,
    ),
  )
}

function bumpLogType(queryClient: QueryClient, trackId: string, logTypeId: string, delta: number) {
  queryClient.setQueryData<LogType[]>(logTypesKey(trackId), (logTypes) =>
    logTypes?.map((logType) =>
      logType.id === logTypeId ? { ...logType, entryCount: Math.max(0, logType.entryCount + delta) } : logType,
    ),
  )
}

function refresh(queryClient: QueryClient, trackId: string, entryId?: string) {
  void queryClient.invalidateQueries({ queryKey: ['entries', trackId] })
  void queryClient.invalidateQueries({ queryKey: tracksKey })
  void queryClient.invalidateQueries({ queryKey: logTypesKey(trackId) })
  void queryClient.invalidateQueries({ queryKey: statsTrackKey(trackId) })
  if (trackId !== allTracksChoice) {
    void queryClient.invalidateQueries({ queryKey: ['entries', allTracksChoice] })
    void queryClient.invalidateQueries({ queryKey: statsTrackKey(allTracksChoice) })
  }
  if (entryId) {
    void queryClient.invalidateQueries({ queryKey: entryKey(entryId) })
  }
}

async function pause(queryClient: QueryClient, trackId: string) {
  await queryClient.cancelQueries({ queryKey: ['entries', trackId] })
  if (trackId !== allTracksChoice) {
    await queryClient.cancelQueries({ queryKey: ['entries', allTracksChoice] })
  }
  await queryClient.cancelQueries({ queryKey: tracksKey })
  await queryClient.cancelQueries({ queryKey: logTypesKey(trackId) })
}

function optimisticEntry(input: CreateEntryInput, id: string): Entry {
  const now = new Date().toISOString()
  return {
    id,
    trackId: input.trackId,
    logTypeId: input.logTypeId,
    date: input.date,
    note: noteOrNull(input.note),
    createdAt: now,
    updatedAt: now,
  }
}

export function useEntries(trackId: string, from: string, to: string, logTypeId?: string) {
  return useQuery({
    queryKey: entriesKey(trackId, from, to, logTypeId),
    queryFn: () =>
      listEntries({
        trackId: trackId === allTracksChoice ? undefined : trackId,
        from,
        to,
        logTypeId,
      }),
    enabled: trackId.length > 0 && from.length > 0 && to.length > 0,
  })
}

export function useEntry(id: string) {
  return useQuery({
    queryKey: entryKey(id),
    queryFn: () => getEntry(id),
    enabled: id.length > 0,
  })
}

export function useCreateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateEntryInput) =>
      createEntry({
        logTypeId: input.logTypeId,
        date: input.date,
        note: input.note,
      }),
    onMutate: async (input) => {
      await pause(queryClient, input.trackId)
      const snap = snapshots(queryClient, input.trackId)
      const optimisticId = `optimistic-${crypto.randomUUID()}`
      placeEntry(queryClient, optimisticEntry(input, optimisticId))
      bumpTrack(queryClient, input.trackId, 1)
      bumpLogType(queryClient, input.trackId, input.logTypeId, 1)
      return { snap, optimisticId }
    },
    onError: (_error, input, context) => {
      if (context) {
        restore(queryClient, input.trackId, context.snap)
      }
    },
    onSuccess: (entry, _input, context) => {
      placeEntry(queryClient, entry, context?.optimisticId)
    },
    onSettled: (_entry, _error, input) => {
      refresh(queryClient, input.trackId)
    },
  })
}

export function useUpdateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateEntryInput) => {
      const patch: EntryPatch = {
        date: input.date,
        note: input.note,
        logTypeId: input.logTypeId,
      }
      return updateEntry(input.id, patch)
    },
    onMutate: async (input) => {
      await pause(queryClient, input.trackId)
      const snap = snapshots(queryClient, input.trackId)
      const existing = snap.entries.flatMap(([, list]) => list ?? []).find((item) => item.id === input.id)
      const now = new Date().toISOString()
      placeEntry(queryClient, {
        id: input.id,
        trackId: input.trackId,
        logTypeId: input.logTypeId,
        date: input.date,
        note: noteOrNull(input.note),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      })
      if (input.previousLogTypeId !== input.logTypeId) {
        bumpLogType(queryClient, input.trackId, input.previousLogTypeId, -1)
        bumpLogType(queryClient, input.trackId, input.logTypeId, 1)
      }
      return { snap }
    },
    onError: (_error, input, context) => {
      if (context) {
        restore(queryClient, input.trackId, context.snap)
      }
    },
    onSuccess: (entry) => {
      placeEntry(queryClient, entry)
    },
    onSettled: (_entry, _error, input) => {
      refresh(queryClient, input.trackId, input.id)
    },
  })
}

export function useDeleteEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: DeleteEntryInput) => deleteEntry(input.id),
    onMutate: async (input) => {
      await pause(queryClient, input.trackId)
      const snap = snapshots(queryClient, input.trackId)
      removeEntry(queryClient, input.trackId, input.id)
      bumpTrack(queryClient, input.trackId, -1)
      bumpLogType(queryClient, input.trackId, input.logTypeId, -1)
      return { snap }
    },
    onError: (_error, input, context) => {
      if (context) {
        restore(queryClient, input.trackId, context.snap)
      }
    },
    onSettled: (_entry, _error, input) => {
      refresh(queryClient, input.trackId, input.id)
    },
  })
}
