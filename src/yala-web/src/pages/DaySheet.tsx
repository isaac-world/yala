import { useId, useState, type FormEvent } from 'react'

import type { Entry } from '../api/entriesApi.ts'
import type { LogType } from '../api/tracksApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { addDays, formatDayLabel, inclusiveDayCount, maxInclusiveDays, parseIsoDate } from '../calendar/dates.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { SheetDialog } from '../components/SheetDialog.tsx'
import { TextField } from '../components/TextField.tsx'
import { copy } from '../copy.ts'
import { useCreateEntry, useCreateEntryRange, useDeleteEntry, useDeleteEntryRange, useRangeMemberCount, useUpdateEntry } from '../entries/hooks.ts'
import { pulse } from '../haptic.ts'
import { logTypeSwatch } from '../tracks/palette.ts'

const noteMax = 280

type TrackHeading = {
  id: string
  name: string
  position: number
}

type DaySheetProps = {
  date: string
  entries: Entry[]
  logTypes: LogType[]
  tracks: readonly TrackHeading[]
  grouped: boolean
  onClose: () => void
}

type EntryDraft = {
  logTypeId: string
  date: string
  note: string
  endDate: string | null
}

function typeName(logTypes: readonly LogType[], id: string) {
  return logTypes.find((logType) => logType.id === id)?.name ?? copy.sheet.unknownType
}

function actionName(verb: string, name: string, note: string | null, index: number, duplicates: number) {
  if (note) {
    return `${verb} ${name}, ${note}`
  }
  if (duplicates > 1) {
    return `${verb} ${name}, ${index}`
  }
  return `${verb} ${name}`
}

function trackOf(logTypes: readonly LogType[], logTypeId: string) {
  return logTypes.find((logType) => logType.id === logTypeId)?.trackId ?? ''
}

function byPosition(tracks: readonly TrackHeading[]) {
  return tracks.slice().sort((left, right) => left.position - right.position)
}

const groupHeadingClass = 'min-w-0 break-words text-body font-medium text-ink'

function entryGroups(entries: readonly Entry[], tracks: readonly TrackHeading[], grouped: boolean) {
  if (!grouped) {
    return entries.length > 0 ? [{ id: 'entries', name: '', entries: [...entries] }] : []
  }
  const ordered = byPosition(tracks)
  const groups = ordered
    .map((track) => ({
      id: track.id,
      name: track.name,
      entries: entries.filter((entry) => entry.trackId === track.id),
    }))
    .filter((group) => group.entries.length > 0)
  const known = new Set(ordered.map((track) => track.id))
  const rest = entries.filter((entry) => !known.has(entry.trackId))
  if (rest.length > 0) {
    groups.push({ id: 'rest', name: '', entries: rest })
  }
  return groups
}

export function DaySheet({ date, entries, logTypes, tracks, grouped, onClose }: DaySheetProps) {
  const create = useCreateEntry()
  const createRange = useCreateEntryRange()
  const update = useUpdateEntry()
  const remove = useDeleteEntry()
  const removeRange = useDeleteEntryRange()
  const [editing, setEditing] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [draftKey, setDraftKey] = useState(0)
  const [rangeNotice, setRangeNotice] = useState<string | null>(null)
  const editingTypes = editing ? logTypes.filter((logType) => logType.trackId === editing.trackId) : logTypes
  const groups = entryGroups(entries, tracks, grouped)
  const saving = create.isPending || createRange.isPending
  const saveError = createRange.error ?? create.error

  return (
    <>
      <SheetDialog open title={formatDayLabel(date)} closeLabel={copy.sheet.close} onClose={onClose} closeSize="comfort">
        {editing ? (
          <EntryForm
            key={editing.id}
            logTypes={editingTypes}
            tracks={null}
            fixedDate={editing.date}
            initialLogTypeId={editing.logTypeId}
            initialNote={editing.note ?? ''}
            showDate
            showUntil={false}
            pending={update.isPending}
            error={update.error ? authErrorMessage(update.error) : null}
            onCancel={() => {
              update.reset()
              setEditing(null)
            }}
            onSubmit={(draft) => {
              update.mutate(
                {
                  id: editing.id,
                  trackId: editing.trackId,
                  logTypeId: draft.logTypeId,
                  date: draft.date,
                  note: draft.note,
                  previousLogTypeId: editing.logTypeId,
                  previousDate: editing.date,
                  previousNote: editing.note,
                },
                {
                  onSuccess: () => {
                    update.reset()
                    setEditing(null)
                  },
                },
              )
            }}
          />
        ) : (
          <>
            {entries.length === 0 ? <p className="text-body text-muted">{copy.sheet.emptyDay}</p> : null}
            {groups.map((group) => (
              <section key={group.id} className="flex flex-col gap-3">
                {grouped && group.name ? <h3 className={groupHeadingClass}>{group.name}</h3> : null}
                <EntryList
                  entries={group.entries}
                  logTypes={logTypes}
                  onEdit={(entry) => {
                    create.reset()
                    setEditing(entry)
                  }}
                  onDelete={setDeleting}
                />
              </section>
            ))}
            {rangeNotice ? <Alert tone="info">{rangeNotice}</Alert> : null}
            <EntryForm
              key={`${date}-${draftKey}`}
              logTypes={logTypes}
              tracks={grouped ? tracks : null}
              fixedDate={date}
              initialLogTypeId=""
              initialNote=""
              showDate={false}
              showUntil
              pending={saving}
              error={saveError ? authErrorMessage(saveError) : null}
              onSubmit={(draft) => {
                const trackId = trackOf(logTypes, draft.logTypeId)
                if (draft.endDate) {
                  create.reset()
                  setRangeNotice(null)
                  createRange.mutate(
                    {
                      trackId,
                      logTypeId: draft.logTypeId,
                      date: draft.date,
                      endDate: draft.endDate,
                      note: draft.note,
                    },
                    {
                      onSuccess: (result) => {
                        setRangeNotice(
                          result.skippedCount > 0 ? copy.sheet.rangeSaved(result.createdCount, result.skippedCount) : null,
                        )
                        createRange.reset()
                        setDraftKey((value) => value + 1)
                      },
                    },
                  )
                  return
                }
                createRange.reset()
                setRangeNotice(null)
                create.mutate(
                  { trackId, logTypeId: draft.logTypeId, date: draft.date, note: draft.note },
                  {
                    onSuccess: () => {
                      create.reset()
                      setDraftKey((value) => value + 1)
                    },
                  },
                )
              }}
            />
          </>
        )}
      </SheetDialog>
      {deleting ? (
        <DeleteEntryDialog
          entry={deleting}
          logTypes={logTypes}
          pending={remove.isPending || removeRange.isPending}
          error={
            remove.error
              ? authErrorMessage(remove.error)
              : removeRange.error
                ? authErrorMessage(removeRange.error)
                : null
          }
          onClose={() => {
            remove.reset()
            removeRange.reset()
            setDeleting(null)
          }}
          onDeleteDay={() => {
            remove.mutate(
              { id: deleting.id, trackId: deleting.trackId, logTypeId: deleting.logTypeId },
              { onSuccess: () => setDeleting(null) },
            )
          }}
          onDeleteRange={(count) => {
            if (!deleting.rangeId) {
              return
            }
            removeRange.mutate(
              {
                id: deleting.id,
                trackId: deleting.trackId,
                logTypeId: deleting.logTypeId,
                rangeId: deleting.rangeId,
                count,
              },
              { onSuccess: () => setDeleting(null) },
            )
          }}
        />
      ) : null}
    </>
  )
}

function EntryList({
  entries,
  logTypes,
  onEdit,
  onDelete,
}: {
  entries: readonly Entry[]
  logTypes: readonly LogType[]
  onEdit: (entry: Entry) => void
  onDelete: (entry: Entry) => void
}) {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    const name = typeName(logTypes, entry.logTypeId)
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const seen = new Map<string, number>()
  return (
    <ul className="flex flex-col gap-3">
      {entries.map((entry) => {
        const logType = logTypes.find((item) => item.id === entry.logTypeId)
        const name = logType?.name ?? copy.sheet.unknownType
        const index = (seen.get(name) ?? 0) + 1
        seen.set(name, index)
        const duplicates = counts.get(name) ?? 1
        const icon = logType && logType.iconKind !== 'none' ? logType.iconValue : null
        const provisional = entry.id.startsWith('optimistic-')
        return (
          <li key={entry.id} className="flex flex-col gap-3 rounded-lg border border-line bg-canvas p-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="size-chip shrink-0 rounded-full"
                style={logTypeSwatch(logType?.color ?? '')}
              />
              {icon ? <span aria-hidden="true" className="text-body text-ink">{icon}</span> : null}
              <p className="min-w-0 break-words text-body text-ink">{name}</p>
            </div>
            {entry.note ? <p className="break-words text-body text-ink">{entry.note}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="quiet"
                size="comfort"
                aria-label={actionName(copy.sheet.edit, name, entry.note, index, duplicates)}
                disabled={provisional}
                onClick={() => onEdit(entry)}
              >
                {copy.sheet.edit}
              </Button>
              <Button
                variant="quiet"
                size="comfort"
                aria-label={actionName(copy.sheet.delete, name, entry.note, index, duplicates)}
                disabled={provisional}
                onClick={() => onDelete(entry)}
              >
                {copy.sheet.delete}
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

type EntryFormProps = {
  logTypes: readonly LogType[]
  tracks: readonly TrackHeading[] | null
  fixedDate: string
  initialLogTypeId: string
  initialNote: string
  showDate: boolean
  showUntil: boolean
  pending: boolean
  error: string | null
  onCancel?: () => void
  onSubmit: (draft: EntryDraft) => void
}

function typeGroups(logTypes: readonly LogType[], tracks: readonly TrackHeading[] | null) {
  if (!tracks) {
    return [{ id: 'types', name: '', logTypes: [...logTypes] }]
  }
  return byPosition(tracks)
    .map((track) => ({
      id: track.id,
      name: track.name,
      logTypes: logTypes.filter((logType) => logType.trackId === track.id),
    }))
    .filter((group) => group.logTypes.length > 0)
}

function EntryForm({
  logTypes,
  tracks,
  fixedDate,
  initialLogTypeId,
  initialNote,
  showDate,
  showUntil,
  pending,
  error,
  onCancel,
  onSubmit,
}: EntryFormProps) {
  const noteId = useId()
  const countId = `${noteId}-count`
  const hintId = `${noteId}-hint`
  const [logTypeId, setLogTypeId] = useState(initialLogTypeId)
  const [date, setDate] = useState(fixedDate)
  const [until, setUntil] = useState('')
  const [note, setNote] = useState(initialNote)
  const [typeError, setTypeError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [untilError, setUntilError] = useState<string | null>(null)
  const startDate = showDate ? date : fixedDate
  const untilDays = showUntil && until ? inclusiveDayCount(startDate, until) : null
  const shownDays = untilDays != null && untilDays >= 1 ? untilDays : null
  const untilMax = addDays(startDate, maxInclusiveDays - 1) ?? undefined

  function chooseType(id: string) {
    pulse()
    setLogTypeId(id)
    setTypeError(null)
  }

  function onSubmitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextTypeError = logTypeId ? null : copy.sheet.typeRequired
    const nextDateError = !showDate || parseIsoDate(date) ? null : copy.sheet.dateRequired
    let nextUntilError: string | null = null
    let endDate: string | null = null
    if (showUntil && until.trim().length > 0) {
      if (!parseIsoDate(until) || untilDays == null) {
        nextUntilError = copy.sheet.dateRequired
      } else if (untilDays < 1) {
        nextUntilError = copy.sheet.untilBeforeStart
      } else if (untilDays > maxInclusiveDays) {
        nextUntilError = copy.sheet.untilTooLong
      } else {
        endDate = until
      }
    }
    setTypeError(nextTypeError)
    setDateError(nextDateError)
    setUntilError(nextUntilError)
    if (nextTypeError || nextDateError || nextUntilError) {
      return
    }
    onSubmit({ logTypeId, date: startDate, note, endDate })
  }

  const groups = typeGroups(logTypes, tracks)

  function typeButton(logType: LogType) {
    const icon = logType.iconKind === 'none' ? null : logType.iconValue
    const selected = logTypeId === logType.id
    return (
      <button
        key={logType.id}
        type="button"
        aria-pressed={selected}
        onClick={() => chooseType(logType.id)}
        className={`flex min-h-14 w-full items-center gap-3 rounded-md border px-3 text-left text-body text-ink transition-colors duration-fast ease-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          selected ? 'border-accent bg-surface-2' : 'border-line bg-surface-1'
        }`}
      >
        <span aria-hidden="true" className="size-chip shrink-0 rounded-full" style={logTypeSwatch(logType.color)} />
        {icon ? <span aria-hidden="true">{icon}</span> : null}
        <span className="min-w-0 break-words">{logType.name}</span>
      </button>
    )
  }

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={onSubmitForm}>
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="text-body text-ink">{copy.sheet.logType}</legend>
        {groups.map((group) =>
          tracks ? (
            <div key={group.id} role="group" aria-label={group.name} className="flex flex-col gap-2">
              <h3 className={groupHeadingClass}>{group.name}</h3>
              {group.logTypes.map(typeButton)}
            </div>
          ) : (
            <div key={group.id} className="flex flex-col gap-2">
              {group.logTypes.map(typeButton)}
            </div>
          ),
        )}
        {typeError ? <p className="text-body text-danger">{typeError}</p> : null}
      </fieldset>
      {showDate ? (
        <TextField
          label={copy.sheet.date}
          type="date"
          value={date}
          error={dateError}
          onChange={(event) => {
            setDate(event.target.value)
            setDateError(null)
          }}
        />
      ) : null}
      {showUntil ? (
        <div className="flex min-w-0 flex-col gap-2">
          <TextField
            label={copy.sheet.until}
            type="date"
            value={until}
            min={startDate}
            max={untilMax}
            hint={copy.sheet.untilHint}
            error={untilError}
            onChange={(event) => {
              setUntil(event.target.value)
              setUntilError(null)
            }}
          />
          {shownDays != null ? (
            <p className="text-body text-ink" aria-live="polite">
              {copy.sheet.dayCount(shownDays)}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="flex min-w-0 flex-col gap-2">
        <label htmlFor={noteId} className="text-body text-ink">
          {copy.sheet.note}
        </label>
        <textarea
          id={noteId}
          value={note}
          maxLength={noteMax}
          rows={3}
          aria-describedby={`${hintId} ${countId}`}
          onChange={(event) => setNote(event.target.value)}
          className="min-h-14 w-full resize-y rounded-md border border-line bg-surface-1 px-4 py-3 text-body text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
        <p id={hintId} className="text-small text-muted">
          {copy.sheet.noteHint}
        </p>
        <p id={countId} className="text-small text-muted" aria-live="polite">
          {copy.sheet.noteCount(note.length)}
        </p>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="comfort" type="submit" disabled={pending}>
          {copy.sheet.save}
        </Button>
        {onCancel ? (
          <Button variant="quiet" size="comfort" onClick={onCancel} disabled={pending}>
            {copy.sheet.cancel}
          </Button>
        ) : null}
      </div>
    </form>
  )
}

function DeleteEntryDialog({
  entry,
  logTypes,
  pending,
  error,
  onClose,
  onDeleteDay,
  onDeleteRange,
}: {
  entry: Entry
  logTypes: readonly LogType[]
  pending: boolean
  error: string | null
  onClose: () => void
  onDeleteDay: () => void
  onDeleteRange: (count: number) => void
}) {
  const count = useRangeMemberCount(entry.trackId, entry.date, entry.rangeId)
  const name = typeName(logTypes, entry.logTypeId)
  const day = formatDayLabel(entry.date)
  const members = count.data
  const shared = {
    title: copy.sheet.deleteTitle,
    cancelLabel: copy.sheet.cancel,
    pending,
    size: 'comfort' as const,
    onClose,
    onConfirm: onDeleteDay,
  }
  if (entry.rangeId && members !== undefined && members >= 2) {
    return (
      <ConfirmDialog
        {...shared}
        body={copy.sheet.deleteRangeBody(name, day, members)}
        confirmLabel={copy.sheet.deleteThisDay}
        error={error}
        alternate={{ label: copy.sheet.deleteRangeDays(members), onClick: () => onDeleteRange(members) }}
      />
    )
  }
  const waiting = entry.rangeId !== null && (count.isPending || count.isError)
  return (
    <ConfirmDialog
      {...shared}
      body={
        entry.rangeId && count.isPending
          ? copy.sheet.countingRange
          : entry.rangeId && count.isError
            ? copy.sheet.deleteRangeFailed
            : copy.sheet.deleteBody(name, day)
      }
      confirmLabel={waiting ? copy.sheet.deleteThisDay : copy.sheet.delete}
      error={error ?? (count.isError ? authErrorMessage(count.error) : null)}
    />
  )
}
