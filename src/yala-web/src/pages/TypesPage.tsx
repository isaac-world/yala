import { useState } from 'react'

import type { Track } from '../api/tracksApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { useCreateTrack, useDeleteTrack, useReorderTracks, useTracks, useUpdateTrack } from '../tracks/hooks.ts'
import { movedIds } from '../tracks/order.ts'
import { TrackNameForm } from './TrackNameForm.tsx'

const sectionClass = 'mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-6'

type TrackDialog = { kind: 'create' } | { kind: 'rename'; track: Track } | { kind: 'delete'; track: Track }

export function TypesPage() {
  const tracks = useTracks()
  const create = useCreateTrack()
  const update = useUpdateTrack()
  const remove = useDeleteTrack()
  const reorder = useReorderTracks()
  const [dialog, setDialog] = useState<TrackDialog | null>(null)
  const busy = reorder.isPending || update.isPending || remove.isPending || create.isPending
  const list = tracks.data ?? []
  const canReorder = list.length > 1
  const canDelete = list.length > 1

  function closeDialog() {
    setDialog(null)
    create.reset()
    update.reset()
    remove.reset()
  }

  function move(index: number, direction: -1 | 1) {
    const ids = movedIds(
      list.map((track) => track.id),
      index,
      direction,
    )
    if (!ids) {
      return
    }
    reorder.mutate(ids)
  }

  const listError = !dialog && (reorder.error || update.error) ? authErrorMessage(reorder.error ?? update.error) : null

  return (
    <section className={sectionClass} aria-busy={tracks.isPending || busy}>
      <div className="flex flex-col items-start gap-4">
        <h1 className="text-h2 text-h-2">{copy.types.title}</h1>
        <Button variant="primary" onClick={() => setDialog({ kind: 'create' })}>
          {copy.types.newTrack}
        </Button>
      </div>
      {tracks.isPending ? <LoadingRows /> : null}
      {tracks.isError ? (
        <>
          <Alert tone="danger">{authErrorMessage(tracks.error)}</Alert>
          <Button variant="quiet" onClick={() => void tracks.refetch()}>
            {copy.types.tryAgain}
          </Button>
        </>
      ) : null}
      {listError ? <Alert tone="danger">{listError}</Alert> : null}
      {tracks.isSuccess && list.length === 0 ? (
        <EmptyState title={copy.types.emptyTracksTitle} body={copy.types.emptyTracksBody} />
      ) : null}
      {tracks.isSuccess && list.length > 0 ? (
        <ul aria-label={copy.types.title} className="flex flex-col gap-3">
          {list.map((track, index) => (
            <li
              key={track.id}
              aria-labelledby={`track-${track.id}`}
              className="flex flex-col gap-3 rounded-lg border border-line bg-surface-1 p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`track-${track.id}`} className="min-w-0 break-words text-h3 text-h-3">
                  {track.name}
                </h2>
                {track.isDefault ? <p className="text-body text-ink">{copy.types.defaultTrack}</p> : null}
              </div>
              <p className="text-small text-muted">{copy.types.trackSummary(track.logTypeCount, track.entryCount)}</p>
              <div className="flex flex-wrap gap-2">
                <ButtonLink to={`/types/${track.id}`} variant="quiet" size="touch" aria-label={copy.types.openTypesName(track.name)}>
                  {copy.types.openTypes}
                </ButtonLink>
                <Button variant="quiet" aria-label={copy.types.renameName(track.name)} onClick={() => setDialog({ kind: 'rename', track })}>
                  {copy.types.rename}
                </Button>
                {track.isDefault ? null : (
                  <Button
                    variant="quiet"
                    aria-label={copy.types.makeDefaultName(track.name)}
                    disabled={busy}
                    onClick={() => update.mutate({ id: track.id, patch: { isDefault: true } })}
                  >
                    {copy.types.makeDefault}
                  </Button>
                )}
                {canReorder ? (
                  <>
                    <Button
                      variant="quiet"
                      aria-label={copy.types.moveUpName(track.name)}
                      disabled={busy || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      {copy.types.moveUp}
                    </Button>
                    <Button
                      variant="quiet"
                      aria-label={copy.types.moveDownName(track.name)}
                      disabled={busy || index === list.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      {copy.types.moveDown}
                    </Button>
                  </>
                ) : null}
                {canDelete ? (
                  <Button variant="quiet" aria-label={copy.types.deleteName(track.name)} onClick={() => setDialog({ kind: 'delete', track })}>
                    {copy.types.delete}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {dialog?.kind === 'create' ? (
        <TrackNameForm
          title={copy.types.newTrack}
          initialName=""
          pending={create.isPending}
          error={create.error ? authErrorMessage(create.error) : null}
          onClose={closeDialog}
          onSubmit={(name) => create.mutate(name, { onSuccess: closeDialog })}
        />
      ) : null}
      {dialog?.kind === 'rename' ? (
        <TrackNameForm
          key={dialog.track.id}
          title={copy.types.renameTrack}
          initialName={dialog.track.name}
          pending={update.isPending}
          error={update.error ? authErrorMessage(update.error) : null}
          onClose={closeDialog}
          onSubmit={(name) => update.mutate({ id: dialog.track.id, patch: { name } }, { onSuccess: closeDialog })}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <ConfirmDialog
          title={copy.types.deleteTrackTitle(dialog.track.name)}
          body={copy.types.deleteTrackBody(dialog.track.logTypeCount, dialog.track.entryCount)}
          confirmLabel={copy.types.delete}
          cancelLabel={copy.types.cancel}
          pending={remove.isPending}
          error={remove.error ? authErrorMessage(remove.error) : null}
          onClose={closeDialog}
          onConfirm={() => remove.mutate(dialog.track.id, { onSuccess: closeDialog })}
        />
      ) : null}
    </section>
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
