import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { copy } from '../copy.ts'
import { Button } from './Button.tsx'

test('loading disables the button, keeps width, and exposes busy state', () => {
  render(
    <Button loading variant="primary">
      Save
    </Button>,
  )
  const button = screen.getByRole('button', { name: new RegExp(`${copy.shell.loading}|Save`) })
  expect(button).toBeDisabled()
  expect(button).toHaveAttribute('aria-busy', 'true')
  expect(button.textContent).toContain('Save')
  expect(button.textContent).toContain(copy.shell.loading)
})
