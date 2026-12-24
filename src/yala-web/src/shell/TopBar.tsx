import { useId, useState } from 'react'

import { useAuthStatus, useLogout } from '../auth/hooks.ts'
import { BrandMark, Wordmark } from '../components/BrandMark.tsx'
import { Dropdown, type DropdownTriggerApi } from '../components/Dropdown.tsx'
import { DropdownTrigger } from '../components/DropdownTrigger.tsx'
import { MenuItem, MenuLink } from '../components/Menu.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { themes, type Mode } from '../generated/themes.ts'
import { modeOptions, useAppearance } from '../theme/appearance.ts'
import { useTracks } from '../tracks/hooks.ts'
import { applyTrackToggle, resolveTrackSelection, useTrackSelection } from '../tracks/selection.ts'

const modeLabels: Record<Mode, string> = {
  light: copy.settings.light,
  dark: copy.settings.dark,
  system: copy.settings.system,
}

function initialsFromEmail(email: string): string {
  const local = email.trim().split('@')[0] ?? ''
  const parts = local.split(/[._+-]+/).filter((part) => part.length > 0)
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase()
  }
  const letters = (parts[0] ?? '').replace(/[^0-9A-Za-z]/g, '')
  if (letters.length >= 2) {
    return letters.slice(0, 2).toUpperCase()
  }
  if (letters.length === 1) {
    return letters.toUpperCase()
  }
  return '?'
}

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

function AppearanceChoice({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string
  value: string
  options: { id: string; label: string }[]
  onChange: (id: string) => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="max-w-full break-words ps-3 pe-3 pt-1 text-small text-muted">{legend}</p>
      <div className="flex min-w-0 flex-wrap gap-1">
        {options.map((option) => {
          const checked = value === option.id
          return (
            <MenuItem
              key={option.id}
              role="menuitemradio"
              checked={checked}
              aria-label={`${legend}, ${option.label}`}
              className="w-auto shrink-0 justify-center px-3"
              onClick={() => onChange(option.id)}
            >
              <span className="whitespace-nowrap">{option.label}</span>
            </MenuItem>
          )
        })}
      </div>
    </div>
  )
}

function AppearanceControls() {
  const theme = useAppearance((state) => state.theme)
  const mode = useAppearance((state) => state.mode)
  const setTheme = useAppearance((state) => state.setTheme)
  const setMode = useAppearance((state) => state.setMode)

  return (
    <>
      <AppearanceChoice
        legend={copy.settings.theme}
        value={theme}
        options={themes.map((item) => ({ id: item.id, label: item.name }))}
        onChange={setTheme}
      />
      <AppearanceChoice
        legend={copy.settings.mode}
        value={mode}
        options={modeOptions.map((id) => ({ id, label: modeLabels[id] }))}
        onChange={(value) => setMode(value as Mode)}
      />
    </>
  )
}

function TrackSwitcher({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const setChoice = useTrackSelection((state) => state.setChoice)
  const setAllTracks = useTrackSelection((state) => state.setAllTracks)
  const view = resolveTrackSelection(tracks, choice)

  if (tracksQuery.isLoading) {
    return (
      <span role="status" aria-live="polite" aria-busy="true" className="inline-flex min-h-touch items-center">
        <span className="sr-only">{copy.shell.loadingTracks}</span>
        <Skeleton className="h-touch w-[calc(var(--spacing-14)*3)] rounded-md" />
      </span>
    )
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
          variant="select"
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

  if (status.isPending) {
    return (
      <span role="status" aria-live="polite" aria-busy="true" className="inline-flex min-h-touch min-w-touch items-center">
        <span className="sr-only">{copy.auth.loading}</span>
        <Skeleton className="size-touch rounded-full" />
      </span>
    )
  }
  if (!email) {
    return null
  }

  const initials = initialsFromEmail(email)

  return (
    <Dropdown
      open={open}
      onOpenChange={onOpenChange}
      label={copy.auth.account}
      describedBy={emailId}
      align="end"
      className="shrink-0"
      trigger={(api) => (
        <DropdownTrigger
          ref={api.ref}
          open={open}
          menuId={api.menuId}
          variant="account"
          aria-label={copy.auth.account}
          onClick={api.toggle}
        >
          <span
            aria-hidden="true"
            className="flex size-touch shrink-0 items-center justify-center rounded-full bg-surface-2 text-label text-ink"
          >
            {initials}
          </span>
          <Chevron />
        </DropdownTrigger>
      )}
    >
      <p id={emailId} className="max-w-full break-words ps-3 pe-3 py-2 text-small text-muted">
        {email}
      </p>
      <MenuLink to="/settings" onClick={() => onOpenChange(false)}>
        {copy.nav.settings}
      </MenuLink>
      <AppearanceControls />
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
    <header className="relative z-20 flex min-h-touch flex-wrap items-center gap-2 border-b border-line bg-surface-1 py-2 ps-3 pe-2">
      <div className="flex min-w-[min(100%,max-content)] max-w-full flex-1 flex-wrap items-center gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <BrandMark />
          <Wordmark />
        </div>
        <TrackSwitcher open={menu === 'track'} onOpenChange={(next) => setMenu(next ? 'track' : null)} />
      </div>
      <div className="ms-auto shrink-0">
        <AccountMenu open={menu === 'account'} onOpenChange={(next) => setMenu(next ? 'account' : null)} />
      </div>
    </header>
  )
}
