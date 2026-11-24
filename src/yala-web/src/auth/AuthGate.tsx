import { useQueryClient } from '@tanstack/react-query'
import { useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { onSessionLost, useSession } from '../api/session.ts'
import { authStatusKey, type AuthStatus } from '../api/types.ts'
import { Button } from '../components/Button.tsx'
import { SessionSkeleton } from '../components/SessionSkeleton.tsx'
import { copy } from '../copy.ts'
import { bootstrapSession, retryBootstrap } from './bootstrap.ts'
import { useAuthStatus } from './hooks.ts'
import { isPublicPath } from './paths.ts'

export function AuthGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const phase = useSession((state) => state.phase)
  const bootId = useSession((state) => state.bootId)
  const bootError = useSession((state) => state.bootError)
  const status = useAuthStatus()

  useEffect(() => {
    return onSessionLost(() => {
      const current = queryClient.getQueryData<AuthStatus>(authStatusKey)
      queryClient.setQueryData(authStatusKey, {
        authenticated: false,
        email: null,
        registrationOpen: current?.registrationOpen ?? false,
      })
      if (!isPublicPath(window.location.pathname)) {
        navigate('/login', {
          replace: true,
          state: { from: `${window.location.pathname}${window.location.search}` },
        })
      }
    })
  }, [navigate, queryClient])

  useEffect(() => {
    void bootstrapSession(queryClient)
  }, [queryClient, bootId])

  if (phase !== 'ready') {
    return <SessionSkeleton />
  }
  if (bootError || status.isError) {
    return (
      <main className="min-h-dvh bg-canvas px-4 py-8 text-ink">
        <div className="mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col items-start gap-4">
          <h1 className="text-h1 text-h-1">{copy.auth.offlineTitle}</h1>
          <p className="text-body text-muted">{bootError ?? copy.auth.offlineBody}</p>
          <Button variant="primary" size="comfort" onClick={() => retryBootstrap()}>
            {copy.auth.tryAgain}
          </Button>
        </div>
      </main>
    )
  }
  if (status.isPending || !status.data) {
    return <SessionSkeleton />
  }
  return children
}
