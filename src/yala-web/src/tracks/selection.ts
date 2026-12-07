import { create } from 'zustand'

type TrackChoice = {
  id: string
  isDefault: boolean
}

export const trackSelectionStorageKey = 'yala.track'

// Query scope for every track. Entries and stats omit trackId for this choice.
export const allTracksChoice = 'all'

type TrackSelection = {
  choice: string | null
  setChoice: (choice: string) => void
  setAllTracks: () => void
}

export type TrackView<T> =
  | { mode: 'empty' }
  | { mode: 'all' }
  | { mode: 'track'; track: T }
  | { mode: 'tracks'; tracks: T[] }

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
// Several ids, separated by commas, are the checked tracks.
export const useTrackSelection = create<TrackSelection>((set) => ({
  choice: readStoredChoice(),
  setChoice: (choice) => {
    writeStoredChoice(choice)
    set({ choice })
  },
  setAllTracks: () => {
    writeStoredChoice(allTracksChoice)
    set({ choice: allTracksChoice })
  },
}))

export function resetTrackSelectionForTests() {
  useTrackSelection.setState({ choice: readStoredChoice() })
}

function defaultTrack<T extends TrackChoice>(tracks: readonly T[]): T | null {
  return tracks.find((track) => track.isDefault) ?? tracks[0] ?? null
}

function matchingTracks<T extends TrackChoice>(tracks: readonly T[], choice: string): T[] {
  const ids = new Set(choice.split(',').filter((id) => id.length > 0))
  return tracks.filter((track) => ids.has(track.id))
}

export function resolveTrackSelection<T extends TrackChoice>(tracks: readonly T[], choice: string | null): TrackView<T> {
  if (tracks.length === 0) {
    return { mode: 'empty' }
  }
  if (choice === allTracksChoice) {
    return { mode: 'all' }
  }
  if (choice) {
    const selected = matchingTracks(tracks, choice)
    if (selected.length > 1) {
      return { mode: 'tracks', tracks: selected }
    }
    const only = selected[0]
    if (only) {
      return { mode: 'track', track: only }
    }
  }
  const track = defaultTrack(tracks)
  return track ? { mode: 'track', track } : { mode: 'empty' }
}

// Checking a track leaves All. Unchecking the last track returns to All.
export function applyTrackToggle<T extends TrackChoice>(
  tracks: readonly T[],
  choice: string | null,
  trackId: string,
): string {
  const view = resolveTrackSelection(tracks, choice)
  const current =
    view.mode === 'track' ? [view.track.id] : view.mode === 'tracks' ? view.tracks.map((track) => track.id) : []
  const next = new Set(current)
  if (next.has(trackId)) {
    next.delete(trackId)
  } else {
    next.add(trackId)
  }
  const ordered = tracks.filter((track) => next.has(track.id)).map((track) => track.id)
  if (ordered.length === 0) {
    return allTracksChoice
  }
  return ordered.join(',')
}

export function selectionScope<T extends { id: string }>(view: TrackView<T>): string {
  if (view.mode === 'all') {
    return allTracksChoice
  }
  if (view.mode === 'track') {
    return view.track.id
  }
  if (view.mode === 'tracks') {
    return view.tracks.map((track) => track.id).join(',')
  }
  return ''
}

export function trackIdsFromScope(scope: string): readonly string[] | undefined {
  if (scope.length === 0 || scope === allTracksChoice) {
    return undefined
  }
  return scope.split(',')
}

export function scopeIncludesTrack(scope: string, trackId: string): boolean {
  if (scope === allTracksChoice) {
    return true
  }
  return scope.split(',').includes(trackId)
}
