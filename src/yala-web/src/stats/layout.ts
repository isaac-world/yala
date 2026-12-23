export const statsLayoutStorageKey = 'yala.statsLayout'

export const statsLayouts = ['list', 'grid'] as const

export type StatsLayout = (typeof statsLayouts)[number]

export function isStatsLayout(value: string | null): value is StatsLayout {
  return value === 'list' || value === 'grid'
}

export function readStatsLayout(): StatsLayout {
  try {
    const raw = localStorage.getItem(statsLayoutStorageKey)
    return isStatsLayout(raw) ? raw : 'list'
  } catch {
    return 'list'
  }
}

export function writeStatsLayout(layout: StatsLayout) {
  try {
    localStorage.setItem(statsLayoutStorageKey, layout)
  } catch {
    // A full disk or private mode keeps the choice for this visit only.
  }
}
