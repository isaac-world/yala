import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'

import { statsPeriods, type StatsLogType, type StatsPeriod } from '../api/statsApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { formatIso, localToday, shiftMonth } from '../calendar/dates.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { LogTypeSwatch } from '../components/LogTypeSwatch.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { prefetchLogTypeEntries } from '../entries/hooks.ts'
import { useDelayedLoading } from '../hooks/useDelayedLoading.ts'
import {
  countLine,
  formatDaysSince,
  formatLastDate,
  formatStreakPair,
  lastLoggedLine,
  periodHeading,
  periodRef,
  relativeAgeText,
} from '../stats/format.ts'
import { useStats } from '../stats/hooks.ts'
import { readStatsLayout, writeStatsLayout, type StatsLayout } from '../stats/layout.ts'
import {
  defaultStatsSortKey,
  filterStatsItems,
  sortStatsItems,
  type StatsSortDirection,
  type StatsSortKey,
} from '../stats/list.ts'
import { useTracks } from '../tracks/hooks.ts'
import { resolveTrackSelection, selectionScope, useTrackSelection } from '../tracks/selection.ts'
import { LogTypeEntriesSheet } from './LogTypeEntriesSheet.tsx'

const sectionClass = 'mx-auto flex w-full max-w-[calc(var(--spacing-14)*20)] flex-col gap-3'
const segmentClass =
  'flex min-h-touch min-w-touch shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-sm px-3 text-label transition-colors duration-fast ease-emphasis hover:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent'
const toggleClass =
  'inline-flex min-h-touch min-w-touch items-center justify-center rounded-sm text-ink transition-colors duration-fast ease-emphasis hover:bg-surface-2 active:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const fieldClass =
  'min-h-touch w-full min-w-0 rounded-md border border-line bg-surface-1 px-3 text-body text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const sortHeaderClass =
  'inline-flex min-h-touch items-center gap-1 rounded-sm px-1 text-label text-muted transition-colors duration-fast ease-emphasis hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

/** Keep idle prefetch modest so Stats does not fan out one request per type. */
const idlePrefetchLimit = 6

const periodLabels: Record<StatsPeriod, string> = {
  month: copy.stats.month,
  year: copy.stats.year,
  all: copy.stats.allTime,
}

export function StatsPage() {
  const todayIso = formatIso(localToday())
  const headingId = useId()
  const filterId = useId()
  const sortId = useId()
  const queryClient = useQueryClient()
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const view = resolveTrackSelection(tracks, choice)
  const grouped = view.mode === 'all' || view.mode === 'tracks'
  const [period, setPeriod] = useState<StatsPeriod>('month')
  const [layout, setLayout] = useState<StatsLayout>(readStatsLayout)
  const [filterQuery, setFilterQuery] = useState('')
  const [sortKey, setSortKey] = useState<StatsSortKey | null>(null)
  const [sortDirection, setSortDirection] = useState<StatsSortDirection>('asc')
  const [visible, setVisible] = useState(() => {
    const now = localToday()
    return { year: now.year, month: now.month }
  })
  const [overview, setOverview] = useState<StatsLogType | null>(null)
  const scope = selectionScope(view)
  const counted = view.mode === 'all' ? tracks : view.mode === 'tracks' ? view.tracks : view.mode === 'track' ? [view.track] : []
  const logTypeCount = counted.reduce((sum, track) => sum + track.logTypeCount, 0)
  const entryCount = counted.reduce((sum, track) => sum + track.entryCount, 0)
  const active = counted.length > 0
  const ref = periodRef(period, visible.year, visible.month)
  const wantsStats = active && logTypeCount > 0 && entryCount > 0
  const statsQuery = useStats(wantsStats ? scope : '', period, ref, todayIso)
  const cards = statsQuery.data?.logTypes ?? []
  const activeSortKey = effectiveSortKey(sortKey ?? defaultStatsSortKey(grouped), grouped)
  const filtered = filterStatsItems(cards, filterQuery)
  const sorted = sortStatsItems(filtered, activeSortKey, sortDirection)
  const groups = grouped ? groupByTrack(sorted) : []
  const tracksLoading = tracksQuery.isLoading
  const statsLoading = wantsStats && statsQuery.isLoading
  const loading = tracksLoading || statsLoading
  const showSkeleton = useDelayedLoading(loading)
  const dimmed = statsQuery.isPlaceholderData
  const loadError = tracksQuery.error ?? (wantsStats ? statsQuery.error : null)
  const noTracks = tracksQuery.isSuccess && tracks.length === 0
  const statsSaysNoTypes = wantsStats && statsQuery.isSuccess && cards.length === 0
  const noTypes = active && !tracksLoading && !tracksQuery.isError && (logTypeCount === 0 || statsSaysNoTypes)
  const noEntries = active && !noTypes && !tracksLoading && !tracksQuery.isError && entryCount === 0
  const hasStats =
    !loading &&
    !loadError &&
    wantsStats &&
    (statsQuery.isSuccess || statsQuery.isPlaceholderData) &&
    cards.length > 0
  const showCards = hasStats && sorted.length > 0
  const showFilterEmpty = hasStats && sorted.length === 0
  const cardsClass = `transition-opacity duration-fast ease-emphasis ${dimmed ? 'opacity-60' : 'opacity-100'}`
  const heading = periodHeading(period, visible.year, visible.month)
  const previousLabel = period === 'year' ? copy.stats.previousYear : copy.stats.previousMonth
  const nextLabel = period === 'year' ? copy.stats.nextYear : copy.stats.nextMonth
  const idlePrefetchIds = showCards
    ? sorted
        .slice(0, idlePrefetchLimit)
        .map((item) => item.id)
        .join(',')
    : ''

  useEffect(() => {
    if (!idlePrefetchIds) {
      return
    }
    const ids = idlePrefetchIds.split(',')
    const run = () => {
      for (const id of ids) {
        void prefetchLogTypeEntries(queryClient, id)
      }
    }
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(run, { timeout: 1500 })
      return () => window.cancelIdleCallback(handle)
    }
    const timer = window.setTimeout(run, 200)
    return () => window.clearTimeout(timer)
  }, [idlePrefetchIds, queryClient])

  function warmOverview(logTypeId: string) {
    void prefetchLogTypeEntries(queryClient, logTypeId)
  }

  function retry() {
    void tracksQuery.refetch()
    void statsQuery.refetch()
  }

  function move(delta: number) {
    setVisible((current) =>
      period === 'year' ? { year: current.year + delta, month: current.month } : shiftMonth(current.year, current.month, delta),
    )
  }

  function chooseLayout(next: StatsLayout) {
    setLayout(next)
    writeStatsLayout(next)
  }

  function chooseSort(next: StatsSortKey) {
    const key = effectiveSortKey(next, grouped)
    if (key === activeSortKey) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(key)
    setSortDirection('asc')
  }

  function setSort(next: StatsSortKey, direction: StatsSortDirection) {
    setSortKey(effectiveSortKey(next, grouped))
    setSortDirection(direction)
  }

  return (
    <section className={sectionClass} aria-busy={loading}>
      <div className="flex flex-wrap items-center gap-2">
        <fieldset
          aria-label={copy.stats.period}
          className="order-1 inline-flex max-w-full flex-wrap rounded-md border border-line bg-surface-1 p-1"
        >
          {statsPeriods.map((id) => {
            const selectedPeriod = period === id
            return (
              <label
                key={id}
                className={`${segmentClass} ${selectedPeriod ? 'bg-surface-3 text-ink' : 'text-muted'}`}
              >
                <input
                  type="radio"
                  name="period"
                  value={id}
                  checked={selectedPeriod}
                  onChange={() => setPeriod(id)}
                  className="sr-only"
                />
                <span>{periodLabels[id]}</span>
              </label>
            )
          })}
        </fieldset>
        <div className="order-3 flex min-w-0 basis-full flex-wrap items-center gap-2 sm:order-2 sm:min-w-min sm:basis-auto sm:flex-1">
          <h1 id={headingId} className="min-w-0 break-words text-h2 text-h-2">
            {heading}
          </h1>
          {period === 'all' ? null : (
            <div className="flex flex-wrap gap-1">
              <Button variant="quiet" aria-label={previousLabel} onClick={() => move(-1)}>
                {copy.stats.previous}
              </Button>
              <Button variant="quiet" aria-label={nextLabel} onClick={() => move(1)}>
                {copy.stats.next}
              </Button>
            </div>
          )}
        </div>
        <div
          role="group"
          aria-label={copy.stats.layout}
          className="order-2 ms-auto inline-flex shrink-0 rounded-md border border-line bg-surface-1 p-1 sm:order-3"
        >
          <button
            type="button"
            aria-label={copy.stats.listView}
            aria-pressed={layout === 'list'}
            onClick={() => chooseLayout('list')}
            className={`${toggleClass} ${layout === 'list' ? 'bg-surface-3' : 'text-muted'}`}
          >
            <LayoutIcon name="list" />
          </button>
          <button
            type="button"
            aria-label={copy.stats.gridView}
            aria-pressed={layout === 'grid'}
            onClick={() => chooseLayout('grid')}
            className={`${toggleClass} ${layout === 'grid' ? 'bg-surface-3' : 'text-muted'}`}
          >
            <LayoutIcon name="grid" />
          </button>
        </div>
      </div>
      {hasStats ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative ms-auto min-w-0 flex-1 basis-[calc(var(--spacing-14)*6)] sm:max-w-[calc(var(--spacing-14)*8)]">
            <label htmlFor={filterId} className="sr-only">
              {copy.stats.filterTypes}
            </label>
            <input
              id={filterId}
              type="search"
              value={filterQuery}
              onChange={(event) => setFilterQuery(event.target.value)}
              placeholder={copy.stats.filterTypes}
              className={`${fieldClass} ${filterQuery ? 'pe-[calc(var(--spacing-touch)+var(--spacing-1))]' : ''}`}
            />
            {filterQuery ? (
              <Button
                variant="quiet"
                aria-label={copy.stats.clearFilter}
                onClick={() => setFilterQuery('')}
                className="absolute inset-y-0 end-0 px-3"
              >
                ×
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {showSkeleton ? <StatsSkeleton layout={layout} grouped={grouped} /> : null}
      {!loading && loadError ? (
        <>
          <Alert tone="danger">{authErrorMessage(loadError)}</Alert>
          <Button variant="quiet" onClick={retry}>
            {copy.stats.tryAgain}
          </Button>
        </>
      ) : null}
      {noTracks ? (
        <EmptyState
          title={copy.stats.noTracksTitle}
          body={copy.stats.noTracksBody}
          action={
            <ButtonLink to="/types" variant="primary" size="comfort">
              {copy.stats.openTypes}
            </ButtonLink>
          }
        />
      ) : null}
      {noTypes ? (
        <EmptyState
          title={copy.stats.noTypesTitle}
          body={copy.stats.noTypesBody}
          action={
            <ButtonLink to={view.mode === 'track' ? `/types/${view.track.id}` : '/types'} variant="primary" size="comfort">
              {copy.stats.openTypes}
            </ButtonLink>
          }
        />
      ) : null}
      {noEntries ? (
        <EmptyState
          title={copy.stats.emptyTitle}
          body={copy.stats.emptyBody}
          action={
            <ButtonLink to="/" variant="primary" size="comfort">
              {copy.stats.openCalendar}
            </ButtonLink>
          }
        />
      ) : null}
      {showFilterEmpty ? (
        <div className={`flex flex-wrap items-center gap-2 ${cardsClass}`}>
          <p className="text-body text-muted">{copy.stats.noMatchingTypes}</p>
          <Button variant="quiet" onClick={() => setFilterQuery('')}>
            {copy.stats.clearFilter}
          </Button>
        </div>
      ) : null}
      {showCards && grouped && layout === 'grid' ? (
        <div className={`flex flex-col gap-3 ${cardsClass}`}>
          {groups.map((group) => (
            <section key={group.trackId} aria-labelledby={`track-${group.trackId}`} className="flex flex-col gap-2">
              <h2 id={`track-${group.trackId}`} className="min-w-0 break-words text-h3 text-h-3 text-ink">
                {group.trackName}
              </h2>
              <StatCollection
                items={group.items}
                heading="h3"
                labelledBy={headingId}
                onOpen={setOverview}
                onWarm={warmOverview}
              />
            </section>
          ))}
        </div>
      ) : null}
      {showCards && layout === 'list' ? (
        <div className={cardsClass}>
          <StatListTable
            items={sorted}
            grouped={grouped}
            sortKey={activeSortKey}
            sortDirection={sortDirection}
            sortId={sortId}
            labelledBy={headingId}
            onSort={chooseSort}
            onSetSort={setSort}
            onOpen={setOverview}
            onWarm={warmOverview}
          />
        </div>
      ) : null}
      {showCards && !grouped && layout === 'grid' ? (
        <div className={cardsClass}>
          <StatCollection items={sorted} heading="h2" labelledBy={headingId} onOpen={setOverview} onWarm={warmOverview} />
        </div>
      ) : null}
      {overview ? (
        <LogTypeEntriesSheet
          item={overview}
          period={period}
          year={visible.year}
          month={visible.month}
          onClose={() => setOverview(null)}
        />
      ) : null}
    </section>
  )
}

function activateOnKey(event: KeyboardEvent<HTMLElement>, open: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    open()
  }
}

function effectiveSortKey(key: StatsSortKey, grouped: boolean): StatsSortKey {
  if (key === 'track' && !grouped) {
    return 'type'
  }
  return key
}

function groupByTrack(items: readonly StatsLogType[]) {
  const groups: { trackId: string; trackName: string; items: StatsLogType[] }[] = []
  const index = new Map<string, number>()
  for (const item of items) {
    const existing = index.get(item.trackId)
    if (existing === undefined) {
      index.set(item.trackId, groups.length)
      groups.push({ trackId: item.trackId, trackName: item.trackName, items: [item] })
    } else {
      groups[existing]?.items.push(item)
    }
  }
  return groups
}

function StatCollection({
  items,
  heading,
  labelledBy,
  onOpen,
  onWarm,
}: {
  items: readonly StatsLogType[]
  heading: 'h2' | 'h3'
  labelledBy: string
  onOpen: (item: StatsLogType) => void
  onWarm: (logTypeId: string) => void
}) {
  return (
    <ul
      aria-labelledby={labelledBy}
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-2"
    >
      {items.map((item) => (
        <StatGridCard
          key={item.id}
          item={item}
          heading={heading}
          onOpen={() => onOpen(item)}
          onWarm={() => onWarm(item.id)}
        />
      ))}
    </ul>
  )
}

function StatListTable({
  items,
  grouped,
  sortKey,
  sortDirection,
  sortId,
  labelledBy,
  onSort,
  onSetSort,
  onOpen,
  onWarm,
}: {
  items: readonly StatsLogType[]
  grouped: boolean
  sortKey: StatsSortKey
  sortDirection: StatsSortDirection
  sortId: string
  labelledBy: string
  onSort: (key: StatsSortKey) => void
  onSetSort: (key: StatsSortKey, direction: StatsSortDirection) => void
  onOpen: (item: StatsLogType) => void
  onWarm: (logTypeId: string) => void
}) {
  const columns = listColumns(grouped)

  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface-1">
      <div className="flex min-h-touch items-center gap-2 border-b border-line px-3 py-1 md:hidden">
        <label htmlFor={sortId} className="shrink-0 text-label text-muted">
          {copy.stats.sortBy}
        </label>
        <select
          id={sortId}
          className={fieldClass}
          value={`${sortKey}:${sortDirection}`}
          onChange={(event) => {
            const [key, direction] = event.target.value.split(':') as [StatsSortKey, StatsSortDirection]
            onSetSort(key, direction)
          }}
        >
          {columns.flatMap((column) => [
            <option key={`${column.key}-asc`} value={`${column.key}:asc`}>
              {column.label} ↑
            </option>,
            <option key={`${column.key}-desc`} value={`${column.key}:desc`}>
              {column.label} ↓
            </option>,
          ])}
        </select>
      </div>
      <table className="w-full min-w-0 border-collapse text-start" aria-labelledby={labelledBy}>
        <thead className="hidden md:table-header-group">
          <tr className="border-b border-line">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                aria-sort={sortKey === column.key ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                className={`px-3 ${column.align === 'end' ? 'text-end' : 'text-start'}`}
              >
                <button type="button" className={sortHeaderClass} onClick={() => onSort(column.key)}>
                  <span>{column.label}</span>
                  <SortCaret active={sortKey === column.key} direction={sortDirection} />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <StatListRow
              key={item.id}
              item={item}
              grouped={grouped}
              onOpen={() => onOpen(item)}
              onWarm={() => onWarm(item.id)}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function listColumns(grouped: boolean): { key: StatsSortKey; label: string; align: 'start' | 'end' }[] {
  const columns: { key: StatsSortKey; label: string; align: 'start' | 'end' }[] = [
    { key: 'type', label: copy.stats.columnType, align: 'start' },
  ]
  if (grouped) {
    columns.push({ key: 'track', label: copy.stats.columnTrack, align: 'start' })
  }
  columns.push(
    { key: 'entries', label: copy.stats.columnEntries, align: 'end' },
    { key: 'last', label: copy.stats.lastLogged, align: 'start' },
    { key: 'streak', label: copy.stats.streak, align: 'end' },
  )
  return columns
}

function SortCaret({ active, direction }: { active: boolean; direction: StatsSortDirection }) {
  if (!active) {
    return <span aria-hidden="true" className="text-tertiary opacity-0">{'↑'}</span>
  }
  return (
    <span aria-hidden="true" className="text-ink">
      {direction === 'asc' ? '↑' : '↓'}
    </span>
  )
}

function TypeCell({ item }: { item: StatsLogType }) {
  const icon = item.iconKind === 'none' ? null : item.iconValue
  const showSwatch = item.iconKind !== 'emoji'
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="inline-flex size-icon shrink-0 items-center justify-center" aria-hidden="true">
        {showSwatch ? <LogTypeSwatch color={item.color} /> : null}
        {!showSwatch && icon ? <span>{icon}</span> : null}
      </span>
      <span className="min-w-0 truncate text-body text-ink">{item.name}</span>
    </div>
  )
}

function LastLoggedCell({ item }: { item: StatsLogType }) {
  const date = formatLastDate(item.lastDate)
  if (!date) {
    return <span className="text-small text-muted">{copy.stats.notLogged}</span>
  }
  const age = relativeAgeText(item.daysSinceLast)
  const today = item.daysSinceLast === 0
  return (
    <span className="min-w-0 truncate text-small text-muted">
      <span className="text-ink">{date}</span>
      {age ? (
        <>
          {' · '}
          <span className={today ? 'font-semibold text-accent' : undefined}>{age}</span>
        </>
      ) : null}
    </span>
  )
}

function StatListRow({
  item,
  grouped,
  onOpen,
  onWarm,
}: {
  item: StatsLogType
  grouped: boolean
  onOpen: () => void
  onWarm: () => void
}) {
  const streak = formatStreakPair(item.trackStreaks, item.currentStreak, item.longestStreak)
  const streakLabel =
    item.trackStreaks && item.currentStreak !== null && item.longestStreak !== null
      ? copy.stats.streakSummary(item.currentStreak, item.longestStreak)
      : copy.stats.noStreak
  const mobileGrid = grouped
    ? 'max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:grid-rows-2'
    : 'max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:grid-rows-2'

  return (
    <tr
      tabIndex={0}
      aria-label={item.name}
      title={copy.stats.openTypeOverview(item.name)}
      onClick={onOpen}
      onKeyDown={(event) => activateOnKey(event, onOpen)}
      onPointerEnter={onWarm}
      onFocus={onWarm}
      onPointerDown={onWarm}
      className={`${mobileGrid} max-md:min-h-touch max-md:items-center max-md:gap-x-2 max-md:gap-y-1 max-md:px-3 max-md:py-2 border-b border-line last:border-b-0 cursor-pointer transition-colors duration-fast ease-emphasis hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent md:table-row md:h-12`}
    >
      <th scope="row" className="min-w-0 text-start font-normal max-md:col-start-1 max-md:row-start-1 md:table-cell md:truncate md:px-3">
        <TypeCell item={item} />
      </th>
      {grouped ? (
        <td className="min-w-0 max-md:col-start-2 max-md:row-start-1 md:table-cell md:truncate md:px-3">
          <TrackBadge name={item.trackName} />
        </td>
      ) : null}
      <td
        className={`text-end text-body tabular-nums text-ink max-md:row-start-1 md:table-cell md:px-3 md:text-small ${grouped ? 'max-md:col-start-3' : 'max-md:col-start-2'}`}
      >
        {item.count}
      </td>
      <td
        className={`min-w-0 max-md:col-start-1 max-md:row-start-2 max-md:ps-[calc(var(--spacing-icon)+var(--spacing-2))] md:table-cell md:truncate md:px-3 md:ps-3 ${grouped ? 'max-md:col-span-2' : ''}`}
      >
        <LastLoggedCell item={item} />
      </td>
      <td
        className={`text-end text-small tabular-nums text-ink max-md:row-start-2 md:table-cell md:px-3 ${grouped ? 'max-md:col-start-3' : 'max-md:col-start-2'}`}
      >
        <span className="sr-only">{streakLabel}</span>
        <span aria-hidden="true">{streak}</span>
      </td>
    </tr>
  )
}

function TrackBadge({ name }: { name: string }) {
  return (
    <span className="inline-block max-w-full truncate rounded-sm bg-surface-2 px-2 py-0.5 text-label text-muted">
      {name}
    </span>
  )
}

function TypeName({
  item,
  heading: Heading,
  className,
}: {
  item: StatsLogType
  heading: 'h2' | 'h3'
  className?: string
}) {
  const headingId = `stat-${item.id}`
  const icon = item.iconKind === 'none' ? null : item.iconValue
  const showSwatch = item.iconKind !== 'emoji'
  return (
    <div className={`flex min-w-0 items-start gap-2 ${className ?? ''}`}>
      {showSwatch ? <LogTypeSwatch color={item.color} /> : null}
      <Heading id={headingId} className="flex min-w-0 flex-1 items-start gap-2 text-h3 text-h-3 text-ink">
        {icon ? (
          <span aria-hidden="true" className="shrink-0">
            {icon}
          </span>
        ) : null}
        <span className="min-w-0 break-words">{item.name}</span>
      </Heading>
    </div>
  )
}

function HeroFigure({ item }: { item: StatsLogType }) {
  if (!item.trackStreaks) {
    return <DaysSinceFigure days={item.daysSinceLast} />
  }
  return <p className="text-end text-stat-number tabular-nums text-ink">{item.count}</p>
}

function DaysSinceFigure({ days }: { days: number | null }) {
  const formatted = formatDaysSince(days)
  if (formatted.kind === 'count') {
    return (
      <p className="flex min-w-0 flex-col items-end text-end">
        <span className="text-stat-number tabular-nums text-ink">{formatted.days}</span>
        <span className="text-stat-unit text-muted">{formatted.unit}</span>
      </p>
    )
  }
  const text = formatted.kind === 'word' ? formatted.text : copy.stats.notLogged
  return <p className="min-w-0 break-words text-end text-h3 text-h-3 text-ink">{text}</p>
}

function detailLine(item: StatsLogType, includeStreak: boolean) {
  const last = lastLoggedLine(item.lastDate, item.trackStreaks ? item.daysSinceLast : null)
  if (!item.trackStreaks) {
    return `${item.lastDate ? lastLoggedLine(item.lastDate, null) : copy.stats.notLogged} · ${countLine(item.count)}`
  }
  if (!includeStreak) {
    return last
  }
  return `${last} · ${formatStreakPair(item.trackStreaks, item.currentStreak, item.longestStreak)}`
}

function StatGridCard({
  item,
  heading,
  onOpen,
  onWarm,
}: {
  item: StatsLogType
  heading: 'h2' | 'h3'
  onOpen: () => void
  onWarm: () => void
}) {
  const headingId = `stat-${item.id}`
  const streak = formatStreakPair(item.trackStreaks, item.currentStreak, item.longestStreak)
  const second = item.trackStreaks
    ? `${lastLoggedLine(item.lastDate, item.daysSinceLast)} · ${streak}`
    : detailLine(item, false)
  const streakLabel =
    item.trackStreaks && item.currentStreak !== null && item.longestStreak !== null
      ? copy.stats.streakSummary(item.currentStreak, item.longestStreak)
      : null

  return (
    <li
      tabIndex={0}
      aria-labelledby={headingId}
      title={copy.stats.openTypeOverview(item.name)}
      onClick={onOpen}
      onKeyDown={(event) => activateOnKey(event, onOpen)}
      onPointerEnter={onWarm}
      onFocus={onWarm}
      onPointerDown={onWarm}
      className="flex h-full min-w-0 cursor-pointer flex-col gap-2 rounded-md border border-line bg-surface-1 p-3 transition-colors duration-fast ease-emphasis hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <TypeName item={item} heading={heading} className="min-w-0 flex-1 basis-40" />
        <div className="ms-auto shrink-0">
          <HeroFigure item={item} />
        </div>
      </div>
      <p className="min-w-0 break-words text-small text-muted">
        {streakLabel ? <span className="sr-only">{streakLabel}. </span> : null}
        {second}
      </p>
    </li>
  )
}

function LayoutIcon({ name }: { name: StatsLayout }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'size-icon',
    'aria-hidden': true,
  }
  if (name === 'list') {
    return (
      <svg {...common}>
        <path d="M8 7h12M8 12h12M8 17h12" />
        <path d="M4 7h.01M4 12h.01M4 17h.01" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </svg>
  )
}

function StatsSkeleton({ layout, grouped }: { layout: StatsLayout; grouped: boolean }) {
  return (
    <>
      <p className="sr-only" role="status">
        {copy.stats.loading}
      </p>
      {layout === 'grid' ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-2" aria-hidden="true">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-line bg-surface-1" aria-hidden="true">
          <div className="hidden h-12 items-center gap-3 border-b border-line px-3 md:flex">
            <Skeleton className="h-3 w-[calc(var(--spacing-10)*3)]" />
            {grouped ? <Skeleton className="h-3 w-[calc(var(--spacing-10)*2)]" /> : null}
            <Skeleton className="ms-auto h-3 w-8" />
            <Skeleton className="h-3 w-[calc(var(--spacing-10)*4)]" />
            <Skeleton className="ms-auto h-3 w-8" />
          </div>
          <div className="flex min-h-touch flex-col justify-center gap-1 border-b border-line px-3 py-2 md:h-12 md:flex-row md:items-center md:gap-3 md:py-0">
            <Skeleton className="h-4 w-[calc(var(--spacing-10)*5)]" />
            {grouped ? <Skeleton className="h-4 w-[calc(var(--spacing-10)*3)]" /> : null}
            <Skeleton className="h-4 w-6 md:ms-auto" />
            <Skeleton className="h-4 w-[calc(var(--spacing-10)*6)]" />
            <Skeleton className="h-4 w-8 md:ms-auto" />
          </div>
          <div className="flex min-h-touch flex-col justify-center gap-1 px-3 py-2 md:h-12 md:flex-row md:items-center md:gap-3 md:py-0">
            <Skeleton className="h-4 w-[calc(var(--spacing-10)*4)]" />
            {grouped ? <Skeleton className="h-4 w-[calc(var(--spacing-10)*2)]" /> : null}
            <Skeleton className="h-4 w-6 md:ms-auto" />
            <Skeleton className="h-4 w-[calc(var(--spacing-10)*5)]" />
            <Skeleton className="h-4 w-8 md:ms-auto" />
          </div>
        </div>
      )}
    </>
  )
}
