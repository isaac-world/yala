import { expect, test } from 'vitest'

import { markersForDay, type MarkerLogType } from './markers.ts'

function type(partial: Partial<MarkerLogType> & Pick<MarkerLogType, 'id' | 'name' | 'position'>): MarkerLogType {
  return {
    color: 'sage',
    iconKind: 'none',
    iconValue: null,
    ...partial,
  }
}

const types = [
  type({ id: 'run', name: 'Run', color: 'sage', iconKind: 'emoji', iconValue: '🏃', position: 0 }),
  type({ id: 'sleep', name: 'Sleep', color: 'lilac', iconKind: 'emoji', iconValue: '😴', position: 1 }),
  type({ id: 'meds', name: 'Meds', color: 'amber', iconKind: 'text', iconValue: 'Rx', position: 2 }),
  type({ id: 'read', name: 'Read', color: 'lake', position: 3 }),
  type({ id: 'water', name: 'Water', color: 'rose', iconKind: 'emoji', iconValue: '💧', position: 4 }),
]

test('markersForDay keeps one marker per log type, in position order', () => {
  const markers = markersForDay(['sleep', 'run', 'run'], types, 3)
  expect(markers.shown.map((marker) => marker.name)).toEqual(['Run', 'Sleep'])
  expect(markers.shown[0]).toMatchObject({ icon: '🏃', color: 'sage' })
  expect(markers.overflow).toBe(0)
  expect(markersForDay(['read'], types, 3).shown[0]?.icon).toBeNull()
})

test('markersForDay uses an emoji or a colored dot, never both', () => {
  expect(markersForDay(['run'], types, 3).shown[0]).toMatchObject({ icon: '🏃', color: 'sage' })
  expect(markersForDay(['meds'], types, 3).shown[0]).toMatchObject({ icon: null, color: 'amber' })
  expect(markersForDay(['read'], types, 3).shown[0]).toMatchObject({ icon: null, color: 'lake' })
  const blank = type({ id: 'blank', name: 'Blank', iconKind: 'emoji', iconValue: '  ', position: 9 })
  expect(markersForDay(['blank'], [blank], 3).shown[0]?.icon).toBeNull()
})

test('markersForDay collapses extras into an overflow count', () => {
  const markers = markersForDay(['water', 'meds', 'run', 'read', 'sleep', 'missing'], types, 3)
  expect(markers.shown.map((marker) => marker.id)).toEqual(['run', 'sleep', 'meds'])
  expect(markers.overflow).toBe(2)
  expect(markersForDay(['run'], types, 0)).toEqual({ shown: [], overflow: 1 })
})
