import { expect, test } from 'vitest'

import { selectedTrack } from './selection.ts'

const tracks = [
  { id: 'health', isDefault: false },
  { id: 'mine', isDefault: true },
]

test('selectedTrack_NoChoice_UsesDefault', () => {
  expect(selectedTrack(tracks, null)?.id).toBe('mine')
})

test('selectedTrack_UnknownId_UsesDefault', () => {
  expect(selectedTrack(tracks, 'missing')?.id).toBe('mine')
})

test('selectedTrack_KnownId_UsesThatTrack', () => {
  expect(selectedTrack(tracks, 'health')?.id).toBe('health')
})

test('selectedTrack_NoDefault_UsesFirst', () => {
  expect(selectedTrack([{ id: 'only', isDefault: false }], null)?.id).toBe('only')
})

test('selectedTrack_NoTracks_ReturnsNull', () => {
  expect(selectedTrack([], null)).toBeNull()
})
