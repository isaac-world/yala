import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createLogType,
  createTrack,
  deleteLogType,
  deleteTrack,
  listLogTypes,
  listTracks,
  logTypesKey,
  reorderLogTypes,
  reorderTracks,
  tracksKey,
  updateLogType,
  updateTrack,
  type LogTypeWrite,
  type TrackPatch,
} from '../api/tracksApi.ts'

function useRefreshTracks() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: tracksKey })
}

export function useTracks() {
  return useQuery({
    queryKey: tracksKey,
    queryFn: listTracks,
  })
}

export function useCreateTrack() {
  const refresh = useRefreshTracks()
  return useMutation({
    mutationFn: async (name: string) => {
      const created = await createTrack(name)
      await refresh()
      return created
    },
  })
}

export function useUpdateTrack() {
  const refresh = useRefreshTracks()
  return useMutation({
    mutationFn: async (input: { id: string; patch: TrackPatch }) => {
      const updated = await updateTrack(input.id, input.patch)
      await refresh()
      return updated
    },
  })
}

export function useDeleteTrack() {
  const refresh = useRefreshTracks()
  return useMutation({
    mutationFn: async (id: string) => {
      await deleteTrack(id)
      await refresh()
    },
  })
}

export function useReorderTracks() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (trackIds: string[]) => {
      const tracks = await reorderTracks(trackIds)
      queryClient.setQueryData(tracksKey, tracks)
      return tracks
    },
  })
}

export function useLogTypes(trackId: string) {
  return useQuery({
    queryKey: logTypesKey(trackId),
    queryFn: () => listLogTypes(trackId),
    enabled: trackId.length > 0,
  })
}

export function useLogTypesForTracks(trackIds: readonly string[]) {
  return useQueries({
    queries: trackIds.map((trackId) => ({
      queryKey: logTypesKey(trackId),
      queryFn: () => listLogTypes(trackId),
      enabled: trackId.length > 0,
    })),
  })
}

export function useCreateLogType() {
  const refresh = useRefreshTracks()
  return useMutation({
    mutationFn: async ({ trackId, ...input }: { trackId: string } & LogTypeWrite) => {
      const created = await createLogType(trackId, input)
      await refresh()
      return created
    },
  })
}

export function useUpdateLogType() {
  const refresh = useRefreshTracks()
  return useMutation({
    mutationFn: async ({ id, ...input }: { id: string } & LogTypeWrite) => {
      const updated = await updateLogType(id, input)
      await refresh()
      return updated
    },
  })
}

export function useDeleteLogType() {
  const refresh = useRefreshTracks()
  return useMutation({
    mutationFn: async (id: string) => {
      await deleteLogType(id)
      await refresh()
    },
  })
}

export function useReorderLogTypes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { trackId: string; logTypeIds: string[] }) => {
      const logTypes = await reorderLogTypes(input.trackId, input.logTypeIds)
      queryClient.setQueryData(logTypesKey(input.trackId), logTypes)
      return logTypes
    },
  })
}
