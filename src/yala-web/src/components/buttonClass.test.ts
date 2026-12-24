import { expect, test } from 'vitest'

import { buttonClassName } from './buttonClass.ts'

test('buttons show hover, focus-visible, and pressed states', () => {
  for (const variant of ['primary', 'quiet', 'secondary', 'danger'] as const) {
    const className = buttonClassName(variant)
    expect(className).toContain('focus-visible:outline-accent')
    expect(className).toContain('enabled:hover:')
    expect(className).toContain('enabled:active:')
  }
  expect(buttonClassName('quiet')).toContain('enabled:hover:bg-surface-2')
  expect(buttonClassName('quiet')).toContain('enabled:active:bg-surface-3')
  expect(buttonClassName('secondary')).toContain('border-line')
  expect(buttonClassName('secondary')).toContain('enabled:hover:bg-surface-2')
  expect(buttonClassName('primary')).toContain('enabled:hover:bg-accent/90')
  expect(buttonClassName('danger')).toContain('enabled:active:bg-danger/80')
})
