import { expect, test } from 'vitest'

import { allTracksChoice, resolveTrackSelection, resetTrackSelectionForTests, trackSelectionStorageKey, useTrackSelection } from './selection.ts'

const tracks = [
  { id: 'health', isDefault: false },
  { id: 'mine', isDefault: true },
]

test('resolveTrackSelection_NoChoice_UsesDefault', () => {
  expect(resolveTrackSelection(tracks, null)).toEqual({ mode: 'track', track: tracks[1] })
})

test('resolveTrackSelection_UnknownId_UsesDefault', () => {
  expect(resolveTrackSelection(tracks, 'missing')).toEqual({ mode: 'track', track: tracks[1] })
})

test('resolveTrackSelection_KnownId_UsesThatTrack', () => {
  expect(resolveTrackSelection(tracks, 'health')).toEqual({ mode: 'track', track: tracks[0] })
})

test('resolveTrackSelection_All_UsesAll', () => {
  expect(resolveTrackSelection(tracks, allTracksChoice)).toEqual({ mode: 'all' })
})

test('resolveTrackSelection_NoDefault_UsesFirst', () => {
  const only = { id: 'only', isDefault: false }
  expect(resolveTrackSelection([only], null)).toEqual({ mode: 'track', track: only })
})

test('resolveTrackSelection_NoTracks_ReturnsEmpty', () => {
  expect(resolveTrackSelection([], allTracksChoice)).toEqual({ mode: 'empty' })
  expect(resolveTrackSelection([], null)).toEqual({ mode: 'empty' })
})

test('setAllTracks_PersistsTheChoice', () => {
  useTrackSelection.getState().setAllTracks()
  expect(useTrackSelection.getState().choice).toBe(allTracksChoice)
  expect(localStorage.getItem(trackSelectionStorageKey)).toBe(allTracksChoice)
  localStorage.setItem(trackSelectionStorageKey, 'health')
  resetTrackSelectionForTests()
  expect(useTrackSelection.getState().choice).toBe('health')
})
