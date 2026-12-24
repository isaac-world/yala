import type { ButtonHTMLAttributes, Ref } from 'react'
import type { LinkProps } from 'react-router'
import { Link } from 'react-router'

import { menuItemClass } from './menuStyles.ts'

type MenuRole = 'menuitem' | 'menuitemcheckbox' | 'menuitemradio'

type MenuItemProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  role?: MenuRole
  checked?: boolean
  ref?: Ref<HTMLButtonElement>
}

function withDefaultWidth(className: string) {
  return /\bw-/.test(className) ? className : `w-full ${className}`
}

export function MenuItem({
  role = 'menuitem',
  checked = false,
  className = '',
  tabIndex = -1,
  ref,
  ...props
}: MenuItemProps) {
  const selectable = role !== 'menuitem'
  const selected = selectable && checked
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      role={role}
      aria-checked={selectable ? checked : undefined}
      tabIndex={tabIndex}
      className={`${menuItemClass} ${selected ? 'bg-surface-2 font-medium' : ''} ${withDefaultWidth(className)}`}
    />
  )
}

export function MenuLink({ className = '', tabIndex = -1, ...props }: LinkProps) {
  return (
    <Link
      {...props}
      role="menuitem"
      tabIndex={tabIndex}
      className={`${menuItemClass} ${withDefaultWidth(className)}`}
    />
  )
}
