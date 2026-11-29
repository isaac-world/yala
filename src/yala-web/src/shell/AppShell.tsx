import { NavLink, Outlet } from 'react-router'
import { useQuery } from '@tanstack/react-query'

import { copy } from '../copy.ts'
import { NavIcon } from '../components/NavIcon.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { TopBar } from './TopBar.tsx'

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

function PhoneOffline() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: readHealth,
    retry: false,
  })
  if (health.isPending || health.data?.status === 'ok') {
    return null
  }
  return <p className="ps-4 pe-4 py-2 text-small text-danger lg:hidden">{copy.status.offline}</p>
}

export function AppShell() {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-ink lg:flex-row">
      <aside className="hidden w-[calc(var(--spacing-14)*4)] shrink-0 flex-col gap-6 overflow-auto border-e border-line bg-surface-1 p-4 lg:flex lg:h-dvh">
        <nav aria-label="Primary">
          <Navigation labelled />
        </nav>
        <div className="mt-auto ps-2 pe-2">
          <Status />
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopBar />
        <PhoneOffline />
        <main className="min-h-0 flex-1 overflow-auto ps-4 pe-4 py-3 lg:ps-8 lg:pe-8 lg:py-8">
          <Outlet />
        </main>
        <nav aria-label="Primary" className="border-t border-line bg-surface-1 ps-2 pe-2 py-1 lg:hidden">
          <Navigation labelled={false} />
        </nav>
      </div>
    </div>
  )
}
