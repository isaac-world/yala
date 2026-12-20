import { useQuery } from '@tanstack/react-query'

import { getStats, statsKey, type StatsPeriod } from '../api/statsApi.ts'
import { monthRange } from '../calendar/dates.ts'
import { useEntries } from '../entries/hooks.ts'
import { trackIdsFromScope } from '../tracks/selection.ts'
import { listEntriesForAllTime, yearRange } from './heatmap.ts'

export function useStats(scope: string, period: StatsPeriod, ref: string, today: string) {
  return useQuery({
    queryKey: statsKey(scope, period, ref, today),
    queryFn: () =>
      getStats({
        trackIds: trackIdsFromScope(scope),
        period,
        ref,
        today,
      }),
    enabled: scope.length > 0 && ref.length > 0 && today.length > 0,
  })
}

export function allTimeEntriesKey(scope: string, entryCount: number, todayYear: number) {
  return ['entries', scope, 'all-time', entryCount, todayYear] as const
}

export function useHeatmapEntries(
  scope: string,
  period: StatsPeriod,
  year: number,
  month: number,
  entryCount: number,
  todayYear: number,
  enabled: boolean,
) {
  const monthWindow = monthRange(year, month)
  const yearWindow = yearRange(year)
  const monthQuery = useEntries(
    enabled && period === 'month' ? scope : '',
    monthWindow.from,
    monthWindow.to,
  )
  const yearQuery = useEntries(enabled && period === 'year' ? scope : '', yearWindow.from, yearWindow.to)
  const allQuery = useQuery({
    queryKey: allTimeEntriesKey(scope, entryCount, todayYear),
    queryFn: () => listEntriesForAllTime(scope, entryCount, todayYear),
    enabled: enabled && period === 'all' && scope.length > 0 && entryCount > 0,
  })

  if (period === 'month') {
    return {
      entries: monthQuery.data ?? [],
      years: [year],
      isLoading: monthQuery.isLoading,
      error: monthQuery.error,
      refetch: () => monthQuery.refetch(),
    }
  }
  if (period === 'year') {
    return {
      entries: yearQuery.data ?? [],
      years: [year],
      isLoading: yearQuery.isLoading,
      error: yearQuery.error,
      refetch: () => yearQuery.refetch(),
    }
  }
  return {
    entries: allQuery.data?.entries ?? [],
    years: allQuery.data?.years ?? [todayYear],
    isLoading: allQuery.isLoading,
    error: allQuery.error,
    refetch: () => allQuery.refetch(),
  }
}
