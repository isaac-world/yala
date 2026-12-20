import { useEffect, useState } from 'react'
import { create } from 'zustand'

import {
  appearanceStorageKey,
  defaultThemeId,
  modes,
  themes,
  type Mode,
} from '../generated/themes.ts'

const themeIds = new Set<string>(themes.map((theme) => theme.id))

export type Appearance = {
  theme: string
  mode: Mode
}

// localStorage is the current persistence. A later per-user API can replace this
// storage without changing components.
export type AppearanceStorage = {
  read: () => { theme?: string; mode?: string } | null
  write: (value: Appearance) => void
}

export function resolveTheme(theme: string | undefined): string {
  return theme && themeIds.has(theme) ? theme : defaultThemeId
}

export function resolveMode(mode: string | undefined): Mode {
  if (mode === 'light' || mode === 'dark' || mode === 'system') {
    return mode
  }
  return 'system'
}

export function resolvedColorMode(mode: Mode, prefersDark: boolean): 'light' | 'dark' {
  if (mode === 'system') {
    return prefersDark ? 'dark' : 'light'
  }
  return mode
}

export function applyAppearance(theme: string, mode: Mode, prefersDark: boolean) {
  const root = document.documentElement
  const colorMode = resolvedColorMode(mode, prefersDark)
  root.dataset.theme = theme
  root.dataset.mode = colorMode
  root.dataset.modePreference = mode
  root.style.colorScheme = colorMode
  const accent = getComputedStyle(root).getPropertyValue('--yala-color-accent').trim()
  if (accent) {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', accent)
  }
}

type AppearanceState = Appearance & {
  setTheme: (theme: string) => void
  setMode: (mode: Mode) => void
}

export function createAppearanceStore(
  storage: AppearanceStorage,
  prefersDark: () => boolean,
  subscribe: (onChange: () => void) => void,
) {
  const saved = storage.read()
  const initial: Appearance = {
    theme: resolveTheme(saved?.theme),
    mode: resolveMode(saved?.mode),
  }

  return create<AppearanceState>((set, get) => {
    const publish = (next: Appearance) => {
      storage.write(next)
      applyAppearance(next.theme, next.mode, prefersDark())
    }

    publish(initial)
    subscribe(() => {
      const current = get()
      if (current.mode === 'system') {
        applyAppearance(current.theme, current.mode, prefersDark())
      }
    })

    return {
      ...initial,
      setTheme: (theme) => {
        const next = { theme: resolveTheme(theme), mode: get().mode }
        set(next)
        publish(next)
      },
      setMode: (mode) => {
        const next = { theme: get().theme, mode: resolveMode(mode) }
        set(next)
        publish(next)
      },
    }
  })
}

export const localAppearanceStorage: AppearanceStorage = {
  read() {
    try {
      const raw = localStorage.getItem(appearanceStorageKey)
      if (!raw) {
        return null
      }
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed !== 'object' || parsed === null) {
        return null
      }
      const record = parsed as { theme?: unknown; mode?: unknown }
      return {
        theme: typeof record.theme === 'string' ? record.theme : undefined,
        mode: typeof record.mode === 'string' ? record.mode : undefined,
      }
    } catch {
      return null
    }
  },
  write(value) {
    localStorage.setItem(appearanceStorageKey, JSON.stringify(value))
  },
}

function subscribeToSystemTheme(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') {
    return
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', onChange)
}

function systemPrefersDark() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

export const useAppearance = createAppearanceStore(localAppearanceStorage, systemPrefersDark, subscribeToSystemTheme)

export const modeOptions = modes

export function useResolvedColorMode(): 'light' | 'dark' {
  const mode = useAppearance((state) => state.mode)
  const [prefersDark, setPrefersDark] = useState(systemPrefersDark)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setPrefersDark(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  return resolvedColorMode(mode, prefersDark)
}

export function resetAppearanceForTests() {
  const saved = localAppearanceStorage.read()
  const theme = resolveTheme(saved?.theme)
  const mode = resolveMode(saved?.mode)
  useAppearance.setState({ theme, mode })
  applyAppearance(theme, mode, systemPrefersDark())
}
