import { create } from 'zustand'

import { readAccessTokenEmail } from './jwt.ts'
import { tokenStorage } from './storage.ts'
import type { TokenPair } from './types.ts'

type SessionState = {
  phase: 'booting' | 'ready'
  bootId: number
  bootError: string | null
  accessToken: string | null
  refreshToken: string | null
  email: string | null
  applyTokens: (tokens: TokenPair) => void
  clearLocal: () => void
  loseSession: () => void
  setBootError: (message: string) => void
  setReady: () => void
}

const sessionLostListeners = new Set<() => void>()

export function onSessionLost(listener: () => void) {
  sessionLostListeners.add(listener)
  return () => {
    sessionLostListeners.delete(listener)
  }
}

function emitSessionLost() {
  for (const listener of sessionLostListeners) {
    listener()
  }
}

export function resetSessionState() {
  sessionLostListeners.clear()
  tokenStorage.clear()
  useSession.setState({
    phase: 'booting',
    bootId: 0,
    bootError: null,
    accessToken: null,
    refreshToken: null,
    email: null,
  })
}

export const useSession = create<SessionState>((set, get) => ({
  phase: 'booting',
  bootId: 0,
  bootError: null,
  accessToken: null,
  refreshToken: null,
  email: null,
  applyTokens: (tokens) => {
    tokenStorage.write(tokens.refreshToken)
    set({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      email: readAccessTokenEmail(tokens.accessToken) ?? get().email,
    })
  },
  clearLocal: () => {
    tokenStorage.clear()
    set({ accessToken: null, refreshToken: null, email: null })
  },
  loseSession: () => {
    get().clearLocal()
    emitSessionLost()
  },
  setBootError: (message) => set({ bootError: message, phase: 'ready' }),
  setReady: () => set({ phase: 'ready', bootError: null }),
}))
