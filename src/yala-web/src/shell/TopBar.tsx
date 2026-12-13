import { useId, useState } from 'react'

import { useAuthStatus, useLogout } from '../auth/hooks.ts'
import { BrandMark, Wordmark } from '../components/BrandMark.tsx'
import { Dropdown, type DropdownTriggerApi } from '../components/Dropdown.tsx'
import { DropdownTrigger } from '../components/DropdownTrigger.tsx'
import { MenuItem, MenuLink } from '../components/Menu.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { useTracks } from '../tracks/hooks.ts'
import { applyTrackToggle, resolveTrackSelection, useTrackSelection } from '../tracks/selection.ts'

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

function TrackMark({ checked }: { checked: boolean }) {
  if (checked) {
    return <Check />
  }
  return <span className="size-4 shrink-0" aria-hidden="true" />
}

function TrackSwitcher({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const setChoice = useTrackSelection((state) => state.setChoice)
  const setAllTracks = useTrackSelection((state) => state.setAllTracks)
  const view = resolveTrackSelection(tracks, choice)

  if (tracksQuery.isLoading) {
    return <Skeleton className="h-4 w-[calc(var(--spacing-6)*4)]" />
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
    <Dropdown
      open={open}
      onOpenChange={onOpenChange}
      label={copy.shell.track}
      align="start"
      className="min-w-[min(100%,max-content)] max-w-full"
      trigger={(api: DropdownTriggerApi) => (
        <DropdownTrigger
          ref={api.ref}
          open={open}
          menuId={api.menuId}
          aria-label={`${copy.shell.track}, ${label}`}
          className="w-full"
          onClick={api.toggle}
        >
          <span className="min-w-0 truncate">{label}</span>
          <Chevron />
        </DropdownTrigger>
      )}
    >
      <MenuItem
        role="menuitemcheckbox"
        checked={allChecked}
        onClick={() => {
          if (!allChecked) {
            setAllTracks()
          }
        }}
      >
        <TrackMark checked={allChecked} />
        <span className="min-w-0 break-words">{copy.shell.all}</span>
      </MenuItem>
      {tracks.map((track) => {
        const trackChecked = checked.has(track.id)
        return (
          <MenuItem
            key={track.id}
            role="menuitemcheckbox"
            checked={trackChecked}
            onClick={() => setChoice(applyTrackToggle(tracks, choice, track.id))}
          >
            <TrackMark checked={trackChecked} />
            <span className="min-w-0 break-words">{track.name}</span>
          </MenuItem>
        )
      })}
    </Dropdown>
  )
}

function AccountMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const emailId = useId()
  const status = useAuthStatus()
  const logout = useLogout()
  const email = status.data?.email

  if (!email) {
    return null
  }

  return (
    <Dropdown
      open={open}
      onOpenChange={onOpenChange}
      label={copy.auth.account}
      describedBy={emailId}
      align="end"
      className="shrink-0"
      trigger={(api) => (
        <DropdownTrigger ref={api.ref} open={open} menuId={api.menuId} className="shrink-0" onClick={api.toggle}>
          {copy.auth.account}
        </DropdownTrigger>
      )}
    >
      <p id={emailId} className="max-w-full break-words ps-3 pe-3 py-2 text-small text-muted">
        {email}
      </p>
      <MenuLink to="/settings" onClick={() => onOpenChange(false)}>
        {copy.nav.settings}
      </MenuLink>
      <MenuItem
        onClick={() => {
          onOpenChange(false)
          logout.mutate()
        }}
        disabled={logout.isPending}
      >
        {copy.auth.signOut}
      </MenuItem>
    </Dropdown>
  )
}

export function TopBar() {
  const [menu, setMenu] = useState<'track' | 'account' | null>(null)

  return (
    <header className="relative z-10 flex min-h-touch flex-wrap items-center gap-2 border-b border-line bg-surface-1 ps-3 pe-2">
      <div className="flex min-w-[min(100%,max-content)] max-w-full flex-1 flex-wrap items-center gap-3">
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
