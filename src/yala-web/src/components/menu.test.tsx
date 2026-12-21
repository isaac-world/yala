import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'

import { Dropdown } from './Dropdown.tsx'
import { DropdownTrigger } from './DropdownTrigger.tsx'
import { MenuItem } from './Menu.tsx'

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <Dropdown
      open={open}
      onOpenChange={setOpen}
      label="Track"
      trigger={({ ref, menuId, toggle }) => (
        <DropdownTrigger ref={ref} open={open} menuId={menuId} onClick={toggle}>
          Tracks
        </DropdownTrigger>
      )}
    >
      <MenuItem role="menuitemcheckbox" checked>
        Alpha
      </MenuItem>
      <MenuItem role="menuitemcheckbox" checked={false}>
        Beta
      </MenuItem>
      <MenuItem disabled>Gamma</MenuItem>
    </Dropdown>
  )
}

test('menu items show hover and pressed, and the keyboard behaviour stays', async () => {
  render(<Harness />)
  const trigger = screen.getByRole('button', { name: 'Tracks' })
  expect(trigger.className).toContain('hover:bg-surface-2')
  expect(trigger.className).toContain('active:bg-surface-3')
  expect(trigger.className).toContain('focus-visible:outline-accent')
  expect(trigger.className).toContain('min-h-touch')

  fireEvent.click(trigger)
  const menu = screen.getByRole('menu', { name: 'Track' })
  const alpha = screen.getByRole('menuitemcheckbox', { name: 'Alpha' })
  const beta = screen.getByRole('menuitemcheckbox', { name: 'Beta' })
  expect(alpha.className).toContain('hover:bg-surface-2')
  expect(alpha.className).toContain('active:bg-surface-3')
  expect(alpha.className).toContain('focus-visible:outline-accent')
  await waitFor(() => expect(alpha).toHaveFocus())

  fireEvent.keyDown(menu, { key: 'ArrowDown' })
  expect(beta).toHaveFocus()
  fireEvent.keyDown(menu, { key: 'ArrowDown' })
  expect(alpha).toHaveFocus()
  fireEvent.keyDown(menu, { key: 'Home' })
  expect(alpha).toHaveFocus()
  fireEvent.keyDown(menu, { key: 'End' })
  expect(beta).toHaveFocus()
  fireEvent.keyDown(menu, { key: 'Escape' })
  expect(screen.queryByRole('menu', { name: 'Track' })).not.toBeInTheDocument()
  expect(trigger).toHaveFocus()
})
