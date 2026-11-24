import { Navigate, Outlet, useLocation } from 'react-router'

import { SessionSkeleton } from '../components/SessionSkeleton.tsx'
import { useAuthStatus } from './hooks.ts'
import { safeNext } from './paths.ts'

export function RequireAuth() {
  const status = useAuthStatus()
  const location = useLocation()
  if (status.isPending || !status.data) {
    return <SessionSkeleton />
  }
  if (!status.data.authenticated) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  }
  return <Outlet />
}

export function RedirectIfAuthenticated() {
  const status = useAuthStatus()
  const location = useLocation()
  if (status.isPending || !status.data) {
    return <SessionSkeleton />
  }
  if (status.data.authenticated) {
    const from = (location.state as { from?: unknown } | null)?.from
    return <Navigate to={safeNext(from)} replace />
  }
  return <Outlet />
}
