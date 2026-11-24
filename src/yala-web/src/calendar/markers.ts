import { dayDotsMax } from '../generated/themes.ts'

export type MarkerLogType = {
  id: string
  name: string
  color: string
  iconKind: string
  iconValue: string | null
  position: number
}

export type DayMarker = {
  id: string
  name: string
  color: string
  icon: string | null
}

export function markersForDay(
  logTypeIds: readonly string[],
  logTypes: readonly MarkerLogType[],
  maxVisible = dayDotsMax,
): { shown: DayMarker[]; overflow: number } {
  const present = new Set(logTypeIds)
  const markers = logTypes
    .filter((logType) => present.has(logType.id))
    .slice()
    .sort((left, right) => left.position - right.position)
    .map((logType) => ({
      id: logType.id,
      name: logType.name,
      color: logType.color,
      icon: logType.iconKind === 'none' ? null : logType.iconValue,
    }))
  const limit = Math.max(0, maxVisible)
  return {
    shown: markers.slice(0, limit),
    overflow: Math.max(0, markers.length - limit),
  }
}
