import { useQuery } from '@tanstack/react-query'

import { getStats, statsKey, type StatsPeriod } from '../api/statsApi.ts'
import { allTracksChoice } from '../tracks/selection.ts'

export function useStats(trackId: string, period: StatsPeriod, ref: string, today: string) {
  return useQuery({
    queryKey: statsKey(trackId, period, ref, today),
    queryFn: () =>
      getStats({
        trackId: trackId === allTracksChoice ? undefined : trackId,
        period,
        ref,
        today,
      }),
    enabled: trackId.length > 0 && ref.length > 0 && today.length > 0,
  })
}
