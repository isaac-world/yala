import { useId, useState, type FormEvent } from 'react'

import type { Entry } from '../api/entriesApi.ts'
import type { LogType } from '../api/tracksApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { formatDayLabel, parseIsoDate } from '../calendar/dates.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { SheetDialog } from '../components/SheetDialog.tsx'
import { TextField } from '../components/TextField.tsx'
import { copy } from '../copy.ts'
import { useCreateEntry, useDeleteEntry, useUpdateEntry } from '../entries/hooks.ts'
import { pulse } from '../haptic.ts'
import { logTypeSwatch } from '../tracks/palette.ts'

const noteMax = 280

type DaySheetProps = {
  date: string
  trackId: string
  entries: Entry[]
  logTypes: LogType[]
  onClose: () => void
}

type EntryDraft = {
  logTypeId: string
  date: string
  note: string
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

export function DaySheet({ date, trackId, entries, logTypes, onClose }: DaySheetProps) {
  const create = useCreateEntry()
  const update = useUpdateEntry()
  const remove = useDeleteEntry()
  const [editing, setEditing] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [draftKey, setDraftKey] = useState(0)
  const counts = new Map<string, number>()
  for (const entry of entries) {
    const name = typeName(logTypes, entry.logTypeId)
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const seen = new Map<string, number>()

  return (
    <>
      <SheetDialog open title={formatDayLabel(date)} closeLabel={copy.sheet.close} onClose={onClose} closeSize="comfort">
        {editing ? (
          <EntryForm
            key={editing.id}
            logTypes={logTypes}
            fixedDate={editing.date}
            initialLogTypeId={editing.logTypeId}
            initialNote={editing.note ?? ''}
            showDate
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
                  trackId,
                  logTypeId: draft.logTypeId,
                  date: draft.date,
                  note: draft.note,
                  previousLogTypeId: editing.logTypeId,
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
            {entries.length > 0 ? (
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
                          onClick={() => {
                            create.reset()
                            setEditing(entry)
                          }}
                        >
                          {copy.sheet.edit}
                        </Button>
                        <Button
                          variant="quiet"
                          size="comfort"
                          aria-label={actionName(copy.sheet.delete, name, entry.note, index, duplicates)}
                          disabled={provisional}
                          onClick={() => setDeleting(entry)}
                        >
                          {copy.sheet.delete}
                        </Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : null}
            <EntryForm
              key={`${date}-${draftKey}`}
              logTypes={logTypes}
              fixedDate={date}
              initialLogTypeId=""
              initialNote=""
              showDate={false}
              pending={create.isPending}
              error={create.error ? authErrorMessage(create.error) : null}
              onSubmit={(draft) => {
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
        <ConfirmDialog
          title={copy.sheet.deleteTitle}
          body={copy.sheet.deleteBody(typeName(logTypes, deleting.logTypeId), formatDayLabel(deleting.date))}
          confirmLabel={copy.sheet.delete}
          cancelLabel={copy.sheet.cancel}
          pending={remove.isPending}
          error={remove.error ? authErrorMessage(remove.error) : null}
          size="comfort"
          onClose={() => {
            remove.reset()
            setDeleting(null)
          }}
          onConfirm={() => {
            remove.mutate(
              { id: deleting.id, trackId, logTypeId: deleting.logTypeId },
              { onSuccess: () => setDeleting(null) },
            )
          }}
        />
      ) : null}
    </>
  )
}

type EntryFormProps = {
  logTypes: readonly LogType[]
  fixedDate: string
  initialLogTypeId: string
  initialNote: string
  showDate: boolean
  pending: boolean
  error: string | null
  onCancel?: () => void
  onSubmit: (draft: EntryDraft) => void
}

function EntryForm({
  logTypes,
  fixedDate,
  initialLogTypeId,
  initialNote,
  showDate,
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
  const [note, setNote] = useState(initialNote)
  const [typeError, setTypeError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)

  function chooseType(id: string) {
    pulse()
    setLogTypeId(id)
    setTypeError(null)
  }

  function onSubmitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextTypeError = logTypeId ? null : copy.sheet.typeRequired
    const nextDateError = !showDate || parseIsoDate(date) ? null : copy.sheet.dateRequired
    setTypeError(nextTypeError)
    setDateError(nextDateError)
    if (nextTypeError || nextDateError) {
      return
    }
    onSubmit({ logTypeId, date: showDate ? date : fixedDate, note })
  }

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={onSubmitForm}>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="text-body text-ink">{copy.sheet.logType}</legend>
        {logTypes.map((logType) => {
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
        })}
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
