import type { ButtonHTMLAttributes, Ref } from 'react'
import type { LinkProps } from 'react-router'
import { Link } from 'react-router'

import { menuItemClass, menuItemDangerClass } from './menuStyles.ts'

type MenuRole = 'menuitem' | 'menuitemcheckbox' | 'menuitemradio'
type MenuItemTone = 'default' | 'danger'

type MenuItemProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  role?: MenuRole
  checked?: boolean
  tone?: MenuItemTone
  ref?: Ref<HTMLButtonElement>
}

function withDefaultWidth(className: string) {
  return /\bw-/.test(className) ? className : `w-full ${className}`
}

export function MenuItem({
  role = 'menuitem',
  checked = false,
  tone = 'default',
  className = '',
  tabIndex = -1,
  ref,
  ...props
}: MenuItemProps) {
  const selectable = role !== 'menuitem'
  const selected = selectable && checked
  const base = tone === 'danger' ? menuItemDangerClass : menuItemClass
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      role={role}
      aria-checked={selectable ? checked : undefined}
      tabIndex={tabIndex}
      className={`${base} ${selected ? 'bg-surface-2 font-medium' : ''} ${withDefaultWidth(className)}`}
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
