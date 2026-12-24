import { useQuery } from '@tanstack/react-query'

import { keepPreviousDataForScope } from '../api/keepScopeData.ts'
import { getStats, statsKey, type StatsPeriod } from '../api/statsApi.ts'
import { trackIdsFromScope } from '../tracks/selection.ts'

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
    placeholderData: keepPreviousDataForScope(scope),
  })
}
