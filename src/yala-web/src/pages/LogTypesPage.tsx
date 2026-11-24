import { useState } from 'react'
import { useParams } from 'react-router'

import type { LogType, LogTypeWrite } from '../api/tracksApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { TextLink } from '../components/TextLink.tsx'
import { copy } from '../copy.ts'
import {
  useCreateLogType,
  useDeleteLogType,
  useLogTypes,
  useReorderLogTypes,
  useTracks,
  useUpdateLogType,
} from '../tracks/hooks.ts'
import { movedIds } from '../tracks/order.ts'
import { logTypeSwatch, nextPaletteKey, paletteKey, paletteName } from '../tracks/palette.ts'
import { LogTypeForm } from './LogTypeForm.tsx'

const sectionClass = 'mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-6'

type TypeDialog = { kind: 'create' } | { kind: 'edit'; logType: LogType } | { kind: 'delete'; logType: LogType }

export function LogTypesPage() {
  const { trackId = '' } = useParams()
  const tracks = useTracks()
  const logTypes = useLogTypes(trackId)
  const create = useCreateLogType()
  const update = useUpdateLogType()
  const remove = useDeleteLogType()
  const reorder = useReorderLogTypes()
  const [dialog, setDialog] = useState<TypeDialog | null>(null)
  const track = tracks.data?.find((item) => item.id === trackId)
  const list = logTypes.data ?? []
  const busy = reorder.isPending || update.isPending || remove.isPending || create.isPending
  const missing = tracks.isSuccess && !track

  function closeDialog() {
    setDialog(null)
    create.reset()
    update.reset()
    remove.reset()
  }

  function move(index: number, direction: -1 | 1) {
    const ids = movedIds(
      list.map((logType) => logType.id),
      index,
      direction,
    )
    if (!ids) {
      return
    }
    reorder.mutate({ trackId, logTypeIds: ids })
  }

  const listError =
    !dialog && (reorder.error || update.error) ? authErrorMessage(reorder.error ?? update.error) : null

  return (
    <section className={sectionClass} aria-busy={tracks.isPending || logTypes.isPending || busy}>
      <TextLink to="/types">{copy.types.back}</TextLink>
      {missing ? (
        <EmptyState title={copy.types.notFoundTitle} body={copy.types.notFoundBody} />
      ) : (
        <>
          <div className="flex flex-col items-start gap-4">
            {track ? <h1 className="min-w-0 break-words text-h2 text-h-2">{track.name}</h1> : null}
            {tracks.isPending ? <Skeleton className="h-8 w-40" /> : null}
            {track?.isDefault ? <p className="text-body text-ink">{copy.types.defaultTrack}</p> : null}
            {track ? (
              <Button variant="primary" onClick={() => setDialog({ kind: 'create' })}>
                {copy.types.newType}
              </Button>
            ) : null}
          </div>
          {tracks.isPending || logTypes.isPending ? <LoadingRows /> : null}
          {tracks.isError ? (
            <>
              <Alert tone="danger">{authErrorMessage(tracks.error)}</Alert>
              <Button variant="quiet" onClick={() => void tracks.refetch()}>
                {copy.types.tryAgain}
              </Button>
            </>
          ) : null}
          {logTypes.isError && track ? (
            <>
              <Alert tone="danger">{authErrorMessage(logTypes.error)}</Alert>
              <Button variant="quiet" onClick={() => void logTypes.refetch()}>
                {copy.types.tryAgain}
              </Button>
            </>
          ) : null}
          {listError ? <Alert tone="danger">{listError}</Alert> : null}
          {logTypes.isSuccess && list.length === 0 ? (
            <EmptyState title={copy.types.emptyTypesTitle} body={copy.types.emptyTypesBody} />
          ) : null}
          {logTypes.isSuccess && list.length > 0 ? (
            <ul aria-label={copy.types.openTypes} className="flex flex-col gap-3">
              {list.map((logType, index) => {
                const icon = logType.iconKind === 'none' ? null : logType.iconValue
                return (
                  <li
                    key={logType.id}
                    aria-labelledby={`log-type-${logType.id}`}
                    className="flex flex-col gap-3 rounded-lg border border-line bg-surface-1 p-4"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        data-color={paletteKey(logType.color) ?? logType.color}
                        className="size-chip shrink-0 rounded-full"
                        style={logTypeSwatch(logType.color)}
                      />
                      <div className="min-w-0">
                        <h2 id={`log-type-${logType.id}`} className="flex min-w-0 flex-wrap items-center gap-2 text-h3 text-h-3">
                          {icon ? <span aria-hidden="true">{icon}</span> : null}
                          <span className="break-words">{logType.name}</span>
                        </h2>
                        <p className="text-body text-ink">{paletteName(logType.color)}</p>
                        <p className="text-small text-muted">{copy.types.entrySummary(logType.entryCount)}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="quiet"
                        aria-label={copy.types.editName(logType.name)}
                        onClick={() => setDialog({ kind: 'edit', logType })}
                      >
                        {copy.types.edit}
                      </Button>
                      {list.length > 1 ? (
                        <>
                          <Button
                            variant="quiet"
                            aria-label={copy.types.moveUpName(logType.name)}
                            disabled={busy || index === 0}
                            onClick={() => move(index, -1)}
                          >
                            {copy.types.moveUp}
                          </Button>
                          <Button
                            variant="quiet"
                            aria-label={copy.types.moveDownName(logType.name)}
                            disabled={busy || index === list.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            {copy.types.moveDown}
                          </Button>
                        </>
                      ) : null}
                      <Button
                        variant="quiet"
                        aria-label={copy.types.deleteName(logType.name)}
                        onClick={() => setDialog({ kind: 'delete', logType })}
                      >
                        {copy.types.delete}
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </>
      )}
      {dialog?.kind === 'create' ? (
        <LogTypeForm
          title={copy.types.newType}
          initialName=""
          initialColor={nextPaletteKey(list.map((logType) => logType.color))}
          initialIconKind="none"
          initialIconValue=""
          initialTrackStreaks
          pending={create.isPending}
          error={create.error ? authErrorMessage(create.error) : null}
          onClose={closeDialog}
          onSubmit={(value) => create.mutate({ trackId, ...value }, { onSuccess: closeDialog })}
        />
      ) : null}
      {dialog?.kind === 'edit' ? (
        <EditLogTypeForm
          logType={dialog.logType}
          pending={update.isPending}
          error={update.error ? authErrorMessage(update.error) : null}
          onClose={closeDialog}
          onSubmit={(value) => update.mutate({ id: dialog.logType.id, ...value }, { onSuccess: closeDialog })}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <ConfirmDialog
          title={copy.types.deleteTypeTitle(dialog.logType.name)}
          body={copy.types.deleteTypeBody(dialog.logType.entryCount)}
          confirmLabel={copy.types.delete}
          cancelLabel={copy.types.cancel}
          pending={remove.isPending}
          error={remove.error ? authErrorMessage(remove.error) : null}
          onClose={closeDialog}
          onConfirm={() => remove.mutate(dialog.logType.id, { onSuccess: closeDialog })}
        />
      ) : null}
    </section>
  )
}

function EditLogTypeForm({
  logType,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  logType: LogType
  pending: boolean
  error: string | null
  onClose: () => void
  onSubmit: (value: LogTypeWrite) => void
}) {
  return (
    <LogTypeForm
      key={logType.id}
      title={copy.types.editType}
      initialName={logType.name}
      initialColor={paletteKey(logType.color) ?? nextPaletteKey([])}
      initialIconKind={logType.iconKind}
      initialIconValue={logType.iconValue ?? ''}
      initialTrackStreaks={logType.trackStreaks}
      pending={pending}
      error={error}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  )
}

function LoadingRows() {
  return (
    <>
      <p className="sr-only" role="status">
        {copy.types.loading}
      </p>
      <div className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </>
  )
}
