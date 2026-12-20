import { useId, useMemo, useState } from 'react'

import { type StatsLogType, type StatsPeriod } from '../api/statsApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { formatIso, localToday, shiftMonth } from '../calendar/dates.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { LogTypeSwatch } from '../components/LogTypeSwatch.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import {
  countScope,
  dayUnit,
  daysSinceSentence,
  entryUnit,
  formatDaysSince,
  formatLastDate,
  periodHeading,
  periodRef,
} from '../stats/format.ts'
import { HeatmapSkeleton, MonthHeatmap, YearHeatmap } from '../stats/Heatmap.tsx'
import { countEntriesByDate, heatmapPaint } from '../stats/heatmap.ts'
import { useHeatmapEntries, useStats } from '../stats/hooks.ts'
import { logTypeColor } from '../tracks/palette.ts'
import { useTracks } from '../tracks/hooks.ts'
import { resolveTrackSelection, selectionScope, useTrackSelection } from '../tracks/selection.ts'

const sectionClass = 'mx-auto flex w-full flex-col gap-4'
const choiceClass =
  'flex min-h-14 min-w-0 cursor-pointer items-center gap-3 rounded-md border px-3 text-body text-ink'
const cardGridClass =
  'grid grid-cols-[repeat(auto-fit,minmax(min(100%,calc(var(--spacing-14)*5)),1fr))] gap-3'
const periodOrder: StatsPeriod[] = ['year', 'month', 'all']

const periodLabels: Record<StatsPeriod, string> = {
  month: copy.stats.month,
  year: copy.stats.year,
  all: copy.stats.allTime,
}

export function StatsPage() {
  const todayIso = formatIso(localToday())
  const todayYear = localToday().year
  const headingId = useId()
  const heatmapId = useId()
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const view = resolveTrackSelection(tracks, choice)
  const grouped = view.mode === 'all' || view.mode === 'tracks'
  const [period, setPeriod] = useState<StatsPeriod>('year')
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
  const heatmapQuery = useHeatmapEntries(
    wantsStats ? scope : '',
    period,
    visible.year,
    visible.month,
    entryCount,
    todayYear,
    wantsStats,
  )
  const cards = statsQuery.data?.logTypes ?? []
  const groups = grouped ? groupByTrack(cards) : []
  const counts = useMemo(() => countEntriesByDate(heatmapQuery.entries), [heatmapQuery.entries])
  const tracksLoading = tracksQuery.isLoading
  const statsLoading = wantsStats && statsQuery.isLoading
  const heatmapLoading = wantsStats && heatmapQuery.isLoading
  const loading = tracksLoading || statsLoading || heatmapLoading
  const loadError = tracksQuery.error ?? (wantsStats ? (statsQuery.error ?? heatmapQuery.error) : null)
  const noTracks = tracksQuery.isSuccess && tracks.length === 0
  const statsSaysNoTypes = wantsStats && statsQuery.isSuccess && cards.length === 0
  const noTypes = active && !tracksLoading && !tracksQuery.isError && (logTypeCount === 0 || statsSaysNoTypes)
  const noEntries = active && !noTypes && !tracksLoading && !tracksQuery.isError && entryCount === 0
  const showCards = !loading && !loadError && wantsStats && statsQuery.isSuccess && cards.length > 0
  const heading = periodHeading(period, visible.year, visible.month)
  const previousLabel = period === 'year' ? copy.stats.previousYear : copy.stats.previousMonth
  const nextLabel = period === 'year' ? copy.stats.nextYear : copy.stats.nextMonth
  const singleColor = cards.length === 1 ? (logTypeColor(cards[0]?.color ?? '').swatch.background) : null
  const paint = heatmapPaint(singleColor)

  function retry() {
    void tracksQuery.refetch()
    void statsQuery.refetch()
    void heatmapQuery.refetch()
  }

  function move(delta: number) {
    setVisible((current) =>
      period === 'year' ? { year: current.year + delta, month: current.month } : shiftMonth(current.year, current.month, delta),
    )
  }

  return (
    <section className={sectionClass} aria-busy={loading}>
      <fieldset aria-label={copy.stats.period} className="flex flex-wrap gap-2">
        {periodOrder.map((id) => {
          const selectedPeriod = period === id
          return (
            <label
              key={id}
              className={`${choiceClass} ${selectedPeriod ? 'border-accent bg-surface-2' : 'border-line bg-surface-1'}`}
            >
              <input
                type="radio"
                name="period"
                value={id}
                checked={selectedPeriod}
                onChange={() => setPeriod(id)}
                className="size-icon shrink-0 accent-accent"
              />
              <span className="min-w-0 break-words">{periodLabels[id]}</span>
            </label>
          )
        })}
      </fieldset>
      <div className="flex flex-col gap-3">
        <h1 id={headingId} className="text-h2 text-h-2">
          {heading}
        </h1>
        {period === 'all' ? null : (
          <div className="flex flex-wrap gap-2">
            <Button variant="quiet" size="comfort" aria-label={previousLabel} onClick={() => move(-1)}>
              {copy.stats.previous}
            </Button>
            <Button variant="quiet" size="comfort" aria-label={nextLabel} onClick={() => move(1)}>
              {copy.stats.next}
            </Button>
          </div>
        )}
      </div>
      {loading ? <StatsSkeleton period={period} /> : null}
      {!loading && loadError ? (
        <>
          <Alert tone="danger">{authErrorMessage(loadError)}</Alert>
          <Button variant="quiet" size="comfort" onClick={retry}>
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
      {showCards ? (
        <section aria-labelledby={heatmapId} className="flex min-w-0 flex-col gap-4">
          <h2 id={heatmapId} className="text-h3 text-h-3">
            {copy.stats.heatmap}
          </h2>
          {period === 'month' ? (
            <MonthHeatmap
              year={visible.year}
              month={visible.month}
              counts={counts}
              paint={paint}
              todayIso={todayIso}
              labelledBy={heatmapId}
            />
          ) : (
            <div className="flex flex-col gap-6">
              {heatmapQuery.years.map((year, index) => (
                <section key={year} aria-labelledby={`${heatmapId}-${year}`} className="flex min-w-0 flex-col gap-3">
                  {period === 'all' ? (
                    <h3 id={`${heatmapId}-${year}`} className="text-h3 text-h-3">
                      {year}
                    </h3>
                  ) : (
                    <span id={`${heatmapId}-${year}`} className="sr-only">
                      {year}
                    </span>
                  )}
                  <YearHeatmap
                    year={year}
                    counts={counts}
                    paint={paint}
                    todayIso={todayIso}
                    labelledBy={period === 'all' ? `${heatmapId}-${year}` : heatmapId}
                    legend={index === heatmapQuery.years.length - 1}
                  />
                </section>
              ))}
            </div>
          )}
        </section>
      ) : null}
      {showCards && grouped ? (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <section key={group.trackId} aria-labelledby={`track-${group.trackId}`} className="flex flex-col gap-3">
              <h2 id={`track-${group.trackId}`} className="min-w-0 break-words text-h3 text-h-3 text-ink">
                {group.trackName}
              </h2>
              <ul aria-labelledby={headingId} className={cardGridClass}>
                {group.items.map((item) => (
                  <StatCard key={item.id} item={item} period={period} heading="h3" />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
      {showCards && !grouped ? (
        <ul aria-labelledby={headingId} className={cardGridClass}>
          {cards.map((item) => (
            <StatCard key={item.id} item={item} period={period} heading="h2" />
          ))}
        </ul>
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

function StatCard({
  item,
  period,
  heading: Heading,
}: {
  item: StatsLogType
  period: StatsPeriod
  heading: 'h2' | 'h3'
}) {
  const headingId = `stat-${item.id}`
  const icon = item.iconKind === 'none' ? null : item.iconValue
  const last = formatLastDate(item.lastDate)
  const since = daysSinceSentence(item.daysSinceLast)
  const emphasiseSince = !item.trackStreaks
  const paint = logTypeColor(item.color)

  return (
    <li
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface-1 p-4"
      style={{ borderColor: paint.chip.borderColor, background: paint.chip.background }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <LogTypeSwatch color={item.color} />
        <Heading id={headingId} className="flex min-w-0 flex-wrap items-baseline gap-2 text-h3 text-h-3">
          {icon ? <span aria-hidden="true">{icon}</span> : null}
          <span className="min-w-0 break-words">{item.name}</span>
        </Heading>
      </div>
      {emphasiseSince ? <DaysSinceFigure days={item.daysSinceLast} /> : <CountFigure count={item.count} period={period} />}
      {item.daysSinceLast === null ? (
        emphasiseSince ? null : <p className="text-body text-ink">{copy.stats.notLogged}</p>
      ) : (
        <>
          {last ? <p className="text-body text-ink">{`${copy.stats.lastLogged} ${last}`}</p> : null}
          {emphasiseSince || !since ? null : <p className="text-body text-muted">{since}</p>}
        </>
      )}
      {emphasiseSince ? (
        <p className="text-body text-muted">
          {item.count} {entryUnit(item.count)} {countScope(period)}
        </p>
      ) : null}
      {item.trackStreaks ? (
        <dl className="flex flex-col gap-2">
          <StreakLine label={copy.stats.currentStreak} value={item.currentStreak} />
          <StreakLine label={copy.stats.longestStreak} value={item.longestStreak} />
        </dl>
      ) : null}
    </li>
  )
}

function CountFigure({ count, period }: { count: number; period: StatsPeriod }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className="text-stat-number text-ink">{count}</span>
      <span className="min-w-0 text-stat-unit text-muted">
        {entryUnit(count)} {countScope(period)}
      </span>
    </p>
  )
}

function DaysSinceFigure({ days }: { days: number | null }) {
  const formatted = formatDaysSince(days)
  if (formatted.kind === 'count') {
    return (
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-stat-number text-ink">{formatted.days}</span>
        <span className="min-w-0 text-stat-unit text-muted">{formatted.unit}</span>
      </p>
    )
  }
  const text = formatted.kind === 'word' ? formatted.text : copy.stats.notLogged
  return <p className="text-h2 text-h-2 text-ink">{text}</p>
}

function StreakLine({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <dt className="text-body text-muted">{label}</dt>
      <dd className="text-h3 text-h-3 text-ink tabular-nums">
        {value === null ? '—' : value}
        {value === null ? null : <span className="font-ui text-body text-muted"> {dayUnit(value)}</span>}
      </dd>
    </div>
  )
}

function StatsSkeleton({ period }: { period: StatsPeriod }) {
  return (
    <>
      <p className="sr-only" role="status">
        {copy.stats.loading}
      </p>
      <div className="flex flex-col gap-4" aria-hidden="true">
        <HeatmapSkeleton period={period} />
        <div className={cardGridClass}>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </div>
    </>
  )
}
