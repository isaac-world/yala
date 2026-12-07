import { expect, test } from 'vitest'

import {
  allTracksChoice,
  applyTrackToggle,
  resolveTrackSelection,
  resetTrackSelectionForTests,
  scopeIncludesTrack,
  selectionScope,
  trackIdsFromScope,
  trackSelectionStorageKey,
  useTrackSelection,
} from './selection.ts'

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

const many = [
  { id: 'health', isDefault: false },
  { id: 'mine', isDefault: true },
  { id: 'work', isDefault: false },
  { id: 'home', isDefault: false },
  { id: 'food', isDefault: false },
]

test('resolveTrackSelection_TwoIds_UsesThoseTracksInPositionOrder', () => {
  expect(resolveTrackSelection(many, 'food,health')).toEqual({
    mode: 'tracks',
    tracks: [many[0], many[4]],
  })
})

test('resolveTrackSelection_DeletedIdInASet_DropsIt', () => {
  expect(resolveTrackSelection(many, 'work,missing')).toEqual({ mode: 'track', track: many[2] })
})

test('resolveTrackSelection_EveryRememberedTrackDeleted_UsesDefault', () => {
  expect(resolveTrackSelection(many, 'gone,missing')).toEqual({ mode: 'track', track: many[1] })
})

test('resolveTrackSelection_NoDefaultAndEveryIdDeleted_UsesFirst', () => {
  const rows = [
    { id: 'a', isDefault: false },
    { id: 'b', isDefault: false },
  ]
  expect(resolveTrackSelection(rows, 'gone,missing')).toEqual({ mode: 'track', track: rows[0] })
})

test('applyTrackToggle_FromAll_ChecksThatTrack', () => {
  expect(applyTrackToggle(many, allTracksChoice, 'work')).toBe('work')
})

test('applyTrackToggle_SecondTrack_ChecksBothInPositionOrder', () => {
  expect(applyTrackToggle(many, 'food', 'health')).toBe('health,food')
})

test('applyTrackToggle_RemovesOneOfTwo', () => {
  expect(applyTrackToggle(many, 'health,food', 'health')).toBe('food')
})

test('applyTrackToggle_LastTrack_FallsBackToAll', () => {
  expect(applyTrackToggle(many, 'work', 'work')).toBe(allTracksChoice)
})

test('selectionScope_SeveralTracks_JoinsIdsAndOmitsAll', () => {
  const selected = resolveTrackSelection(many, 'health,work')
  expect(selectionScope(selected)).toBe('health,work')
  expect(trackIdsFromScope('health,work')).toEqual(['health', 'work'])
  expect(trackIdsFromScope(allTracksChoice)).toBeUndefined()
  expect(trackIdsFromScope('')).toBeUndefined()
  expect(trackIdsFromScope('health')).toEqual(['health'])
  expect(scopeIncludesTrack(allTracksChoice, 'food')).toBe(true)
  expect(scopeIncludesTrack('health,work', 'work')).toBe(true)
  expect(scopeIncludesTrack('health,work', 'food')).toBe(false)
})

test('setChoice_SeveralTracks_PersistsTheChoice', () => {
  useTrackSelection.getState().setChoice('health,work')
  expect(useTrackSelection.getState().choice).toBe('health,work')
  expect(localStorage.getItem(trackSelectionStorageKey)).toBe('health,work')
  resetTrackSelectionForTests()
  expect(useTrackSelection.getState().choice).toBe('health,work')
  expect(resolveTrackSelection(many, useTrackSelection.getState().choice)).toEqual({
    mode: 'tracks',
    tracks: [many[0], many[2]],
  })
})
