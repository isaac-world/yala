import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'

import { menuItemSelector, menuPanelClass } from './menuStyles.ts'

function usePopup(
  open: boolean,
  onClose: () => void,
  wrapperRef: RefObject<HTMLDivElement | null>,
  triggerRef: RefObject<HTMLButtonElement | null>,
  menuRef: RefObject<HTMLDivElement | null>,
) {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) {
      return
    }
    const wrapper = wrapperRef.current

    function onFocusIn(event: FocusEvent) {
      const target = event.target
      if (target instanceof Node && wrapper?.contains(target)) {
        return
      }
      onCloseRef.current()
    }

    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      onCloseRef.current()
      triggerRef.current?.focus()
    }

    function onPointer(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && wrapper?.contains(target)) {
        return
      }
      onCloseRef.current()
    }

    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    const menu = menuRef.current
    const items = menuItems(menu)
    const current = items.find((item) => item.getAttribute('aria-checked') === 'true')
    ;(current ?? items[0])?.focus()

    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open, menuRef, triggerRef, wrapperRef])
}

function menuItems(menu: HTMLElement | null) {
  if (!menu) {
    return []
  }
  return [...menu.querySelectorAll<HTMLElement>(menuItemSelector)].filter((item) => {
    if (item instanceof HTMLButtonElement && item.disabled) {
      return false
    }
    return item.getAttribute('aria-disabled') !== 'true'
  })
}

function moveIndex(key: string, index: number, count: number) {
  if (count === 0) {
    return null
  }
  if (key === 'ArrowDown') {
    return (index + 1) % count
  }
  if (key === 'ArrowUp') {
    return (index - 1 + count) % count
  }
  if (key === 'Home') {
    return 0
  }
  if (key === 'End') {
    return count - 1
  }
  return null
}

function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
  const items = menuItems(event.currentTarget)
  const next = moveIndex(event.key, items.indexOf(document.activeElement as HTMLElement), items.length)
  if (next === null) {
    return
  }
  event.preventDefault()
  items[next]?.focus()
}

export type DropdownTriggerApi = {
  ref: RefObject<HTMLButtonElement | null>
  menuId: string
  toggle: () => void
}

type DropdownProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  describedBy?: string
  align?: 'start' | 'end'
  className?: string
  trigger: (api: DropdownTriggerApi) => ReactNode
  children: ReactNode
}

export function Dropdown({
  open,
  onOpenChange,
  label,
  describedBy,
  align = 'start',
  className = '',
  trigger,
  children,
}: DropdownProps) {
  const menuId = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  usePopup(open, () => onOpenChange(false), wrapperRef, triggerRef, menuRef)

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {trigger({ ref: triggerRef, menuId, toggle: () => onOpenChange(!open) })}
      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          aria-describedby={describedBy}
          onKeyDown={onMenuKeyDown}
          className={`${menuPanelClass} ${align === 'end' ? 'end-0' : 'start-0'}`}
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}
