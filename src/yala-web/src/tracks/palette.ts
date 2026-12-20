import { logTypes } from '../generated/themes.ts'

export type PaletteKey = (typeof logTypes)[number]['id']

const paletteIds = new Set<string>(logTypes.map((item) => item.id))

export function paletteKey(color: string): PaletteKey | null {
  const normalized = color.trim().toLowerCase()
  if (!paletteIds.has(normalized)) {
    return null
  }
  return normalized as PaletteKey
}

export function paletteName(color: string): string {
  const key = paletteKey(color)
  if (!key) {
    const trimmed = color.trim()
    return trimmed.length > 0 ? trimmed : color
  }
  return logTypes.find((item) => item.id === key)?.name ?? key
}

export type LogTypeColor = {
  key: PaletteKey | null
  name: string
  swatch: { background: string }
  chip: { background: string; borderColor: string }
}

export function logTypeColor(color: string): LogTypeColor {
  const key = paletteKey(color)
  const swatch = key
    ? { background: `var(--yala-color-log-${key})` }
    : { background: 'var(--yala-color-surface-3)' }
  return {
    key,
    name: paletteName(color),
    swatch,
    chip: {
      background: `color-mix(in srgb, ${swatch.background} 16%, var(--yala-color-surface-1))`,
      borderColor: swatch.background,
    },
  }
}

export function logTypeSwatch(color: string): { background: string } {
  return logTypeColor(color).swatch
}

// Least-used key, ties broken by palette order. Matches LogTypeColor.Next.
export function nextPaletteKey(used: readonly string[]): PaletteKey {
  const counts = new Map<string, number>(logTypes.map((item) => [item.id, 0]))
  for (const color of used) {
    const key = paletteKey(color)
    if (!key) {
      continue
    }
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  let least = Number.POSITIVE_INFINITY
  for (const count of counts.values()) {
    if (count < least) {
      least = count
    }
  }
  for (const item of logTypes) {
    if (counts.get(item.id) === least) {
      return item.id
    }
  }
  return logTypes[0].id
}
