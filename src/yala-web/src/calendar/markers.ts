import { dayDotsMax } from '../generated/themes.ts'

export type MarkerLogType = {
  id: string
  name: string
  color: string
  iconKind: string
  iconValue: string | null
  position: number
  trackPosition?: number
}

export type DayMarker = {
  id: string
  name: string
  color: string
  emoji: string | null
}

function compareMarkers(left: MarkerLogType, right: MarkerLogType) {
  const trackDelta = (left.trackPosition ?? 0) - (right.trackPosition ?? 0)
  if (trackDelta !== 0) {
    return trackDelta
  }
  return left.position - right.position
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
    .sort(compareMarkers)
    .map((logType) => ({
      id: logType.id,
      name: logType.name,
      color: logType.color,
      emoji: logType.iconKind === 'emoji' && logType.iconValue ? logType.iconValue : null,
    }))
  const limit = Math.max(0, maxVisible)
  return {
    shown: markers.slice(0, limit),
    overflow: Math.max(0, markers.length - limit),
  }
}
