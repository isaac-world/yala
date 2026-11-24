import { NavLink, Outlet, Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'

import { useAuthStatus, useLogout } from '../auth/hooks.ts'
import { copy } from '../copy.ts'
import { BrandMark, Wordmark } from '../components/BrandMark.tsx'
import { Button } from '../components/Button.tsx'
import { NavIcon } from '../components/NavIcon.tsx'
import { Skeleton } from '../components/Skeleton.tsx'

const links = [
  { to: '/', label: copy.nav.calendar, icon: 'calendar' as const, end: true },
  { to: '/stats', label: copy.nav.stats, icon: 'stats' as const, end: false },
  { to: '/types', label: copy.nav.types, icon: 'types' as const, end: false },
  { to: '/settings', label: copy.nav.settings, icon: 'settings' as const, end: false },
]

async function readHealth(): Promise<{ status: string }> {
  const response = await fetch('/health')
  if (!response.ok) {
    throw new Error('Health check failed')
  }
  return (await response.json()) as { status: string }
}

function Status() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: readHealth,
    retry: false,
  })

  if (health.isPending) {
    return <Skeleton className="h-4 w-14" />
  }

  if (health.isError || health.data.status !== 'ok') {
    return <p className="max-w-full text-small text-danger">{copy.status.offline}</p>
  }

  return (
    <p className="inline-flex min-h-touch items-center gap-2 text-small text-muted">
      <span className="size-dot rounded-full bg-success" aria-hidden="true" />
      {copy.status.online}
    </p>
  )
}

function AccountActions() {
  const status = useAuthStatus()
  const logout = useLogout()
  const email = status.data?.email
  if (!email) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        to="/settings#account"
        aria-label={copy.auth.accountLabel(email)}
        className="inline-flex min-h-14 max-w-full items-center break-words text-body text-ink underline decoration-line underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {email}
      </Link>
      <Button variant="quiet" size="comfort" onClick={() => logout.mutate()} disabled={logout.isPending}>
        {copy.auth.signOut}
      </Button>
    </div>
  )
}

function Navigation({ labelled }: { labelled: boolean }) {
  return (
    <ul className={labelled ? 'flex flex-col gap-1' : 'grid grid-cols-4'}>
      {links.map((link) => (
        <li key={link.to}>
          <NavLink
            to={link.to}
            end={link.end}
            aria-label={link.label}
            className={({ isActive }) =>
              `flex min-h-touch flex-col items-center justify-center gap-1 rounded-md px-2 text-[length:var(--yala-size-nav-label)] font-medium leading-none transition-colors duration-fast ease-emphasis ${
                labelled ? 'flex-row justify-start gap-3 px-3 text-small' : ''
              } ${isActive ? 'bg-surface-2 text-ink' : 'text-muted'}`
            }
          >
            <NavIcon name={link.icon} />
            <span>{link.label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

export function AppShell() {
  return (
    <div className="h-dvh overflow-hidden bg-canvas text-ink lg:grid lg:grid-cols-[calc(var(--spacing-14)*4)_minmax(0,1fr)]">
      <aside className="hidden lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:overflow-auto lg:border-r lg:border-line lg:bg-surface-1 lg:p-4">
        <div className="flex items-center gap-3 px-2">
          <BrandMark />
          <Wordmark />
        </div>
        <nav aria-label="Primary">
          <Navigation labelled />
        </nav>
        <div className="mt-auto flex flex-col gap-3 px-2">
          <AccountActions />
          <Status />
        </div>
      </aside>
      <div className="flex h-dvh min-h-0 flex-col">
        <header className="flex flex-col gap-2 px-4 py-3 lg:hidden">
          <div className="flex items-center gap-3">
            <BrandMark />
            <Wordmark />
          </div>
          <AccountActions />
          <Status />
        </header>
        <main className="min-h-0 flex-1 overflow-auto px-4 py-3 lg:px-8 lg:py-8">
          <Outlet />
        </main>
        <nav
          aria-label="Primary"
          className="border-t border-line bg-surface-1 px-2 py-1 lg:hidden"
        >
          <Navigation labelled={false} />
        </nav>
      </div>
    </div>
  )
}
