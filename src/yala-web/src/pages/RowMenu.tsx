import type { ReactNode } from 'react'

import { Dropdown, type DropdownTriggerApi } from '../components/Dropdown.tsx'
import { DropdownTrigger } from '../components/DropdownTrigger.tsx'
import { copy } from '../copy.ts'

function MoreIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-icon shrink-0"
      aria-hidden="true"
      fill="currentColor"
    >
      <circle cx="6" cy="12" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="18" cy="12" r="1.75" />
    </svg>
  )
}

type RowMenuProps = {
  name: string
  triggerId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export function RowMenu({ name, triggerId, open, onOpenChange, children }: RowMenuProps) {
  const label = copy.types.moreActionsName(name)
  return (
    <Dropdown
      open={open}
      onOpenChange={onOpenChange}
      label={label}
      align="end"
      className="shrink-0"
      trigger={(api: DropdownTriggerApi) => (
        <DropdownTrigger
          ref={api.ref}
          id={triggerId}
          open={open}
          menuId={api.menuId}
          aria-label={label}
          className="min-w-touch justify-center px-0 text-muted hover:text-ink"
          onClick={api.toggle}
        >
          <MoreIcon />
        </DropdownTrigger>
      )}
    >
      {children}
    </Dropdown>
  )
}
