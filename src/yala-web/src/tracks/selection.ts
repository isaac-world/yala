import { create } from 'zustand'

type TrackChoice = {
  id: string
  isDefault: boolean
}

export const trackSelectionStorageKey = 'yala.track'

// Sent as the query scope. The entries and stats requests omit trackId for this choice.
export const allTracksChoice = 'all'

type TrackSelection = {
  choice: string | null
  setTrack: (trackId: string) => void
  setAllTracks: () => void
}

export type TrackView<T> = { mode: 'empty' } | { mode: 'all' } | { mode: 'track'; track: T }

function readStoredChoice(): string | null {
  try {
    const raw = localStorage.getItem(trackSelectionStorageKey)
    return raw && raw.length > 0 ? raw : null
  } catch {
    return null
  }
}

function writeStoredChoice(choice: string) {
  try {
    localStorage.setItem(trackSelectionStorageKey, choice)
  } catch {
    // A full disk or private mode keeps the choice for this visit only.
  }
}

// Calendar and stats share this choice. Nothing stored opens the default track.
export const useTrackSelection = create<TrackSelection>((set) => ({
  choice: readStoredChoice(),
  setTrack: (trackId) => {
    writeStoredChoice(trackId)
    set({ choice: trackId })
  },
  setAllTracks: () => {
    writeStoredChoice(allTracksChoice)
    set({ choice: allTracksChoice })
  },
}))

export function resetTrackSelectionForTests() {
  useTrackSelection.setState({ choice: readStoredChoice() })
}

export function resolveTrackSelection<T extends TrackChoice>(tracks: readonly T[], choice: string | null): TrackView<T> {
  if (tracks.length === 0) {
    return { mode: 'empty' }
  }
  if (choice === allTracksChoice) {
    return { mode: 'all' }
  }
  const track =
    tracks.find((item) => item.id === choice) ?? tracks.find((item) => item.isDefault) ?? tracks[0] ?? null
  return track ? { mode: 'track', track } : { mode: 'empty' }
}
