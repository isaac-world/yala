import { expect, test } from 'vitest'

import { menuDividerClass, menuItemClass, menuItemDangerClass } from './menuStyles.ts'

test('menu items share layout and keep a distinct danger tone', () => {
  expect(menuItemClass).toContain('text-ink')
  expect(menuItemClass).toContain('hover:bg-surface-2')
  expect(menuItemClass).toContain('focus-visible:outline-accent')

  expect(menuItemDangerClass).toContain('text-danger')
  expect(menuItemDangerClass).toContain('hover:bg-danger/10')
  expect(menuItemDangerClass).toContain('active:bg-danger/15')
  expect(menuItemDangerClass).toContain('focus-visible:outline-accent')
  expect(menuItemDangerClass).not.toContain('text-ink')
  expect(menuItemDangerClass).not.toContain('hover:bg-surface-2')

  expect(menuDividerClass).toContain('border-line')
})
