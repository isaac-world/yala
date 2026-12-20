import { expect, test } from 'vitest'

import { logTypes } from '../generated/themes.ts'
import { logTypeColor, logTypeSwatch, nextPaletteKey, paletteName } from './palette.ts'

test('names a palette key and paints it with the theme token', () => {
  expect(paletteName('Sage')).toBe('Sage')
  expect(paletteName('nope')).toBe('nope')
  expect(logTypeColor('Sage')).toEqual({
    key: 'sage',
    name: 'Sage',
    swatch: { background: 'var(--yala-color-log-sage)' },
    chip: {
      background: 'color-mix(in srgb, var(--yala-color-log-sage) 16%, var(--yala-color-surface-1))',
      borderColor: 'var(--yala-color-log-sage)',
    },
  })
  expect(logTypeColor('nope')).toEqual({
    key: null,
    name: 'nope',
    swatch: { background: 'var(--yala-color-surface-3)' },
    chip: {
      background: 'color-mix(in srgb, var(--yala-color-surface-3) 16%, var(--yala-color-surface-1))',
      borderColor: 'var(--yala-color-surface-3)',
    },
  })
  expect(logTypeSwatch('sage')).toEqual(logTypeColor('sage').swatch)
  expect(logTypeSwatch('nope')).toEqual({ background: 'var(--yala-color-surface-3)' })
})

test('picks the least-used palette key in token order', () => {
  expect(nextPaletteKey([])).toBe('sage')
  expect(nextPaletteKey(['sage', 'Sage'])).toBe('lilac')
  expect(nextPaletteKey(logTypes.map((item) => item.id))).toBe('sage')
  expect(nextPaletteKey(['sage', 'lilac', 'amber', 'slate', 'lake', 'clay', 'rose'])).toBe('olive')
})
