import { expect, test } from 'vitest'

import { logTypes } from '../generated/themes.ts'
import { logTypeSwatch, nextPaletteKey, paletteName } from './palette.ts'

test('names a palette key and paints it with the theme token', () => {
  expect(paletteName('Sage')).toBe('Sage')
  expect(paletteName('nope')).toBe('nope')
  expect(logTypeSwatch('sage')).toEqual({ background: 'var(--yala-color-log-sage)' })
  expect(logTypeSwatch('nope')).toEqual({ background: 'var(--yala-color-surface-3)' })
})

test('picks the least-used palette key in token order', () => {
  expect(nextPaletteKey([])).toBe('sage')
  expect(nextPaletteKey(['sage', 'Sage'])).toBe('lilac')
  expect(nextPaletteKey(logTypes.map((item) => item.id))).toBe('sage')
  expect(nextPaletteKey(['sage', 'lilac', 'amber', 'slate', 'lake', 'clay', 'rose'])).toBe('olive')
})
