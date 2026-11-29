import { create } from 'zustand'

type TrackChoice = {
  id: string
  isDefault: boolean
}

type TrackSelection = {
  trackId: string | null
  setTrackId: (trackId: string) => void
}

// Calendar and stats share this choice. A missing id falls back to the default track.
export const useTrackSelection = create<TrackSelection>((set) => ({
  trackId: null,
  setTrackId: (trackId) => set({ trackId }),
}))

export function resetTrackSelectionForTests() {
  useTrackSelection.setState({ trackId: null })
}

export function selectedTrack<T extends TrackChoice>(tracks: readonly T[], trackId: string | null): T | null {
  return (
    tracks.find((track) => track.id === trackId) ?? tracks.find((track) => track.isDefault) ?? tracks[0] ?? null
  )
}
