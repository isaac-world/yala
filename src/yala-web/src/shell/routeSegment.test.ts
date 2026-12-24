import { expect, test } from 'vitest'

import { routeSegment } from './routeSegment.ts'

test('keys page transitions by the top-level route segment', () => {
  expect(routeSegment('/')).toBe('')
  expect(routeSegment('/stats')).toBe('stats')
  expect(routeSegment('/types')).toBe('types')
  expect(routeSegment('/types/abc')).toBe('types')
  expect(routeSegment('/settings')).toBe('settings')
})
