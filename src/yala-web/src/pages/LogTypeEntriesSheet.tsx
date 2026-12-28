import { useId, useState } from 'react'

import type { StatsLogType, StatsPeriod } from '../api/statsApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { LogTypeSwatch } from '../components/LogTypeSwatch.tsx'
import { SheetDialog } from '../components/SheetDialog.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { useLogTypeEntries } from '../entries/hooks.ts'
import { formatLastDate, periodHeading } from '../stats/format.ts'
import {
  entriesWithGaps,
  filterEntriesByPeriod,
  formatGapLabel,
  formatGapStat,
  periodBounds,
  summarizeGaps,
  type PeriodBounds,
} from '../stats/gaps.ts'

const segmentClass =
  'flex min-h-touch min-w-touch shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-sm px-3 text-label transition-colors duration-fast ease-emphasis hover:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent'

/** Summary strip (2×2 on phone) + gap + three entry rows — keeps open animation height stable. */
const overviewContentMinClass =
  'flex min-h-[calc(var(--spacing-14)*2+var(--spacing-2)+var(--spacing-3)+var(--spacing-touch)*3)] flex-col gap-3'

type OverviewScope = 'period' | 'all'

type LogTypeEntriesSheetProps = {
  item: StatsLogType
  period: StatsPeriod
  year: number
  month: number
  onClose: () => void
}

export function LogTypeEntriesSheet({ item, period, year, month, onClose }: LogTypeEntriesSheetProps) {
  const activeBounds = periodBounds(period, year, month)
  const [scope, setScope] = useState<OverviewScope>(period === 'all' ? 'all' : 'period')
  const entriesQuery = useLogTypeEntries(item.id)
  const loading = entriesQuery.isLoading
  const error = entriesQuery.error
  const allEntries = entriesWithGaps(entriesQuery.data ?? [])
  const bounds: PeriodBounds = scope === 'all' ? { start: null, end: null } : activeBounds
  const visible = filterEntriesByPeriod(allEntries, bounds)
  const summary = summarizeGaps(visible)
  const periodLabel = periodHeading(period, year, month)
  const showScopeToggle = period !== 'all'
  const scopeNameId = useId()

  function retry() {
    void entriesQuery.refetch()
  }

  return (
    <SheetDialog open title={item.name} closeLabel={copy.sheet.close} onClose={onClose} closeIcon layout="dialog">
      <TypeHeader item={item} />
      {showScopeToggle ? (
        <fieldset aria-label={copy.stats.overviewScope} className="inline-flex max-w-full flex-wrap rounded-md border border-line bg-surface-1 p-1">
          <label className={`${segmentClass} ${scope === 'period' ? 'bg-surface-3 text-ink' : 'text-muted'}`}>
            <input
              type="radio"
              name={scopeNameId}
              value="period"
              checked={scope === 'period'}
              onChange={() => setScope('period')}
              className="sr-only"
            />
            <span>{periodLabel}</span>
          </label>
          <label className={`${segmentClass} ${scope === 'all' ? 'bg-surface-3 text-ink' : 'text-muted'}`}>
            <input
              type="radio"
              name={scopeNameId}
              value="all"
              checked={scope === 'all'}
              onChange={() => setScope('all')}
              className="sr-only"
            />
            <span>{copy.stats.allTime}</span>
          </label>
        </fieldset>
      ) : null}
      <div className={overviewContentMinClass}>
        {loading ? <OverviewSkeleton /> : null}
        {!loading && error ? (
          <>
            <Alert tone="danger">{authErrorMessage(error)}</Alert>
            <Button variant="quiet" onClick={retry}>
              {copy.stats.overviewTryAgain}
            </Button>
          </>
        ) : null}
        {!loading && !error ? (
          <>
            <SummaryStrip summary={summary} />
            {visible.length === 0 ? (
              <EmptyState
                title={scope === 'all' ? copy.stats.overviewEmptyAllTitle : copy.stats.overviewEmptyTitle}
                body={scope === 'all' ? copy.stats.overviewEmptyAllBody : copy.stats.overviewEmptyBody}
                action={
                  showScopeToggle && scope !== 'all' ? (
                    <Button variant="primary" size="comfort" onClick={() => setScope('all')}>
                      {copy.stats.showAllTime}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <EntriesList entries={visible} />
            )}
          </>
        ) : null}
      </div>
    </SheetDialog>
  )
}

function TypeHeader({ item }: { item: StatsLogType }) {
  const icon = item.iconKind === 'none' ? null : item.iconValue
  const showSwatch = item.iconKind !== 'emoji'
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="inline-flex size-icon shrink-0 items-center justify-center" aria-hidden="true">
        {showSwatch ? <LogTypeSwatch color={item.color} /> : null}
        {!showSwatch && icon ? <span>{icon}</span> : null}
      </span>
      <p className="min-w-0 break-words text-body text-muted">{item.trackName}</p>
    </div>
  )
}

function SummaryStrip({
  summary,
}: {
  summary: ReturnType<typeof summarizeGaps>
}) {
  const cells = [
    { label: copy.stats.count, value: String(summary.count) },
    { label: copy.stats.averageGap, value: formatGapStat(summary.average) },
    { label: copy.stats.shortestGap, value: formatGapStat(summary.shortest) },
    { label: copy.stats.longestGap, value: formatGapStat(summary.longest) },
  ]
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cells.map((cell) => (
        <div key={cell.label} className="min-w-0 rounded-md border border-line bg-surface-1 px-3 py-2">
          <dt className="text-label text-muted">{cell.label}</dt>
          <dd className="mt-1 text-body tabular-nums text-ink">{cell.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function EntriesList({ entries }: { entries: ReturnType<typeof filterEntriesByPeriod> }) {
  return (
    <ul aria-label={copy.stats.overviewEntries} className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface-1">
      {entries.map((entry) => {
        const date = formatLastDate(entry.date) ?? entry.date
        const gap = formatGapLabel(entry.daysSincePrevious)
        return (
          <li key={entry.id} className="flex min-h-touch min-w-0 flex-col gap-1 px-3 py-2">
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="min-w-0 break-words text-body text-ink">{date}</p>
              <p className="shrink-0 text-small tabular-nums text-muted">{gap}</p>
            </div>
            {entry.note ? <p className="min-w-0 break-words text-small text-muted">{entry.note}</p> : null}
          </li>
        )
      })}
    </ul>
  )
}

function OverviewSkeleton() {
  return (
    <>
      <p className="sr-only" role="status">
        {copy.stats.overviewLoading}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-hidden="true">
        <Skeleton className="h-14 w-full rounded-md" />
        <Skeleton className="h-14 w-full rounded-md" />
        <Skeleton className="h-14 w-full rounded-md" />
        <Skeleton className="h-14 w-full rounded-md" />
      </div>
      <div className="flex flex-col divide-y divide-line overflow-hidden rounded-md border border-line" aria-hidden="true">
        <Skeleton className="min-h-touch w-full rounded-none" />
        <Skeleton className="min-h-touch w-full rounded-none" />
        <Skeleton className="min-h-touch w-full rounded-none" />
      </div>
    </>
  )
}

