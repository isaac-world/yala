import { expect, test } from 'vitest'

import { copy } from '../copy.ts'
import { iconError } from './icon.ts'

test('accepts none, one emoji, or one or two letters or digits', () => {
  expect(iconError('none', '')).toBeNull()
  expect(iconError('none', '🏃')).toBeNull()
  expect(iconError('emoji', '🏃')).toBeNull()
  expect(iconError('emoji', '🏃‍♀️')).toBeNull()
  expect(iconError('text', 'Rx')).toBeNull()
  expect(iconError('text', 'R3')).toBeNull()
  expect(iconError('emoji', 'run')).toBe(copy.types.iconInvalid)
  expect(iconError('emoji', '🏃🏃')).toBe(copy.types.iconInvalid)
  expect(iconError('text', 'abc')).toBe(copy.types.iconInvalid)
  expect(iconError('text', 'R!')).toBe(copy.types.iconInvalid)
  expect(iconError('text', '')).toBe(copy.types.iconInvalid)
})
