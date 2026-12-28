import { useId, useMemo, useState, type KeyboardEvent } from 'react'

import type { Entry } from '../api/entriesApi.ts'
import type { LogType } from '../api/tracksApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import {
  addDays,
  formatDayLabel,
  formatIso,
  formatMonthLabel,
  localToday,
  monthGridWeeks,
  monthRange,
  monthRows,
  monthRowsFixed,
  shiftMonth,
  trioRange,
  type MonthCell,
} from '../calendar/dates.ts'
import { useMonthSwipe } from '../calendar/useMonthSwipe.ts'
import { markersForDay } from '../calendar/markers.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { LogTypeSwatch } from '../components/LogTypeSwatch.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { useEntries } from '../entries/hooks.ts'
import { useDelayedLoading } from '../hooks/useDelayedLoading.ts'
import { useWideLayout } from '../layout/desktop.ts'
import { useLogTypes, useLogTypesForTracks, useTracks } from '../tracks/hooks.ts'
import { allTracksChoice, resolveTrackSelection, selectionScope, useTrackSelection } from '../tracks/selection.ts'
import { DaySheet } from './DaySheet.tsx'

const emptyEntries: Entry[] = []
const emptyLogTypes: LogType[] = []
const noTrackIds: string[] = []
const sectionClass =
  'mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-4 xl:max-w-none'
const dayCellClass =
  'flex w-full min-w-0 flex-col items-center justify-center rounded-md font-ui transition-colors duration-fast ease-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const dayCellCenterClass = `${dayCellClass} min-h-day gap-1 px-1 py-1 text-body`
const dayCellSideClass = `${dayCellClass} min-h-touch gap-1 px-1 py-0 text-small`
const trioGridClass =
  'grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,0.8fr)] items-center gap-3'
const sideCardClass = 'flex min-w-0 flex-col rounded-lg border border-line bg-canvas p-2 text-muted'
const centerCardClass =
  'flex min-w-0 flex-col rounded-lg border border-accent bg-surface-1 p-3 ring-1 ring-accent'
const sideTitleClass = 'mb-1 font-display text-body text-muted'
const centerTitleClass = 'mb-2 font-display text-h3 text-h-3 text-ink'
const sideWeekdayClass = 'min-w-0 py-1 text-center font-ui text-label text-muted'
const centerWeekdayClass = 'min-w-0 py-2 text-center font-ui text-small text-muted'
const sideGridClass = 'flex flex-col gap-1 p-0'
const centerGridClass = 'flex flex-col gap-1 p-1'

type CalendarLogType = LogType & { trackPosition: number }

function arrowStep(key: string): number | null {
  if (key === 'ArrowLeft') {
    return -1
  }
  if (key === 'ArrowRight') {
    return 1
  }
  if (key === 'ArrowUp') {
    return -7
  }
  if (key === 'ArrowDown') {
    return 7
  }
  return null
}

function dayLabel(iso: string, isToday: boolean, names: string[]) {
  const today = isToday ? `, ${copy.calendar.today}` : ''
  const logged = names.length > 0 ? `, ${names.join(', ')}` : ''
  return `${formatDayLabel(iso)}${today}${logged}`
}

function rowKey(row: MonthCell[], index: number) {
  return row[0]?.iso ?? `week-${index}`
}

function ChevronLeft() {
  return (
    <svg viewBox="0 0 24 24" className="size-icon shrink-0" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 24 24" className="size-icon shrink-0" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function onGridKeyDown(event: KeyboardEvent<HTMLDivElement>) {
  if (!(event.target instanceof HTMLButtonElement)) {
    return
  }
  const iso = event.target.dataset.date
  if (!iso) {
    return
  }
  const step = arrowStep(event.key)
  if (step === null) {
    return
  }
  event.preventDefault()
  const next = addDays(iso, step)
  if (!next) {
    return
  }
  event.currentTarget.querySelector<HTMLButtonElement>(`button[data-date="${next}"]`)?.focus()
}

export function CalendarPage() {
  const today = localToday()
  const todayIso = formatIso(today)
  const monthId = useId()
  const previousTitleId = useId()
  const centerTitleId = useId()
  const nextTitleId = useId()
  const wide = useWideLayout()
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const view = resolveTrackSelection(tracks, choice)
  const grouped = view.mode === 'all' || view.mode === 'tracks'
  const [visible, setVisible] = useState({ year: today.year, month: today.month })
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const scope = selectionScope(view)
  const [trackedId, setTrackedId] = useState(scope)
  if (scope !== trackedId) {
    setTrackedId(scope)
    setSelectedDate(null)
  }
  const previous = shiftMonth(visible.year, visible.month, -1)
  const next = shiftMonth(visible.year, visible.month, 1)
  const month = monthRange(visible.year, visible.month)
  const range = trioRange(visible.year, visible.month)
  const logTypesQuery = useLogTypes(view.mode === 'track' ? view.track.id : '')
  const trackData = tracksQuery.data
  const multiKey = grouped ? scope : ''
  const multiIds = useMemo(() => {
    if (!trackData || multiKey.length === 0) {
      return noTrackIds
    }
    if (multiKey === allTracksChoice) {
      return trackData.map((track) => track.id)
    }
    const wanted = new Set(multiKey.split(','))
    return trackData.filter((track) => wanted.has(track.id)).map((track) => track.id)
  }, [multiKey, trackData])
  const groupedTypeQueries = useLogTypesForTracks(multiIds)
  const entriesQuery = useEntries(scope, range.from, range.to)
  const logTypes = grouped
    ? multiIds.flatMap((id, index) => {
        const track = tracks.find((item) => item.id === id)
        return (groupedTypeQueries[index]?.data ?? emptyLogTypes).map((logType) => ({
          ...logType,
          trackPosition: track?.position ?? 0,
        }))
      })
    : (logTypesQuery.data ?? emptyLogTypes).map((logType) => ({
        ...logType,
        trackPosition: view.mode === 'track' ? view.track.position : 0,
      }))
  const entries = entriesQuery.data ?? emptyEntries
  const byDate = useMemo(() => groupByDate(entries), [entries])
  const monthHasEntries = entries.some((entry) => entry.date >= month.from && entry.date <= month.to)
  const typesLoading = grouped ? groupedTypeQueries.some((query) => query.isLoading) : logTypesQuery.isLoading
  const typesError = grouped ? (groupedTypeQueries.find((query) => query.error)?.error ?? null) : logTypesQuery.error
  const typesReady = grouped
    ? multiIds.length > 0 && groupedTypeQueries.length === multiIds.length && groupedTypeQueries.every((query) => query.isSuccess)
    : logTypesQuery.isSuccess
  const loading = tracksQuery.isLoading || typesLoading || entriesQuery.isLoading
  const showSkeleton = useDelayedLoading(loading)
  const dimmed = entriesQuery.isPlaceholderData
  const loadError = tracksQuery.error ?? (scope.length > 0 ? (typesError ?? entriesQuery.error) : null)
  const hasTypes = typesReady && logTypes.length > 0
  const showGrid = hasTypes && entriesQuery.data !== undefined && !loading
  const monthLabel = formatMonthLabel(visible.year, visible.month)
  const previousLabel = formatMonthLabel(previous.year, previous.month)
  const nextLabel = formatMonthLabel(next.year, next.month)
  const onThisMonth = visible.year === today.year && visible.month === today.month
  const rows = monthRows(visible.year, visible.month)

  function retry() {
    void tracksQuery.refetch()
    if (grouped) {
      for (const query of groupedTypeQueries) {
        void query.refetch()
      }
    } else {
      void logTypesQuery.refetch()
    }
    void entriesQuery.refetch()
  }

  function move(delta: number) {
    setSlideDirection(delta > 0 ? 'next' : 'prev')
    setVisible((current) => shiftMonth(current.year, current.month, delta))
    setSelectedDate(null)
  }

  function jumpToday() {
    const now = localToday()
    if (visible.year === now.year && visible.month === now.month) {
      return
    }
    const goingForward = now.year > visible.year || (now.year === visible.year && now.month > visible.month)
    setSlideDirection(goingForward ? 'next' : 'prev')
    setVisible({ year: now.year, month: now.month })
    setSelectedDate(null)
  }

  function openToday() {
    const now = localToday()
    setVisible({ year: now.year, month: now.month })
    setSelectedDate(formatIso(now))
  }

  const swipe = useMonthSwipe(move)
  const monthKey = `${visible.year}-${visible.month}`
  const slideClass =
    slideDirection === 'next' ? 'animate-month-slide-next' : slideDirection === 'prev' ? 'animate-month-slide-prev' : undefined
  const headingClass =
    slideDirection === 'next'
      ? 'animate-month-heading-next'
      : slideDirection === 'prev'
        ? 'animate-month-heading-prev'
        : undefined
  const centerClass =
    slideDirection === 'next'
      ? 'animate-month-center-next'
      : slideDirection === 'prev'
        ? 'animate-month-center-prev'
        : undefined

  const noTracks = tracksQuery.isSuccess && tracks.length === 0
  const noTypes = !loading && !loadError && scope.length > 0 && typesReady && logTypes.length === 0
  const navIconClass = 'min-w-touch justify-center px-0 text-muted hover:text-ink'
  const navButtons = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="quiet"
        size="touch"
        aria-label={copy.calendar.previousMonth}
        className={navIconClass}
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </Button>
      <Button variant="quiet" size="comfort" onClick={jumpToday} disabled={onThisMonth}>
        {copy.calendar.today}
      </Button>
      <Button
        variant="quiet"
        size="touch"
        aria-label={copy.calendar.nextMonth}
        className={navIconClass}
        onClick={() => move(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  )
  const monthHeading = (
    <h1 key={`heading-${monthKey}`} id={monthId} className={`font-display text-h2 text-h-2 ${headingClass ?? ''}`}>
      {monthLabel}
    </h1>
  )

  return (
    <section className={sectionClass} aria-busy={loading}>
      {wide ? (
        <div className="grid grid-cols-3 items-center gap-3">
          <div aria-hidden="true" />
          <div className="justify-self-center">
            <div className="flex flex-col items-center gap-2 text-center">
              {monthHeading}
              {navButtons}
            </div>
          </div>
          <div className="justify-self-end">
            {showGrid ? (
              <Button variant="primary" size="comfort" onClick={openToday}>
                {copy.calendar.logToday}
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {monthHeading}
          {navButtons}
        </div>
      )}
      {showSkeleton ? <MonthSkeleton weeks={wide ? monthGridWeeks : rows.length} wide={wide} /> : null}
      {!loading && loadError ? (
        <>
          <Alert tone="danger">{authErrorMessage(loadError)}</Alert>
          <Button variant="quiet" size="comfort" onClick={retry}>
            {copy.calendar.tryAgain}
          </Button>
        </>
      ) : null}
      {noTracks ? (
        <EmptyState
          title={copy.calendar.noTracksTitle}
          body={copy.calendar.noTracksBody}
          action={
            <ButtonLink to="/types" variant="primary" size="comfort">
              {copy.calendar.openTypes}
            </ButtonLink>
          }
        />
      ) : null}
      {noTypes ? (
        <EmptyState
          title={copy.calendar.noTypesTitle}
          body={copy.calendar.noTypesBody}
          action={
            <ButtonLink to={view.mode === 'track' ? `/types/${view.track.id}` : '/types'} variant="primary" size="comfort">
              {copy.calendar.openTypes}
            </ButtonLink>
          }
        />
      ) : null}
      {showGrid ? (
        <div
          data-calendar-swipe
          className={`flex touch-pan-y flex-col gap-4 overflow-x-clip transition-opacity duration-fast ease-emphasis ${
            dimmed ? 'opacity-60' : 'opacity-100'
          }`}
          onTouchStart={swipe.onTouchStart}
          onTouchEnd={swipe.onTouchEnd}
          onTouchCancel={swipe.onTouchCancel}
        >
          <div key={monthKey} className={slideClass}>
            {wide ? (
              <div className={trioGridClass}>
                <MonthGrid
                  year={previous.year}
                  month={previous.month}
                  todayIso={todayIso}
                  selectedDate={selectedDate}
                  byDate={byDate}
                  logTypes={logTypes}
                  fixedRows
                  card="side"
                  titleId={previousTitleId}
                  title={previousLabel}
                  onOpen={setSelectedDate}
                />
                <MonthGrid
                  year={visible.year}
                  month={visible.month}
                  todayIso={todayIso}
                  selectedDate={selectedDate}
                  byDate={byDate}
                  logTypes={logTypes}
                  fixedRows
                  card="center"
                  titleId={centerTitleId}
                  title={monthLabel}
                  enterClass={centerClass}
                  onOpen={setSelectedDate}
                />
                <MonthGrid
                  year={next.year}
                  month={next.month}
                  todayIso={todayIso}
                  selectedDate={selectedDate}
                  byDate={byDate}
                  logTypes={logTypes}
                  fixedRows
                  card="side"
                  titleId={nextTitleId}
                  title={nextLabel}
                  onOpen={setSelectedDate}
                />
              </div>
            ) : (
              <MonthGrid
                year={visible.year}
                month={visible.month}
                todayIso={todayIso}
                selectedDate={selectedDate}
                byDate={byDate}
                logTypes={logTypes}
                labelledBy={monthId}
                onOpen={setSelectedDate}
              />
            )}
          </div>
          {monthHasEntries ? null : <p className="font-ui text-body text-muted">{copy.calendar.empty}</p>}
          {wide ? null : (
            <Button variant="primary" size="comfort" className="self-start" onClick={openToday}>
              {copy.calendar.logToday}
            </Button>
          )}
        </div>
      ) : null}
      {selectedDate && tracks.length > 0 ? (
        <DaySheet
          key={selectedDate}
          date={selectedDate}
          entries={byDate.get(selectedDate) ?? emptyEntries}
          logTypes={logTypes}
          tracks={view.mode === 'tracks' ? view.tracks : tracks}
          grouped={grouped}
          loading={loading || (hasTypes && entriesQuery.data === undefined && !loadError)}
          error={loadError ? authErrorMessage(loadError) : null}
          onClose={() => setSelectedDate(null)}
        />
      ) : null}
    </section>
  )
}

function groupByDate(entries: readonly Entry[]) {
  const map = new Map<string, Entry[]>()
  for (const entry of entries) {
    const list = map.get(entry.date)
    if (list) {
      list.push(entry)
    } else {
      map.set(entry.date, [entry])
    }
  }
  return map
}

function MonthSkeleton({ weeks, wide }: { weeks: number; wide: boolean }) {
  const panel = (card: 'side' | 'center') => {
    const compact = card === 'side'
    return (
      <div className={compact ? sideCardClass : centerCardClass} aria-hidden="true">
        <Skeleton className={`${compact ? 'mb-1' : 'mb-2'} h-[1.25rem] w-32`} />
        <div className={compact ? sideGridClass : centerGridClass}>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, index) => (
              <Skeleton key={`weekday-${index}`} className="mx-auto h-4 w-4" />
            ))}
          </div>
          {Array.from({ length: weeks }, (_, week) => (
            <div key={week} className="grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }, (_, day) => (
                <Skeleton
                  key={day}
                  className={`${compact ? 'min-h-touch' : 'min-h-day'} w-full rounded-md`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    )
  }
  return (
    <>
      <p className="sr-only" role="status">
        {copy.calendar.loading}
      </p>
      {wide ? (
        <div className={trioGridClass}>
          {panel('side')}
          {panel('center')}
          {panel('side')}
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-1 p-1" aria-hidden="true">
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, index) => (
              <Skeleton key={`weekday-${index}`} className="mx-auto h-4 w-4" />
            ))}
          </div>
          {Array.from({ length: weeks }, (_, week) => (
            <div key={week} className="grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }, (_, day) => (
                <Skeleton key={day} className="min-h-day w-full rounded-md" />
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function MonthGrid({
  year,
  month,
  todayIso,
  selectedDate,
  byDate,
  logTypes,
  fixedRows = false,
  card,
  titleId,
  title,
  labelledBy,
  enterClass,
  onOpen,
}: {
  year: number
  month: number
  todayIso: string
  selectedDate: string | null
  byDate: Map<string, Entry[]>
  logTypes: CalendarLogType[]
  fixedRows?: boolean
  card?: 'side' | 'center'
  titleId?: string
  title?: string
  labelledBy?: string
  enterClass?: string
  onOpen: (iso: string) => void
}) {
  const label = title ?? formatMonthLabel(year, month)
  const rows = fixedRows ? monthRowsFixed(year, month) : monthRows(year, month)
  const side = card === 'side'
  const body = (
    <>
      {card ? (
        <h2 id={titleId} className={side ? sideTitleClass : centerTitleClass}>
          {label}
        </h2>
      ) : null}
      <div
        role="grid"
        aria-label={labelledBy || titleId ? undefined : label}
        aria-labelledby={labelledBy ?? titleId}
        onKeyDown={onGridKeyDown}
        className={side ? sideGridClass : centerGridClass}
      >
        <div role="row" className="grid grid-cols-7 gap-1">
          {copy.calendar.weekdays.map((weekday) => (
            <div key={weekday.name} role="columnheader" className={side ? sideWeekdayClass : centerWeekdayClass}>
              <abbr title={weekday.name} className="no-underline">
                {weekday.letter}
              </abbr>
            </div>
          ))}
        </div>
        {rows.map((row, index) => (
          <div key={rowKey(row, index)} role="row" className="grid grid-cols-7 gap-1">
            {row.map((cell) => (
              <div key={cell.iso} role="gridcell" className="min-w-0">
                <DayButton
                  iso={cell.iso}
                  day={cell.day}
                  inMonth={cell.inMonth}
                  isToday={cell.iso === todayIso}
                  open={cell.iso === selectedDate}
                  entries={byDate.get(cell.iso) ?? emptyEntries}
                  logTypes={logTypes}
                  density={side ? 'side' : 'center'}
                  onOpen={onOpen}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
  if (!card) {
    return <div className="min-w-0">{body}</div>
  }
  const cardClass = side ? sideCardClass : centerCardClass
  return <div className={enterClass ? `${cardClass} ${enterClass}` : cardClass}>{body}</div>
}

function DayButton({
  iso,
  day,
  inMonth,
  isToday,
  open,
  entries,
  logTypes,
  density = 'center',
  onOpen,
}: {
  iso: string
  day: number
  inMonth: boolean
  isToday: boolean
  open: boolean
  entries: Entry[]
  logTypes: CalendarLogType[]
  density?: 'side' | 'center'
  onOpen: (iso: string) => void
}) {
  // Side calendars only mark their own month; center/phone keep out-of-month markers.
  const markEntries = density === 'side' && !inMonth ? emptyEntries : entries
  const present = new Set(markEntries.map((entry) => entry.logTypeId))
  const ordered = logTypes.slice().sort((left, right) => {
    const trackDelta = left.trackPosition - right.trackPosition
    return trackDelta !== 0 ? trackDelta : left.position - right.position
  })
  const names = ordered.filter((logType) => present.has(logType.id)).map((logType) => logType.name)
  const markers = markersForDay(
    markEntries.map((entry) => entry.logTypeId),
    ordered,
  )
  const tone = inMonth ? 'text-ink' : 'text-muted'
  const dayText = density === 'side' ? 'text-small' : 'text-body'
  return (
    <button
      type="button"
      data-date={iso}
      aria-current={isToday ? 'date' : undefined}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={dayLabel(iso, isToday, names)}
      onClick={() => onOpen(iso)}
      className={`${density === 'side' ? dayCellSideClass : dayCellCenterClass} ${tone} hover:bg-surface-2 active:bg-surface-3 ${
        isToday ? 'ring-2 ring-inset ring-accent' : ''
      } ${open ? 'bg-surface-2' : ''}`}
    >
      <span className={`font-ui ${dayText} ${isToday ? 'underline decoration-accent underline-offset-2' : ''}`}>{day}</span>
      {markers.shown.length > 0 || markers.overflow > 0 ? (
        <span className="flex w-full min-w-0 flex-wrap items-center justify-center gap-1" aria-hidden="true">
          {markers.shown.map((marker) =>
            marker.icon ? (
              <span key={marker.id} title={marker.name} className="font-ui text-label leading-none text-ink">
                {marker.icon}
              </span>
            ) : (
              <LogTypeSwatch key={marker.id} color={marker.color} size="dot" title={marker.name} />
            ),
          )}
          {markers.overflow > 0 ? (
            <span className="font-ui text-label text-muted">{copy.calendar.overflow(markers.overflow)}</span>
          ) : null}
        </span>
      ) : null}
    </button>
  )
}
