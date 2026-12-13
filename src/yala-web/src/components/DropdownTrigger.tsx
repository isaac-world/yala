import type { ButtonHTMLAttributes, Ref } from 'react'

import { dropdownTriggerClass } from './menuStyles.ts'

type DropdownTriggerProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  open: boolean
  menuId?: string
  ref?: Ref<HTMLButtonElement>
}

export function DropdownTrigger({
  open,
  menuId,
  className = '',
  ref,
  ...props
}: DropdownTriggerProps) {
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      className={`${dropdownTriggerClass} ${className}`}
    />
  )
}
