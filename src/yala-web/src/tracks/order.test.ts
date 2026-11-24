import { expect, test } from 'vitest'

import { movedIds } from './order.ts'

test('moves an id up or down and refuses the ends', () => {
  expect(movedIds(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
  expect(movedIds(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b'])
  expect(movedIds(['a', 'b'], 0, -1)).toBeNull()
  expect(movedIds(['a', 'b'], 1, 1)).toBeNull()
})
