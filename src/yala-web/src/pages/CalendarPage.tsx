import { useState } from 'react'

import { copy } from '../copy.ts'
import { logTypes } from '../generated/themes.ts'
import { pulse } from '../haptic.ts'
import { Button } from '../components/Button.tsx'
import { SheetDialog } from '../components/SheetDialog.tsx'

function monthCells(year: number, month: number) {
  const first = new Date(year, month, 1)
  const leading = (first.getDay() + 6) % 7
  const count = new Date(year, month + 1, 0).getDate()
  const cells: Array<number | null> = Array.from({ length: leading }, () => null)
  for (let day = 1; day <= count; day += 1) {
    cells.push(day)
  }
  while (cells.length % 7 !== 0) {
    cells.push(null)
  }
  return cells
}

function todayParts() {
  const today = new Date()
  return { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() }
}

function isoDate(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function monthTitle(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })
}

function dayTitle(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export function CalendarPage() {
  const parts = todayParts()
  const year = parts.year
  const month = parts.month
  const todayDay = parts.day
  const cells = monthCells(year, month)
  const [selected, setSelected] = useState<string | null>(null)
  const [logged, setLogged] = useState<string | null>(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const title = selected ? dayTitle(selected) : ''

  function openDay(day: number) {
    setSelected(isoDate(year, month, day))
    setLogged(null)
    setNoteOpen(false)
  }

  function toggleType(id: string) {
    pulse()
    setLogged((current) => (current === id ? null : id))
  }

  return (
    <section className="mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-4">
      <h1 className="text-h2">
        {monthTitle(year, month)}
      </h1>
      <div className="overflow-x-auto">
        <div className="grid grid-cols-7 gap-1">
          {copy.calendar.weekdays.map((weekday) => (
            <div key={weekday.name} className="py-2 text-center text-small text-muted">
              <abbr title={weekday.name} className="no-underline">
                {weekday.letter}
              </abbr>
            </div>
          ))}
          {cells.map((day, index) =>
            day === null ? (
              <div key={`empty-${index}`} className="min-h-touch" />
            ) : (
              <button
                key={day}
                type="button"
                aria-current={day === todayDay ? 'date' : undefined}
                aria-label={
                  day === todayDay
                    ? `${copy.calendar.today}, ${isoDate(year, month, day)}`
                    : isoDate(year, month, day)
                }
                onClick={() => openDay(day)}
                className={`min-h-touch rounded-md text-body transition-colors duration-fast ease-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:min-h-day ${
                  day === todayDay ? 'outline-2 outline-offset-2 outline-accent' : 'text-ink'
                }`}
              >
                {day}
              </button>
            ),
          )}
        </div>
      </div>
      <p className="text-small text-muted">{copy.calendar.empty}</p>
      <Button variant="primary" onClick={() => openDay(todayDay)}>
        {copy.calendar.logToday}
      </Button>
      <SheetDialog
        open={selected !== null}
        title={title}
        closeLabel={copy.sheet.close}
        onClose={() => setSelected(null)}
      >
        {logTypes.map((type) => (
          <button
            key={type.id}
            type="button"
            aria-pressed={logged === type.id}
            onClick={() => toggleType(type.id)}
            className={`flex min-h-touch items-center gap-3 rounded-md border px-3 text-body transition-colors duration-fast ease-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              logged === type.id ? 'border-accent bg-surface-2' : 'border-line bg-surface-1'
            }`}
          >
            <span
              aria-hidden="true"
              className="size-chip shrink-0 rounded-full"
              style={{ background: `var(--yala-color-log-${type.id})` }}
            />
            {type.name}
          </button>
        ))}
        {noteOpen ? (
          <label className="flex flex-col gap-2 text-small text-muted">
            {copy.sheet.note}
            <textarea
              maxLength={280}
              className="min-h-14 rounded-md border border-line bg-canvas p-3 text-body text-ink"
            />
            <span>{copy.sheet.noteHint}</span>
          </label>
        ) : (
          <Button variant="quiet" onClick={() => setNoteOpen(true)}>
            {copy.sheet.addNote}
          </Button>
        )}
      </SheetDialog>
    </section>
  )
}
