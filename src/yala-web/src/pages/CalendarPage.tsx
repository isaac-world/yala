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
  monthRange,
  monthRows,
  shiftMonth,
  type MonthCell,
} from '../calendar/dates.ts'
import { markersForDay } from '../calendar/markers.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { useEntries } from '../entries/hooks.ts'
import { useLogTypes, useLogTypesForTracks, useTracks } from '../tracks/hooks.ts'
import { allTracksChoice, resolveTrackSelection, selectionScope, useTrackSelection } from '../tracks/selection.ts'
import { logTypeSwatch, paletteKey } from '../tracks/palette.ts'
import { DaySheet } from './DaySheet.tsx'

const emptyEntries: Entry[] = []
const emptyLogTypes: LogType[] = []
const noTrackIds: string[] = []
const sectionClass = 'mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-4'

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

function rowKey(row: Array<MonthCell | null>, index: number) {
  return row.find((cell) => cell)?.iso ?? `blank-${index}`
}

export function CalendarPage() {
  const today = localToday()
  const todayIso = formatIso(today)
  const monthId = useId()
  const tracksQuery = useTracks()
  const tracks = tracksQuery.data ?? []
  const choice = useTrackSelection((state) => state.choice)
  const view = resolveTrackSelection(tracks, choice)
  const grouped = view.mode === 'all' || view.mode === 'tracks'
  const [visible, setVisible] = useState({ year: today.year, month: today.month })
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const scope = selectionScope(view)
  const [trackedId, setTrackedId] = useState(scope)
  if (scope !== trackedId) {
    setTrackedId(scope)
    setSelectedDate(null)
  }
  const range = monthRange(visible.year, visible.month)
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
  const typesLoading = grouped ? groupedTypeQueries.some((query) => query.isLoading) : logTypesQuery.isLoading
  const typesError = grouped ? (groupedTypeQueries.find((query) => query.error)?.error ?? null) : logTypesQuery.error
  const typesReady = grouped
    ? multiIds.length > 0 && groupedTypeQueries.length === multiIds.length && groupedTypeQueries.every((query) => query.isSuccess)
    : logTypesQuery.isSuccess
  const loading = tracksQuery.isLoading || typesLoading || entriesQuery.isLoading
  const loadError = tracksQuery.error ?? (scope.length > 0 ? (typesError ?? entriesQuery.error) : null)
  const hasTypes = typesReady && logTypes.length > 0
  const showGrid = hasTypes && entriesQuery.data !== undefined && !loading
  const monthLabel = formatMonthLabel(visible.year, visible.month)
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
    setVisible((current) => shiftMonth(current.year, current.month, delta))
    setSelectedDate(null)
  }

  function jumpToday() {
    const now = localToday()
    setVisible({ year: now.year, month: now.month })
    setSelectedDate(null)
  }

  function openToday() {
    const now = localToday()
    setVisible({ year: now.year, month: now.month })
    setSelectedDate(formatIso(now))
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

  const noTracks = tracksQuery.isSuccess && tracks.length === 0
  const noTypes = !loading && !loadError && scope.length > 0 && typesReady && logTypes.length === 0

  return (
    <section className={sectionClass} aria-busy={loading}>
      <div className="flex flex-col gap-3">
        <h1 id={monthId} className="text-h2 text-h-2">
          {monthLabel}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="quiet" size="comfort" aria-label={copy.calendar.previousMonth} onClick={() => move(-1)}>
            {copy.calendar.previous}
          </Button>
          <Button variant="quiet" size="comfort" aria-label={copy.calendar.nextMonth} onClick={() => move(1)}>
            {copy.calendar.next}
          </Button>
          <Button variant="quiet" size="comfort" onClick={jumpToday} disabled={onThisMonth}>
            {copy.calendar.today}
          </Button>
        </div>
      </div>
      {loading ? <MonthSkeleton /> : null}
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
        <>
          <div role="grid" aria-labelledby={monthId} onKeyDown={onGridKeyDown} className="flex flex-col gap-1 p-1">
            <div role="row" className="grid grid-cols-7 gap-1">
              {copy.calendar.weekdays.map((weekday) => (
                <div key={weekday.name} role="columnheader" className="min-w-0 py-2 text-center text-small text-muted">
                  <abbr title={weekday.name} className="no-underline">
                    {weekday.letter}
                  </abbr>
                </div>
              ))}
            </div>
            {rows.map((row, index) => (
              <div key={rowKey(row, index)} role="row" className="grid grid-cols-7 gap-1">
                {row.map((cell, cellIndex) =>
                  cell ? (
                    <div key={cell.iso} role="gridcell" className="min-w-0">
                      <DayButton
                        iso={cell.iso}
                        day={cell.day}
                        isToday={cell.iso === todayIso}
                        open={cell.iso === selectedDate}
                        entries={byDate.get(cell.iso) ?? emptyEntries}
                        logTypes={logTypes}
                        onOpen={setSelectedDate}
                      />
                    </div>
                  ) : (
                    <div key={`empty-${cellIndex}`} role="gridcell" className="min-h-day min-w-0" />
                  ),
                )}
              </div>
            ))}
          </div>
          {entries.length === 0 ? <p className="text-small text-muted">{copy.calendar.empty}</p> : null}
          <Button variant="primary" size="comfort" className="self-start" onClick={openToday}>
            {copy.calendar.logToday}
          </Button>
        </>
      ) : null}
      {selectedDate && hasTypes && entriesQuery.data ? (
        <DaySheet
          key={selectedDate}
          date={selectedDate}
          entries={byDate.get(selectedDate) ?? emptyEntries}
          logTypes={logTypes}
          tracks={view.mode === 'tracks' ? view.tracks : tracks}
          grouped={grouped}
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

function MonthSkeleton() {
  return (
    <>
      <p className="sr-only" role="status">
        {copy.calendar.loading}
      </p>
      <div className="grid grid-cols-7 gap-1" aria-hidden="true">
        {Array.from({ length: 35 }, (_, index) => (
          <Skeleton key={index} className="min-h-day w-full" />
        ))}
      </div>
    </>
  )
}

function DayButton({
  iso,
  day,
  isToday,
  open,
  entries,
  logTypes,
  onOpen,
}: {
  iso: string
  day: number
  isToday: boolean
  open: boolean
  entries: Entry[]
  logTypes: Array<LogType & { trackPosition: number }>
  onOpen: (iso: string) => void
}) {
  const present = new Set(entries.map((entry) => entry.logTypeId))
  const ordered = logTypes.slice().sort((left, right) => {
    const trackDelta = left.trackPosition - right.trackPosition
    return trackDelta !== 0 ? trackDelta : left.position - right.position
  })
  const names = ordered.filter((logType) => present.has(logType.id)).map((logType) => logType.name)
  const markers = markersForDay(
    entries.map((entry) => entry.logTypeId),
    ordered,
  )
  return (
    <button
      type="button"
      data-date={iso}
      aria-current={isToday ? 'date' : undefined}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={dayLabel(iso, isToday, names)}
      onClick={() => onOpen(iso)}
      className={`flex min-h-day w-full min-w-0 flex-col items-center justify-center gap-1 rounded-md px-1 py-1 text-body text-ink transition-colors duration-fast ease-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        isToday ? 'outline-2 outline-offset-2 outline-accent' : ''
      } ${open ? 'bg-surface-2' : ''}`}
    >
      <span className={isToday ? 'underline' : undefined}>{day}</span>
      {markers.shown.length > 0 || markers.overflow > 0 ? (
        <span className="flex w-full min-w-0 flex-wrap items-center justify-center gap-1" aria-hidden="true">
          {markers.shown.map((marker) =>
            marker.icon ? (
              <span key={marker.id} title={marker.name} className="text-label leading-none text-ink">
                {marker.icon}
              </span>
            ) : (
              <span
                key={marker.id}
                title={marker.name}
                data-color={paletteKey(marker.color) ?? marker.color}
                className="size-dot shrink-0 rounded-full"
                style={logTypeSwatch(marker.color)}
              />
            ),
          )}
          {markers.overflow > 0 ? (
            <span className="text-label text-muted">{copy.calendar.overflow(markers.overflow)}</span>
          ) : null}
        </span>
      ) : null}
    </button>
  )
}
