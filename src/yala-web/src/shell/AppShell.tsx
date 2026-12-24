import { NavLink, Outlet, useLocation } from 'react-router'
import { useQuery } from '@tanstack/react-query'

import { copy } from '../copy.ts'
import { NavIcon } from '../components/NavIcon.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { TopProgressBar } from '../components/TopProgressBar.tsx'
import { routeSegment } from './routeSegment.ts'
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

const tooltipClass = [
  'pointer-events-none absolute start-0 z-10 hidden max-w-[calc(100vw-var(--spacing-8))] rounded-md border border-line bg-surface-1 p-3 text-start text-small text-ink',
  'top-full mt-2 w-[calc(var(--spacing-14)*5)] group-hover:block group-focus:block group-focus-visible:block',
  'lg:bottom-full lg:top-auto lg:mt-0 lg:mb-2 lg:w-[calc(var(--spacing-14)*3)]',
].join(' ')

function ServerStatus() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: readHealth,
    retry: false,
  })

  if (health.isPending) {
    return <Skeleton className="h-4 w-14" />
  }

  const online = !health.isError && health.data?.status === 'ok'
  const label = online ? copy.status.online : copy.status.offline
  const detail = online ? copy.status.onlineDetail : copy.status.offlineDetail

  return (
    <span
      tabIndex={0}
      title={detail}
      aria-label={detail}
      className="group relative inline-flex min-h-touch max-w-full items-center gap-2 rounded-md text-small text-muted outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className={`size-dot shrink-0 rounded-full ${online ? 'bg-success' : 'bg-danger'}`} aria-hidden="true" />
      <span>{label}</span>
      <span aria-hidden="true" className={tooltipClass}>
        {detail}
      </span>
    </span>
  )
}

function Navigation({ labelled }: { labelled: boolean }) {
  return (
    <ul className={labelled ? 'flex flex-col gap-1' : 'flex flex-wrap'}>
      {links.map((link) => (
        <li key={link.to} className={labelled ? undefined : 'flex min-w-fit flex-1'}>
          <NavLink
            to={link.to}
            end={link.end}
            aria-label={link.label}
            className={({ isActive }) =>
              [
                'flex min-h-touch w-full max-w-full items-center justify-center rounded-md transition-colors duration-fast ease-emphasis hover:bg-surface-2 active:bg-surface-3',
                labelled ? 'flex-row justify-start gap-3 px-3 text-small' : 'flex-col gap-1 px-2 text-label',
                isActive ? 'bg-surface-2 text-ink' : 'text-muted hover:text-ink',
              ].join(' ')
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
  const location = useLocation()
  const segment = routeSegment(location.pathname)

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-ink lg:flex-row">
      <aside className="hidden w-[calc(var(--spacing-14)*4)] shrink-0 flex-col gap-6 overflow-auto border-e border-line bg-surface-1 p-4 lg:flex lg:h-dvh">
        <nav aria-label="Primary">
          <Navigation labelled />
        </nav>
        <div className="mt-auto ps-2 pe-2">
          <ServerStatus />
        </div>
      </aside>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <TopProgressBar />
        <TopBar />
        <div className="relative z-10 ps-4 pe-4 lg:hidden">
          <ServerStatus />
        </div>
        <main className="min-h-0 flex-1 overflow-auto ps-4 pe-4 py-3 lg:ps-8 lg:pe-8 lg:py-8">
          <div
            key={segment}
            className="animate-route-in"
          >
            <Outlet />
          </div>
        </main>
        <nav aria-label="Primary" className="border-t border-line bg-surface-1 ps-2 pe-2 py-1 lg:hidden">
          <Navigation labelled={false} />
        </nav>
      </div>
    </div>
  )
}
