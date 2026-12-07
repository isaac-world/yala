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
  icon: string | null
}

function compareMarkers(left: MarkerLogType, right: MarkerLogType) {
  const trackDelta = (left.trackPosition ?? 0) - (right.trackPosition ?? 0)
  if (trackDelta !== 0) {
    return trackDelta
  }
  return left.position - right.position
}

// An emoji is the whole marker. No icon, or a letter icon, is a colored dot. Never both.
function markerIcon(logType: MarkerLogType): string | null {
  if (logType.iconKind !== 'emoji' || logType.iconValue === null) {
    return null
  }
  const value = logType.iconValue.trim()
  return value.length > 0 ? value : null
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
      icon: markerIcon(logType),
    }))
  const limit = Math.max(0, maxVisible)
  return {
    shown: markers.slice(0, limit),
    overflow: Math.max(0, markers.length - limit),
  }
}
