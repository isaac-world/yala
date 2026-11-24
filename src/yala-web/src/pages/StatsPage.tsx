import { useId, useState } from 'react'

import { statsPeriods, type StatsLogType, type StatsPeriod } from '../api/statsApi.ts'
import type { Track } from '../api/tracksApi.ts'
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
  const trackFieldId = useId()
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const [period, setPeriod] = useState<StatsPeriod>('month')
  const [visible, setVisible] = useState(() => {
    const now = localToday()
    return { year: now.year, month: now.month }
  })
  const [chosenId, setChosenId] = useState<string | null>(null)
  const selected =
    tracks.find((track) => track.id === chosenId) ?? tracks.find((track) => track.isDefault) ?? tracks[0]
  const selectedId = selected?.id ?? ''
  const ref = periodRef(period, visible.year, visible.month)
  const wantsStats = Boolean(selected && selected.logTypeCount > 0 && selected.entryCount > 0)
  const statsQuery = useStats(wantsStats ? selectedId : '', period, ref, todayIso)
  const cards = statsQuery.data?.logTypes ?? []
  const tracksLoading = tracksQuery.isLoading
  const statsLoading = wantsStats && statsQuery.isLoading
  const loading = tracksLoading || statsLoading
  const loadError = tracksQuery.error ?? (wantsStats ? statsQuery.error : null)
  const noTracks = tracksQuery.isSuccess && tracks.length === 0
  const statsSaysNoTypes = wantsStats && statsQuery.isSuccess && cards.length === 0
  const noTypes =
    selected != null && !tracksLoading && !tracksQuery.isError && (selected.logTypeCount === 0 || statsSaysNoTypes)
  const noEntries =
    selected != null && !noTypes && !tracksLoading && !tracksQuery.isError && selected.entryCount === 0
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
      {tracks.length > 1 ? (
        <TrackSelect
          id={trackFieldId}
          tracks={tracks}
          value={selectedId}
          onChange={(id) => setChosenId(id)}
        />
      ) : null}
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
            <ButtonLink to={`/types/${selectedId}`} variant="primary" size="comfort">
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
        <ul aria-labelledby={headingId} className="flex flex-col gap-3">
          {cards.map((item) => (
            <StatCard key={item.id} item={item} period={period} />
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function TrackSelect({
  id,
  tracks,
  value,
  onChange,
}: {
  id: string
  tracks: Track[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-body text-ink">
        {copy.stats.track}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-14 w-full min-w-0 rounded-md border border-line bg-surface-1 px-4 text-body text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {tracks.map((track) => (
          <option key={track.id} value={track.id}>
            {track.name}
          </option>
        ))}
      </select>
    </div>
  )
}

function StatCard({ item, period }: { item: StatsLogType; period: StatsPeriod }) {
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
        <h2 id={headingId} className="flex min-w-0 flex-wrap items-center gap-2 text-h3 text-h-3">
          {icon ? <span aria-hidden="true">{icon}</span> : null}
          <span className="min-w-0 break-words">{item.name}</span>
        </h2>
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
