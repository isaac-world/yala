import type { ButtonHTMLAttributes, Ref } from 'react'

import { accountTriggerClass, dropdownSelectClass, dropdownTriggerClass } from './menuStyles.ts'

type DropdownTriggerVariant = 'quiet' | 'select' | 'account'

type DropdownTriggerProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  open: boolean
  menuId?: string
  variant?: DropdownTriggerVariant
  ref?: Ref<HTMLButtonElement>
}

const variantClass: Record<DropdownTriggerVariant, string> = {
  quiet: dropdownTriggerClass,
  select: dropdownSelectClass,
  account: accountTriggerClass,
}

export function DropdownTrigger({
  open,
  menuId,
  variant = 'quiet',
  className = '',
  ref,
  ...props
}: DropdownTriggerProps) {
  const selectFill = variant === 'select' ? (open ? 'bg-surface-2' : 'bg-canvas') : ''
  const accountFill = variant === 'account' && open ? 'bg-surface-2' : ''
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      className={`${variantClass[variant]} ${selectFill} ${accountFill} ${className}`}
    />
  )
}
