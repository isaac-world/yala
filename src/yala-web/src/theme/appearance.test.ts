import { expect, test } from 'vitest'

import { defaultThemeId } from '../generated/themes.ts'
import { createAppearanceStore, type AppearanceStorage } from './appearance.ts'

function memoryStorage(initial: string | null = null) {
  let value = initial
  const storage: AppearanceStorage & { raw: () => string | null } = {
    read() {
      if (!value) {
        return null
      }
      return JSON.parse(value) as { theme?: string; mode?: string }
    },
    write(next) {
      value = JSON.stringify(next)
    },
    raw: () => value,
  }
  return storage
}

function colorScheme(matches: boolean) {
  let current = matches
  const listeners = new Set<() => void>()
  return {
    get matches() {
      return current
    },
    set(next: boolean) {
      current = next
      for (const listener of listeners) {
        listener()
      }
    },
    subscribe(onChange: () => void) {
      listeners.add(onChange)
    },
  }
}

test('system mode follows the color scheme as it changes', () => {
  const scheme = colorScheme(false)
  const store = createAppearanceStore(memoryStorage(), () => scheme.matches, (onChange) =>
    scheme.subscribe(onChange),
  )

  expect(store.getState().mode).toBe('system')
  expect(document.documentElement.dataset.mode).toBe('light')

  scheme.set(true)
  expect(document.documentElement.dataset.mode).toBe('dark')
  expect(document.documentElement.dataset.theme).toBe(defaultThemeId)

  store.getState().setMode('light')
  scheme.set(false)
  expect(document.documentElement.dataset.mode).toBe('light')
  expect(document.documentElement.dataset.modePreference).toBe('light')
})

test('persists the theme and mode and restores them', () => {
  const storage = memoryStorage()
  const store = createAppearanceStore(storage, () => false, () => {})

  store.getState().setTheme('dusk-plum')
  store.getState().setMode('dark')

  expect(JSON.parse(storage.raw() ?? '')).toEqual({ theme: 'dusk-plum', mode: 'dark' })

  const restored = createAppearanceStore(storage, () => true, () => {})
  expect(restored.getState()).toMatchObject({ theme: 'dusk-plum', mode: 'dark' })
  expect(document.documentElement.dataset.theme).toBe('dusk-plum')
  expect(document.documentElement.dataset.mode).toBe('dark')
})

test('unknown theme ids fall back to the default theme', () => {
  const storage = memoryStorage(JSON.stringify({ theme: 'no-such-theme', mode: 'dark' }))
  const store = createAppearanceStore(storage, () => false, () => {})

  expect(store.getState().theme).toBe(defaultThemeId)
  expect(store.getState().mode).toBe('dark')
  expect(JSON.parse(storage.raw() ?? '').theme).toBe(defaultThemeId)

  store.getState().setTheme('also-missing')
  expect(store.getState().theme).toBe(defaultThemeId)
  expect(document.documentElement.dataset.theme).toBe(defaultThemeId)
})
