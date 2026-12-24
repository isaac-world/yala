import { useIsFetching, useIsMutating } from '@tanstack/react-query'

import { useDelayedBusy } from '../hooks/useDelayedBusy.ts'

function isHealthQuery(queryKey: readonly unknown[]) {
  return queryKey[0] === 'health'
}

export function TopProgressBar() {
  const fetching = useIsFetching({
    predicate: (query) => !isHealthQuery(query.queryKey),
  })
  const mutating = useIsMutating()
  const busy = fetching + mutating > 0
  const visible = useDelayedBusy(busy)

  if (!visible) {
    return null
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-20 h-1 overflow-hidden"
    >
      <div className="h-full w-1/3 animate-progress bg-accent" />
    </div>
  )
}
