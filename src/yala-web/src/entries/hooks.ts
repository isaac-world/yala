import { useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'

import {
  compareEntries,
  countRangeMembers,
  createEntry,
  createEntryRange,
  deleteEntry,
  deleteEntryRange,
  entriesKey,
  entryKey,
  getEntry,
  listEntries,
  listLogTypeEntries,
  logTypeEntriesKey,
  noteOrNull,
  updateEntry,
  type Entry,
  type EntryPatch,
} from '../api/entriesApi.ts'
import { keepPreviousDataForScope } from '../api/keepScopeData.ts'
import { logTypesKey, tracksKey, type LogType, type Track } from '../api/tracksApi.ts'
import { inclusiveDays } from '../calendar/dates.ts'
import { scopeIncludesTrack, trackIdsFromScope } from '../tracks/selection.ts'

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
  previousDate: string
  previousNote: string | null
}

export type CreateEntryRangeInput = CreateEntryInput & {
  endDate: string
}

export type DeleteEntryRangeInput = DeleteEntryInput & {
  rangeId: string
  count: number
}

export type DeleteEntryInput = {
  id: string
  trackId: string
  logTypeId: string
}

function entryQueries(queryClient: QueryClient, trackId: string) {
  return queryClient.getQueriesData<Entry[]>({ queryKey: ['entries'] }).filter(([key]) => {
    const scope = key[1]
    return typeof scope === 'string' && scopeIncludesTrack(scope, trackId)
  })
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

function removeRange(queryClient: QueryClient, trackId: string, rangeId: string) {
  const queries = entryQueries(queryClient, trackId)
  for (const [key, current] of queries) {
    if (!current) {
      continue
    }
    queryClient.setQueryData(
      key,
      current.filter((item) => item.rangeId !== rangeId),
    )
  }
}

function loggedDates(queryClient: QueryClient, trackId: string, logTypeId: string) {
  const dates = new Set<string>()
  for (const [, list] of entryQueries(queryClient, trackId)) {
    for (const entry of list ?? []) {
      if (entry.logTypeId === logTypeId) {
        dates.add(entry.date)
      }
    }
  }
  return dates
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
  void queryClient.invalidateQueries({
    predicate: (query) => {
      const kind = query.queryKey[0]
      const scope = query.queryKey[1]
      return (kind === 'entries' || kind === 'stats') && typeof scope === 'string' && scopeIncludesTrack(scope, trackId)
    },
  })
  void queryClient.invalidateQueries({
    predicate: (query) => query.queryKey[0] === 'entries' && query.queryKey[1] === 'log-type',
  })
  void queryClient.invalidateQueries({ queryKey: tracksKey })
  void queryClient.invalidateQueries({ queryKey: logTypesKey(trackId) })
  if (entryId) {
    void queryClient.invalidateQueries({ queryKey: entryKey(entryId) })
  }
}

async function pause(queryClient: QueryClient, trackId: string) {
  await queryClient.cancelQueries({
    predicate: (query) => {
      const scope = query.queryKey[1]
      return query.queryKey[0] === 'entries' && typeof scope === 'string' && scopeIncludesTrack(scope, trackId)
    },
  })
  await queryClient.cancelQueries({ queryKey: tracksKey })
  await queryClient.cancelQueries({ queryKey: logTypesKey(trackId) })
}

function optimisticEntry(input: CreateEntryInput, id: string, rangeId: string | null = null): Entry {
  const now = new Date().toISOString()
  return {
    id,
    trackId: input.trackId,
    logTypeId: input.logTypeId,
    date: input.date,
    note: noteOrNull(input.note),
    createdAt: now,
    updatedAt: now,
    rangeId,
  }
}

export function useEntries(scope: string, from: string, to: string, logTypeId?: string) {
  return useQuery({
    queryKey: entriesKey(scope, from, to, logTypeId),
    queryFn: () =>
      listEntries({
        trackIds: trackIdsFromScope(scope),
        from,
        to,
        logTypeId,
      }),
    enabled: scope.length > 0 && from.length > 0 && to.length > 0,
    placeholderData: keepPreviousDataForScope(scope),
  })
}

export function useLogTypeEntries(logTypeId: string) {
  return useQuery({
    queryKey: logTypeEntriesKey(logTypeId),
    queryFn: () => listLogTypeEntries(logTypeId),
    enabled: logTypeId.length > 0,
  })
}

/** Warm the same cache `useLogTypeEntries` reads — for Stats hover / focus / pointerdown. */
export function prefetchLogTypeEntries(queryClient: QueryClient, logTypeId: string) {
  if (logTypeId.length === 0) {
    return Promise.resolve()
  }
  return queryClient.prefetchQuery({
    queryKey: logTypeEntriesKey(logTypeId),
    queryFn: () => listLogTypeEntries(logTypeId),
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
      const patch: EntryPatch = {}
      if (input.date !== input.previousDate) {
        patch.date = input.date
      }
      if (noteOrNull(input.note) !== noteOrNull(input.previousNote)) {
        patch.note = input.note
      }
      if (input.logTypeId !== input.previousLogTypeId) {
        patch.logTypeId = input.logTypeId
      }
      return updateEntry(input.id, patch)
    },
    onMutate: async (input) => {
      await pause(queryClient, input.trackId)
      const snap = snapshots(queryClient, input.trackId)
      const existing = snap.entries.flatMap(([, list]) => list ?? []).find((item) => item.id === input.id)
      const now = new Date().toISOString()
      const leavesRange = input.date !== input.previousDate || input.logTypeId !== input.previousLogTypeId
      placeEntry(queryClient, {
        id: input.id,
        trackId: input.trackId,
        logTypeId: input.logTypeId,
        date: input.date,
        note: noteOrNull(input.note),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        rangeId: leavesRange ? null : (existing?.rangeId ?? null),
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

export function useCreateEntryRange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateEntryRangeInput) =>
      createEntryRange({
        logTypeId: input.logTypeId,
        date: input.date,
        endDate: input.endDate,
        note: input.note,
      }),
    onMutate: async (input) => {
      await pause(queryClient, input.trackId)
      const snap = snapshots(queryClient, input.trackId)
      const taken = loggedDates(queryClient, input.trackId, input.logTypeId)
      const open = (inclusiveDays(input.date, input.endDate) ?? []).filter((day) => !taken.has(day))
      const optimisticIds = open.map(() => `optimistic-${crypto.randomUUID()}`)
      const rangeId = open.length >= 2 ? crypto.randomUUID() : null
      open.forEach((day, index) => {
        const id = optimisticIds[index]
        if (!id) {
          return
        }
        placeEntry(queryClient, optimisticEntry({ ...input, date: day }, id, rangeId))
      })
      bumpTrack(queryClient, input.trackId, open.length)
      bumpLogType(queryClient, input.trackId, input.logTypeId, open.length)
      return { snap, optimisticIds }
    },
    onError: (_error, input, context) => {
      if (context) {
        restore(queryClient, input.trackId, context.snap)
      }
    },
    onSuccess: (result, input, context) => {
      for (const id of context?.optimisticIds ?? []) {
        removeEntry(queryClient, input.trackId, id)
      }
      for (const entry of result.created) {
        placeEntry(queryClient, entry)
      }
      const delta = result.createdCount - (context?.optimisticIds.length ?? 0)
      if (delta !== 0) {
        bumpTrack(queryClient, input.trackId, delta)
        bumpLogType(queryClient, input.trackId, input.logTypeId, delta)
      }
    },
    onSettled: (_result, _error, input) => {
      refresh(queryClient, input.trackId)
    },
  })
}

export function useRangeMemberCount(trackId: string, date: string, rangeId: string | null) {
  return useQuery({
    queryKey: ['entry-range-count', trackId, rangeId, date] as const,
    queryFn: () => countRangeMembers(trackId, date, rangeId ?? ''),
    enabled: rangeId !== null && trackId.length > 0 && date.length > 0,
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

export function useDeleteEntryRange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: DeleteEntryRangeInput) => deleteEntryRange(input.id),
    onMutate: async (input) => {
      await pause(queryClient, input.trackId)
      const snap = snapshots(queryClient, input.trackId)
      removeRange(queryClient, input.trackId, input.rangeId)
      bumpTrack(queryClient, input.trackId, -input.count)
      bumpLogType(queryClient, input.trackId, input.logTypeId, -input.count)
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
