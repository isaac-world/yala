import { useId, useState } from 'react'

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
import { useDelayedLoading } from '../hooks/useDelayedLoading.ts'
import {
  countLine,
  countScope,
  formatDaysSince,
  formatStreakPair,
  lastLoggedLine,
  periodHeading,
  periodRef,
} from '../stats/format.ts'
import { useStats } from '../stats/hooks.ts'
import { readStatsLayout, writeStatsLayout, type StatsLayout } from '../stats/layout.ts'
import { useTracks } from '../tracks/hooks.ts'
import { resolveTrackSelection, selectionScope, useTrackSelection } from '../tracks/selection.ts'

const sectionClass = 'mx-auto flex w-full max-w-[calc(var(--spacing-14)*20)] flex-col gap-3'
const listGridClass =
  'grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 md:grid-cols-[minmax(min-content,1.4fr)_auto_minmax(min-content,1fr)_auto]'
const segmentClass =
  'flex min-h-touch min-w-touch shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-sm px-3 text-label transition-colors duration-fast ease-emphasis hover:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent'
const toggleClass =
  'inline-flex min-h-touch min-w-touch items-center justify-center rounded-sm text-ink transition-colors duration-fast ease-emphasis hover:bg-surface-2 active:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const periodLabels: Record<StatsPeriod, string> = {
  month: copy.stats.month,
  year: copy.stats.year,
  all: copy.stats.allTime,
}

export function StatsPage() {
  const todayIso = formatIso(localToday())
  const headingId = useId()
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const view = resolveTrackSelection(tracks, choice)
  const grouped = view.mode === 'all' || view.mode === 'tracks'
  const [period, setPeriod] = useState<StatsPeriod>('month')
  const [layout, setLayout] = useState<StatsLayout>(readStatsLayout)
  const [visible, setVisible] = useState(() => {
    const now = localToday()
    return { year: now.year, month: now.month }
  })
  const scope = selectionScope(view)
  const counted = view.mode === 'all' ? tracks : view.mode === 'tracks' ? view.tracks : view.mode === 'track' ? [view.track] : []
  const logTypeCount = counted.reduce((sum, track) => sum + track.logTypeCount, 0)
  const entryCount = counted.reduce((sum, track) => sum + track.entryCount, 0)
  const active = counted.length > 0
  const ref = periodRef(period, visible.year, visible.month)
  const wantsStats = active && logTypeCount > 0 && entryCount > 0
  const statsQuery = useStats(wantsStats ? scope : '', period, ref, todayIso)
  const cards = statsQuery.data?.logTypes ?? []
  const groups = grouped ? groupByTrack(cards) : []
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
  const showCards =
    !loading &&
    !loadError &&
    wantsStats &&
    (statsQuery.isSuccess || statsQuery.isPlaceholderData) &&
    cards.length > 0
  const cardsClass = `transition-opacity duration-fast ease-emphasis ${dimmed ? 'opacity-60' : 'opacity-100'}`
  const heading = periodHeading(period, visible.year, visible.month)
  const previousLabel = period === 'year' ? copy.stats.previousYear : copy.stats.previousMonth
  const nextLabel = period === 'year' ? copy.stats.nextYear : copy.stats.nextMonth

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
      {showCards ? <p className="text-small text-muted">{countScope(period)}</p> : null}
      {showSkeleton ? <StatsSkeleton layout={layout} /> : null}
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
      {showCards && grouped && layout === 'grid' ? (
        <div className={`flex flex-col gap-3 ${cardsClass}`}>
          {groups.map((group) => (
            <section key={group.trackId} aria-labelledby={`track-${group.trackId}`} className="flex flex-col gap-2">
              <h2 id={`track-${group.trackId}`} className="min-w-0 break-words text-h3 text-h-3 text-ink">
                {group.trackName}
              </h2>
              <StatCollection items={group.items} layout={layout} heading="h3" labelledBy={headingId} />
            </section>
          ))}
        </div>
      ) : null}
      {showCards && grouped && layout === 'list' ? (
        <div className={`${listGridClass} ${cardsClass}`}>
          <ListColumnHeader />
          {groups.map((group) => (
            <section
              key={group.trackId}
              aria-labelledby={`track-${group.trackId}`}
              className="col-span-3 grid min-w-0 grid-cols-subgrid md:col-span-4"
            >
              <h2
                id={`track-${group.trackId}`}
                className="col-span-3 min-w-0 break-words pt-2 text-h3 text-h-3 text-ink md:col-span-4"
              >
                {group.trackName}
              </h2>
              {group.items.map((item) => (
                <StatListRow key={item.id} item={item} heading="h3" />
              ))}
            </section>
          ))}
        </div>
      ) : null}
      {showCards && !grouped ? (
        <div className={cardsClass}>
          <StatCollection items={cards} layout={layout} heading="h2" labelledBy={headingId} />
        </div>
      ) : null}
    </section>
  )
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
  layout,
  heading,
  labelledBy,
}: {
  items: readonly StatsLogType[]
  layout: StatsLayout
  heading: 'h2' | 'h3'
  labelledBy: string
}) {
  if (layout === 'grid') {
    return (
      <ul
        aria-labelledby={labelledBy}
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-2"
      >
        {items.map((item) => (
          <StatGridCard key={item.id} item={item} heading={heading} />
        ))}
      </ul>
    )
  }
  return (
    <div className={listGridClass}>
      <ListColumnHeader />
      <ul aria-labelledby={labelledBy} className="contents">
        {items.map((item) => (
          <StatListRow key={item.id} item={item} heading={heading} />
        ))}
      </ul>
    </div>
  )
}

function ListColumnHeader() {
  return (
    <div
      className="hidden px-1 pb-1 text-label text-muted md:col-span-4 md:grid md:grid-cols-subgrid"
      aria-hidden="true"
    >
      <span />
      <span />
      <span className="md:ps-3">{copy.stats.last}</span>
      <span className="text-end">{copy.stats.streak}</span>
    </div>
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

function StatListRow({ item, heading }: { item: StatsLogType; heading: 'h2' | 'h3' }) {
  const headingId = `stat-${item.id}`
  const streak = formatStreakPair(item.trackStreaks, item.currentStreak, item.longestStreak)
  const last = item.trackStreaks
    ? lastLoggedLine(item.lastDate, item.daysSinceLast)
    : item.lastDate
      ? lastLoggedLine(item.lastDate, null)
      : copy.stats.notLogged
  const mutedCount = item.trackStreaks ? null : countLine(item.count)
  const streakLabel =
    item.trackStreaks && item.currentStreak !== null && item.longestStreak !== null
      ? copy.stats.streakSummary(item.currentStreak, item.longestStreak)
      : copy.stats.noStreak

  return (
    <li
      aria-labelledby={headingId}
      className="col-span-3 grid min-h-touch min-w-0 grid-cols-subgrid items-center gap-y-1 border-b border-line px-1 py-2 md:col-span-4"
    >
      <TypeName item={item} heading={heading} className="col-span-3 md:col-span-1" />
      <div className="min-w-0 justify-self-end">
        <HeroFigure item={item} />
      </div>
      <p className="min-w-0 break-words text-small text-muted md:ps-3">
        {last}
        {mutedCount ? ` · ${mutedCount}` : ''}
      </p>
      <p className="text-end text-small tabular-nums text-ink">
        <span className="sr-only">{streakLabel}</span>
        <span aria-hidden="true">{streak}</span>
      </p>
    </li>
  )
}

function StatGridCard({ item, heading }: { item: StatsLogType; heading: 'h2' | 'h3' }) {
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
      aria-labelledby={headingId}
      className="flex h-full min-w-0 flex-col gap-2 rounded-md border border-line bg-surface-1 p-3"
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

function StatsSkeleton({ layout }: { layout: StatsLayout }) {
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
        <div className="flex flex-col gap-2" aria-hidden="true">
          <Skeleton className="h-touch w-full" />
          <Skeleton className="h-touch w-full" />
          <Skeleton className="h-touch w-full" />
        </div>
      )}
    </>
  )
}
