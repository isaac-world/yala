import type { QueryClient } from '@tanstack/react-query'

import { authApi } from '../api/authApi.ts'
import { ApiError } from '../api/errors.ts'
import { resetSessionState, useSession } from '../api/session.ts'
import { tokenStorage } from '../api/storage.ts'
import { authStatusKey } from '../api/types.ts'
import { copy } from '../copy.ts'

let bootPromise: Promise<void> | null = null

export function bootstrapSession(queryClient: QueryClient): Promise<void> {
  if (!bootPromise) {
    bootPromise = runBootstrap(queryClient)
  }
  return bootPromise
}

export function retryBootstrap() {
  bootPromise = null
  useSession.setState((state) => ({
    phase: 'booting',
    bootError: null,
    bootId: state.bootId + 1,
  }))
}

export function resetAuthForTests() {
  bootPromise = null
  authApi.resetForTests()
  resetSessionState()
}

async function runBootstrap(queryClient: QueryClient) {
  const stored = tokenStorage.read()
  if (stored) {
    useSession.setState({ refreshToken: stored })
    try {
      const tokens = await authApi.exchangeRefreshToken()
      useSession.getState().applyTokens(tokens)
    } catch (error) {
      if (error instanceof ApiError && error.status === 0) {
        useSession.getState().setBootError(error.message)
        return
      }
      useSession.getState().clearLocal()
    }
  }

  try {
    const status = await authApi.getStatus()
    queryClient.setQueryData(authStatusKey, status)
    useSession.getState().setReady()
  } catch (error) {
    const message = error instanceof ApiError ? error.message : copy.errors.offline
    useSession.getState().setBootError(message)
  }
}
