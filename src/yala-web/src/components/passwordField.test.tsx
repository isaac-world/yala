import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'

import { copy } from '../copy.ts'
import { PasswordField } from './PasswordField.tsx'

function Harness() {
  const [value, setValue] = useState('secret')
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        event.currentTarget.dataset.submitted = 'true'
      }}
    >
      <PasswordField label="New password" value={value} onChange={setValue} autoComplete="new-password" />
      <button type="submit">Save</button>
    </form>
  )
}

test('toggles visibility with an inline icon button that does not submit the form', () => {
  render(<Harness />)

  const input = screen.getByLabelText('New password')
  const showLabel = copy.auth.showPasswordFor('New password')
  const hideLabel = copy.auth.hidePasswordFor('New password')
  const toggle = screen.getByRole('button', { name: showLabel })

  expect(input).toHaveAttribute('type', 'password')
  expect(toggle).toHaveAttribute('type', 'button')
  expect(toggle).toHaveAttribute('aria-pressed', 'false')
  expect(toggle).toHaveAttribute('aria-controls', input.id)

  fireEvent.click(toggle)

  expect(input).toHaveAttribute('type', 'text')
  expect(screen.getByRole('button', { name: hideLabel })).toHaveAttribute('aria-pressed', 'true')

  const form = input.closest('form')
  expect(form).not.toBeNull()
  expect(form?.dataset.submitted).toBeUndefined()
})
