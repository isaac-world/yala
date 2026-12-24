/**
 * Keep previous query data only when the track scope (queryKey[1]) matches.
 * Period / date-range changes keep the last page; track switches do not.
 */
export function keepPreviousDataForScope<TData>(scope: string) {
  return (previousData: TData | undefined, previousQuery: { queryKey: readonly unknown[] } | undefined) => {
    if (previousQuery?.queryKey[1] !== scope) {
      return undefined
    }
    return previousData
  }
}
