import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { Link } from 'react-router'

import { useAuthStatus, useLogout } from '../auth/hooks.ts'
import { BrandMark, Wordmark } from '../components/BrandMark.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { useTracks } from '../tracks/hooks.ts'
import { applyTrackToggle, resolveTrackSelection, useTrackSelection } from '../tracks/selection.ts'

const menuItemSelector = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]'

const barButtonClass =
  'inline-flex min-h-touch min-w-0 max-w-full items-center gap-2 rounded-md bg-transparent ps-3 pe-3 text-body text-ink transition-colors duration-fast ease-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:text-tertiary'

const menuItemClass =
  'flex min-h-touch w-full min-w-0 items-center gap-2 rounded-md ps-3 pe-3 text-start text-body text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const menuPanelClass =
  'absolute top-full z-10 mt-1 flex max-h-[calc(var(--spacing-14)*6)] w-max max-w-[calc(100vw-var(--spacing-8))] flex-col gap-1 overflow-auto rounded-md border border-line bg-surface-1 p-1'

function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5 9.5 17 19 7" />
    </svg>
  )
}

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
    const current = menu?.querySelector<HTMLElement>('[aria-checked="true"]')
    const first = menu?.querySelector<HTMLElement>(menuItemSelector)
    ;(current ?? first)?.focus()

    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open, menuRef, triggerRef, wrapperRef])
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
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>(menuItemSelector)]
  const next = moveIndex(event.key, items.indexOf(document.activeElement as HTMLElement), items.length)
  if (next === null) {
    return
  }
  event.preventDefault()
  items[next]?.focus()
}

function MenuPanel({
  id,
  label,
  describedBy,
  menuRef,
  align,
  children,
}: {
  id: string
  label: string
  describedBy?: string
  menuRef: RefObject<HTMLDivElement | null>
  align: 'start' | 'end'
  children: ReactNode
}) {
  return (
    <div
      ref={menuRef}
      id={id}
      role="menu"
      aria-label={label}
      aria-describedby={describedBy}
      onKeyDown={onMenuKeyDown}
      className={`${menuPanelClass} ${align === 'end' ? 'end-0' : 'start-0'}`}
    >
      {children}
    </div>
  )
}

function TrackSwitcher({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const menuId = useId()
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const setChoice = useTrackSelection((state) => state.setChoice)
  const setAllTracks = useTrackSelection((state) => state.setAllTracks)
  const view = resolveTrackSelection(tracks, choice)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  usePopup(open && tracks.length > 0, () => onOpenChange(false), wrapperRef, triggerRef, menuRef)

  if (tracksQuery.isLoading) {
    return <Skeleton className="h-4 w-24" />
  }
  if (view.mode === 'empty') {
    return null
  }

  const label =
    view.mode === 'all'
      ? copy.shell.all
      : view.mode === 'track'
        ? view.track.name
        : copy.shell.tracks(view.tracks.length)
  const allChecked = view.mode === 'all'
  const checked = new Set(
    view.mode === 'track' ? [view.track.id] : view.mode === 'tracks' ? view.tracks.map((track) => track.id) : [],
  )

  return (
    <div ref={wrapperRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${copy.shell.track}, ${label}`}
        onClick={() => onOpenChange(!open)}
        className={barButtonClass}
      >
        <span className="truncate">{label}</span>
        <Chevron />
      </button>
      {open ? (
        <MenuPanel id={menuId} label={copy.shell.track} menuRef={menuRef} align="start">
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={allChecked}
            tabIndex={-1}
            onClick={() => {
              if (!allChecked) {
                setAllTracks()
              }
            }}
            className={`${menuItemClass} ${allChecked ? 'bg-surface-2 font-medium' : ''}`}
          >
            {allChecked ? <Check /> : <span className="size-4 shrink-0" aria-hidden="true" />}
            <span className="min-w-0 break-words">{copy.shell.all}</span>
          </button>
          {tracks.map((track) => {
            const trackChecked = checked.has(track.id)
            return (
              <button
                key={track.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={trackChecked}
                tabIndex={-1}
                onClick={() => setChoice(applyTrackToggle(tracks, choice, track.id))}
                className={`${menuItemClass} ${trackChecked ? 'bg-surface-2 font-medium' : ''}`}
              >
                {trackChecked ? <Check /> : <span className="size-4 shrink-0" aria-hidden="true" />}
                <span className="min-w-0 break-words">{track.name}</span>
              </button>
            )
          })}
        </MenuPanel>
      ) : null}
    </div>
  )
}

function AccountMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const menuId = useId()
  const emailId = useId()
  const status = useAuthStatus()
  const logout = useLogout()
  const email = status.data?.email
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  usePopup(open && Boolean(email), () => onOpenChange(false), wrapperRef, triggerRef, menuRef)

  if (!email) {
    return null
  }

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => onOpenChange(!open)}
        className={`${barButtonClass} shrink-0`}
      >
        {copy.auth.account}
      </button>
      {open ? (
        <MenuPanel id={menuId} label={copy.auth.account} describedBy={emailId} menuRef={menuRef} align="end">
          <p id={emailId} className="max-w-full break-words ps-3 pe-3 py-2 text-small text-muted">
            {email}
          </p>
          <Link
            role="menuitem"
            tabIndex={-1}
            to="/settings"
            onClick={() => onOpenChange(false)}
            className={menuItemClass}
          >
            {copy.nav.settings}
          </Link>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              onOpenChange(false)
              logout.mutate()
            }}
            disabled={logout.isPending}
            className={menuItemClass}
          >
            {copy.auth.signOut}
          </button>
        </MenuPanel>
      ) : null}
    </div>
  )
}

export function TopBar() {
  const [menu, setMenu] = useState<'track' | 'account' | null>(null)

  return (
    <header className="relative z-10 flex min-h-touch flex-wrap items-center gap-2 border-b border-line bg-surface-1 ps-3 pe-2">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <BrandMark />
          <Wordmark />
        </div>
        <TrackSwitcher open={menu === 'track'} onOpenChange={(next) => setMenu(next ? 'track' : null)} />
      </div>
      <AccountMenu open={menu === 'account'} onOpenChange={(next) => setMenu(next ? 'account' : null)} />
    </header>
  )
}
