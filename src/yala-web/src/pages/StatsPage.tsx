import { useId, useState } from 'react'

import { statsPeriods, type StatsLogType, type StatsPeriod } from '../api/statsApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { formatIso, localToday, shiftMonth } from '../calendar/dates.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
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
import { useStats } from '../stats/hooks.ts'
import { useTracks } from '../tracks/hooks.ts'
import { allTracksChoice, resolveTrackSelection, useTrackSelection } from '../tracks/selection.ts'
import { logTypeSwatch, paletteKey } from '../tracks/palette.ts'

const sectionClass = 'mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-4'
const choiceClass =
  'flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md border px-3 text-body text-ink'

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
  const isAll = view.mode === 'all'
  const selected = view.mode === 'track' ? view.track : null
  const [period, setPeriod] = useState<StatsPeriod>('month')
  const [visible, setVisible] = useState(() => {
    const now = localToday()
    return { year: now.year, month: now.month }
  })
  const selectedId = selected?.id ?? ''
  const scope = isAll ? allTracksChoice : selectedId
  const logTypeCount = isAll ? tracks.reduce((sum, track) => sum + track.logTypeCount, 0) : (selected?.logTypeCount ?? 0)
  const entryCount = isAll ? tracks.reduce((sum, track) => sum + track.entryCount, 0) : (selected?.entryCount ?? 0)
  const active = isAll || selected != null
  const ref = periodRef(period, visible.year, visible.month)
  const wantsStats = active && logTypeCount > 0 && entryCount > 0
  const statsQuery = useStats(wantsStats ? scope : '', period, ref, todayIso)
  const cards = statsQuery.data?.logTypes ?? []
  const groups = isAll ? groupByTrack(cards) : []
  const tracksLoading = tracksQuery.isLoading
  const statsLoading = wantsStats && statsQuery.isLoading
  const loading = tracksLoading || statsLoading
  const loadError = tracksQuery.error ?? (wantsStats ? statsQuery.error : null)
  const noTracks = tracksQuery.isSuccess && tracks.length === 0
  const statsSaysNoTypes = wantsStats && statsQuery.isSuccess && cards.length === 0
  const noTypes = active && !tracksLoading && !tracksQuery.isError && (logTypeCount === 0 || statsSaysNoTypes)
  const noEntries = active && !noTypes && !tracksLoading && !tracksQuery.isError && entryCount === 0
  const showCards = !loading && !loadError && wantsStats && statsQuery.isSuccess && cards.length > 0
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

  return (
    <section className={sectionClass} aria-busy={loading}>
      <fieldset aria-label={copy.stats.period} className="flex flex-wrap gap-2">
        {statsPeriods.map((id) => {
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
      {loading ? <StatsSkeleton /> : null}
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
            <ButtonLink to={isAll ? '/types' : `/types/${selectedId}`} variant="primary" size="comfort">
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
      {showCards && isAll ? (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <section key={group.trackId} aria-labelledby={`track-${group.trackId}`} className="flex flex-col gap-3">
              <h2 id={`track-${group.trackId}`} className="min-w-0 break-words text-body font-medium text-ink">
                {group.trackName}
              </h2>
              <ul aria-labelledby={headingId} className="flex flex-col gap-3">
                {group.items.map((item) => (
                  <StatCard key={item.id} item={item} period={period} heading="h3" />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
      {showCards && !isAll ? (
        <ul aria-labelledby={headingId} className="flex flex-col gap-3">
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

  return (
    <li
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface-1 p-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          data-color={paletteKey(item.color) ?? item.color}
          className="size-chip shrink-0 rounded-full"
          style={logTypeSwatch(item.color)}
        />
        <Heading id={headingId} className="flex min-w-0 flex-wrap items-center gap-2 text-h3 text-h-3">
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
        {value === null ? null : <span className="text-body text-muted"> {dayUnit(value)}</span>}
      </dd>
    </div>
  )
}

function StatsSkeleton() {
  return (
    <>
      <p className="sr-only" role="status">
        {copy.stats.loading}
      </p>
      <div className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </>
  )
}
