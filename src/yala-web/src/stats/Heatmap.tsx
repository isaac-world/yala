import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import {
  addDays,
  formatDayLabel,
  formatIso,
  monthCells,
  parseIsoDate,
} from '../calendar/dates.ts'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { entryUnit } from './format.ts'
import {
  heatFill,
  heatLevel,
  maxDayCount,
  monthStartIso,
  yearWeeks,
  type HeatLevel,
} from './heatmap.ts'

const cellClass =
  'relative flex size-touch shrink-0 items-center justify-center rounded-xs font-ui text-label text-ink transition-colors duration-fast ease-emphasis hover:outline-2 hover:outline-offset-1 hover:outline-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent'

const todayClass = 'ring-2 ring-offset-2 ring-ink ring-offset-canvas'

type HeatmapProps = {
  counts: ReadonlyMap<string, number>
  paint: string
  todayIso: string
  labelledBy: string
}

function dayCopy(iso: string, count: number, todayIso: string) {
  const today = iso === todayIso ? `, ${copy.stats.today}` : ''
  return `${formatDayLabel(iso)}${today}, ${count} ${entryUnit(count)}`
}

type DayAnchor = {
  text: string
  rect: DOMRect
}

function DayTooltip({ anchor }: { anchor: DayAnchor | null }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [place, setPlace] = useState({ left: 0, top: 0 })
  useLayoutEffect(() => {
    const tip = ref.current
    if (!anchor || !tip) {
      return
    }
    const box = tip.getBoundingClientRect()
    const margin = 8
    const left = Math.min(
      Math.max(anchor.rect.left + anchor.rect.width / 2 - box.width / 2, margin),
      window.innerWidth - box.width - margin,
    )
    const above = anchor.rect.top - box.height - margin
    const top = above >= margin ? above : anchor.rect.bottom + margin
    setPlace({ left, top })
  }, [anchor])
  if (!anchor) {
    return null
  }
  return (
    <span
      ref={ref}
      role="tooltip"
      className="pointer-events-none fixed z-30 max-w-[calc(100vw-var(--spacing-8))] rounded-md border border-line bg-surface-1 px-3 py-2 text-start text-small text-ink"
      style={{ left: place.left, top: place.top }}
    >
      {anchor.text}
    </span>
  )
}

function HeatCell({
  iso,
  count,
  max,
  paint,
  todayIso,
  showDay,
  tabIndex,
  onPoint,
}: {
  iso: string
  count: number
  max: number
  paint: string
  todayIso: string
  showDay: boolean
  tabIndex: number
  onPoint: (iso: string, button: HTMLButtonElement) => void
}) {
  const level = heatLevel(count, max)
  const label = dayCopy(iso, count, todayIso)
  const date = parseIsoDate(iso)
  return (
    <button
      type="button"
      data-date={iso}
      tabIndex={tabIndex}
      aria-label={label}
      aria-current={iso === todayIso ? 'date' : undefined}
      onFocus={(event) => onPoint(iso, event.currentTarget)}
      onMouseEnter={(event) => onPoint(iso, event.currentTarget)}
      className={`${cellClass} ${iso === todayIso ? todayClass : ''}`}
      style={{ background: heatFill(level, paint) }}
    >
      {showDay && date ? date.day : null}
    </button>
  )
}

function Legend({ paint }: { paint: string }) {
  const levels: HeatLevel[] = [0, 1, 2, 3, 4]
  return (
    <p className="flex flex-wrap items-center gap-2 text-small text-muted">
      <span>{copy.stats.legendLess}</span>
      {levels.map((level) => (
        <span
          key={level}
          aria-hidden="true"
          className="size-icon rounded-xs border border-line"
          style={{ background: heatFill(level, paint) }}
        />
      ))}
      <span>{copy.stats.legendMore}</span>
    </p>
  )
}

function moveFocus(root: HTMLElement, iso: string, step: number) {
  const next = addDays(iso, step)
  if (!next) {
    return
  }
  root.querySelector<HTMLButtonElement>(`button[data-date="${next}"]`)?.focus()
}

function onGridKeyDown(event: KeyboardEvent<HTMLDivElement>, layout: 'month' | 'year') {
  if (!(event.target instanceof HTMLButtonElement)) {
    return
  }
  const iso = event.target.dataset.date
  if (!iso) {
    return
  }
  const step =
    layout === 'year'
      ? event.key === 'ArrowLeft'
        ? -7
        : event.key === 'ArrowRight'
          ? 7
          : event.key === 'ArrowUp'
            ? -1
            : event.key === 'ArrowDown'
              ? 1
              : null
      : event.key === 'ArrowLeft'
        ? -1
        : event.key === 'ArrowRight'
          ? 1
          : event.key === 'ArrowUp'
            ? -7
            : event.key === 'ArrowDown'
              ? 7
              : null
  if (step === null) {
    return
  }
  event.preventDefault()
  moveFocus(event.currentTarget, iso, step)
}

export function YearHeatmap({
  year,
  counts,
  paint,
  todayIso,
  labelledBy,
  legend = true,
}: HeatmapProps & { year: number; legend?: boolean }) {
  const weeks = useMemo(() => yearWeeks(year), [year])
  const max = maxDayCount(counts)
  const firstIso = formatIso({ year, month: 1, day: 1 })
  const [active, setActive] = useState(todayIso.startsWith(String(year)) ? todayIso : firstIso)
  const [anchor, setAnchor] = useState<DayAnchor | null>(null)
  const activeCount = counts.get(active) ?? 0
  const gridId = useId()
  const scrollerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!todayIso.startsWith(String(year))) {
      return
    }
    const button = scrollerRef.current?.querySelector<HTMLButtonElement>(`button[data-date="${todayIso}"]`)
    if (typeof button?.scrollIntoView === 'function') {
      button.scrollIntoView({ inline: 'center', block: 'nearest' })
    }
  }, [todayIso, year])

  function point(iso: string, button: HTMLButtonElement) {
    setActive(iso)
    setAnchor({ text: dayCopy(iso, counts.get(iso) ?? 0, todayIso), rect: button.getBoundingClientRect() })
  }

  return (
    <div className="flex min-w-0 flex-col gap-3" onMouseLeave={() => setAnchor(null)}>
      <div ref={scrollerRef} className="overflow-x-auto pb-1">
        <div className="inline-flex min-w-max flex-col gap-1">
          <div className="flex gap-1 ps-14" aria-hidden="true">
            {weeks.map((week, index) => {
              const start = week.find((cell) => cell.iso && parseIsoDate(cell.iso)?.day === 1)
              const date = start?.iso ? parseIsoDate(start.iso) : null
              return (
                <span key={week[0]?.iso ?? `pad-${index}`} className="size-touch shrink-0 text-label text-muted">
                  {date ? copy.stats.shortMonths[date.month - 1] : ''}
                </span>
              )
            })}
          </div>
          <div className="flex gap-1">
            <div className="sticky start-0 z-10 flex w-14 shrink-0 flex-col gap-1 bg-canvas" aria-hidden="true">
              {copy.calendar.weekdays.map((weekday) => (
                <span key={weekday.name} className="flex size-touch items-center text-label text-muted">
                  {weekday.letter}
                </span>
              ))}
            </div>
            <div
              id={gridId}
              role="grid"
              aria-labelledby={labelledBy}
              onKeyDown={(event) => onGridKeyDown(event, 'year')}
              className="flex gap-1"
            >
              {weeks.map((week, index) => (
                <div key={week.find((cell) => cell.iso)?.iso ?? `week-${index}`} role="row" className="flex flex-col gap-1">
                  {week.map((cell, dayIndex) =>
                    cell.iso ? (
                      <div key={cell.iso} role="gridcell">
                        <HeatCell
                          iso={cell.iso}
                          count={counts.get(cell.iso) ?? 0}
                          max={max}
                          paint={paint}
                          todayIso={todayIso}
                          showDay={false}
                          tabIndex={cell.iso === active ? 0 : -1}
                          onPoint={point}
                        />
                      </div>
                    ) : (
                      <div key={`empty-${index}-${dayIndex}`} role="gridcell" className="size-touch" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="min-w-0 break-words text-small text-ink" aria-live="polite">
        {dayCopy(active, activeCount, todayIso)}
      </p>
      {legend ? <Legend paint={paint} /> : null}
      <DayTooltip anchor={anchor} />
    </div>
  )
}

export function MonthHeatmap({
  year,
  month,
  counts,
  paint,
  todayIso,
  labelledBy,
}: HeatmapProps & { year: number; month: number }) {
  const cells = monthCells(year, month)
  const max = maxDayCount(counts)
  const first = monthStartIso(year, month)
  const monthKey = `${year}-${String(month).padStart(2, '0')}`
  const [active, setActive] = useState(todayIso.startsWith(monthKey) ? todayIso : first)
  const [anchor, setAnchor] = useState<DayAnchor | null>(null)
  const activeCount = counts.get(active) ?? 0
  const rows: (typeof cells)[] = []
  for (let index = 0; index < cells.length; index += 7) {
    rows.push(cells.slice(index, index + 7))
  }

  function point(iso: string, button: HTMLButtonElement) {
    setActive(iso)
    setAnchor({ text: dayCopy(iso, counts.get(iso) ?? 0, todayIso), rect: button.getBoundingClientRect() })
  }

  return (
    <div className="flex min-w-0 flex-col gap-3" onMouseLeave={() => setAnchor(null)}>
      <div role="grid" aria-labelledby={labelledBy} onKeyDown={(event) => onGridKeyDown(event, 'month')} className="flex flex-col gap-1">
        <div role="row" className="grid grid-cols-7 gap-1">
          {copy.calendar.weekdays.map((weekday) => (
            <div key={weekday.name} role="columnheader" className="min-w-0 py-2 text-center font-ui text-small text-muted">
              <abbr title={weekday.name} className="no-underline">
                {weekday.letter}
              </abbr>
            </div>
          ))}
        </div>
        {rows.map((row, index) => (
          <div key={row[0]?.iso ?? `week-${index}`} role="row" className="grid grid-cols-7 gap-1">
            {row.map((cell) => (
              <div key={cell.iso} role="gridcell" className="flex min-w-0 justify-center">
                {cell.inMonth ? (
                  <HeatCell
                    iso={cell.iso}
                    count={counts.get(cell.iso) ?? 0}
                    max={max}
                    paint={paint}
                    todayIso={todayIso}
                    showDay
                    tabIndex={cell.iso === active ? 0 : -1}
                    onPoint={point}
                  />
                ) : (
                  <span className="flex size-touch items-center justify-center font-ui text-label text-muted">
                    {cell.day}
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="min-w-0 break-words text-small text-ink" aria-live="polite">
        {dayCopy(active, activeCount, todayIso)}
      </p>
      <Legend paint={paint} />
      <DayTooltip anchor={anchor} />
    </div>
  )
}

export function HeatmapSkeleton({ period }: { period: 'month' | 'year' | 'all' }) {
  if (period === 'month') {
    return (
      <div className="flex flex-col gap-1" aria-hidden="true">
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={`weekday-${index}`} className="mx-auto h-4 w-4" />
          ))}
        </div>
        {Array.from({ length: 5 }, (_, week) => (
          <div key={week} className="grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, day) => (
              <Skeleton key={day} className="mx-auto size-touch rounded-sm" />
            ))}
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: period === 'all' ? 2 : 1 }, (_, year) => (
        <Skeleton
          key={year}
          className="h-[calc(var(--spacing-touch)*7+var(--spacing-6))] w-full rounded-md"
        />
      ))}
    </div>
  )
}
