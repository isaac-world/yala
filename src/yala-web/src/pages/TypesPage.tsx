import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import type { LogType, LogTypeWrite, Track } from '../api/tracksApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { LogTypeSwatch } from '../components/LogTypeSwatch.tsx'
import { MenuItem } from '../components/Menu.tsx'
import { menuDividerClass } from '../components/menuStyles.ts'
import { Skeleton } from '../components/Skeleton.tsx'
import { TextLink } from '../components/TextLink.tsx'
import { copy } from '../copy.ts'
import { useDelayedLoading } from '../hooks/useDelayedLoading.ts'
import { useDesktopLayout } from '../layout/desktop.ts'
import {
  useCreateLogType,
  useCreateTrack,
  useDeleteLogType,
  useDeleteTrack,
  useLogTypes,
  useReorderLogTypes,
  useReorderTracks,
  useTracks,
  useUpdateLogType,
  useUpdateTrack,
} from '../tracks/hooks.ts'
import { movedIds } from '../tracks/order.ts'
import { logTypeColor, nextPaletteKey, paletteKey } from '../tracks/palette.ts'
import { InlineName } from './InlineName.tsx'
import { LogTypeForm } from './LogTypeForm.tsx'
import { RowMenu } from './RowMenu.tsx'
import { TrackNameForm } from './TrackNameForm.tsx'

type TrackDialog = { kind: 'create' } | { kind: 'delete'; track: Track }
type TypeDialog = { kind: 'create' } | { kind: 'edit'; logType: LogType } | { kind: 'delete'; logType: LogType }
type RenameTarget = { kind: 'track'; id: string } | { kind: 'type'; id: string }
type OpenMenu = { kind: 'track'; id: string } | { kind: 'type'; id: string }

const rowClass =
  'flex min-h-touch min-w-0 items-center gap-2 rounded-md border border-line bg-surface-1 px-2 py-1 transition-colors duration-fast ease-emphasis hover:bg-surface-2'
const selectedRowClass = 'border-accent bg-surface-3'
const paneClass = 'flex min-w-0 w-full flex-col gap-4'
const tracksPaneClass = `${paneClass} lg:w-auto lg:flex-[1_1_18rem]`
const typesPaneClass = `${paneClass} lg:flex-[2_1_22rem]`
const linkClass =
  'flex min-h-touch min-w-0 flex-1 flex-col justify-center gap-1 rounded-md px-2 py-1 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function TypesPage() {
  const desktop = useDesktopLayout()
  const navigate = useNavigate()
  const { trackId: routeTrackId = '' } = useParams()
  const tracks = useTracks()
  const createTrack = useCreateTrack()
  const updateTrack = useUpdateTrack()
  const removeTrack = useDeleteTrack()
  const reorderTracks = useReorderTracks()
  const createType = useCreateLogType()
  const updateType = useUpdateLogType()
  const removeType = useDeleteLogType()
  const reorderTypes = useReorderLogTypes()
  const [trackDialog, setTrackDialog] = useState<TrackDialog | null>(null)
  const [typeDialog, setTypeDialog] = useState<TypeDialog | null>(null)
  const [rename, setRename] = useState<RenameTarget | null>(null)
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  const pendingFocus = useRef<string | null>(null)

  const list = tracks.data ?? []
  const selectedId = routeTrackId || (desktop ? (list[0]?.id ?? '') : '')
  const selected = list.find((track) => track.id === selectedId)
  const logTypes = useLogTypes(selectedId)
  const typeList = logTypes.data ?? []
  const missing = tracks.isSuccess && routeTrackId.length > 0 && !selected
  const showTracks = desktop || routeTrackId.length === 0
  const showTypes = desktop ? list.length > 0 || routeTrackId.length > 0 || tracks.isPending : routeTrackId.length > 0
  const trackBusy =
    reorderTracks.isPending || updateTrack.isPending || removeTrack.isPending || createTrack.isPending
  const typeBusy = reorderTypes.isPending || updateType.isPending || removeType.isPending || createType.isPending
  const showTracksSkeleton = useDelayedLoading(tracks.isPending)
  const showTypesSkeleton = useDelayedLoading(tracks.isPending || logTypes.isPending)
  const canReorderTracks = list.length > 1
  const canDeleteTrack = list.length > 1

  useEffect(() => {
    if (rename || trackDialog || typeDialog) {
      return
    }
    const id = pendingFocus.current
    if (!id) {
      return
    }
    pendingFocus.current = null
    document.getElementById(id)?.focus()
  }, [rename, trackDialog, typeDialog])

  function closeTrackDialog() {
    setTrackDialog(null)
    createTrack.reset()
    removeTrack.reset()
  }

  function closeTypeDialog() {
    setTypeDialog(null)
    createType.reset()
    updateType.reset()
    removeType.reset()
  }

  function closeRename() {
    setRename(null)
    updateTrack.reset()
    updateType.reset()
  }

  function moveTrack(index: number, direction: -1 | 1) {
    const ids = movedIds(
      list.map((track) => track.id),
      index,
      direction,
    )
    if (!ids) {
      return
    }
    reorderTracks.mutate(ids)
  }

  function moveType(index: number, direction: -1 | 1) {
    const ids = movedIds(
      typeList.map((logType) => logType.id),
      index,
      direction,
    )
    if (!ids || !selectedId) {
      return
    }
    reorderTypes.mutate({ trackId: selectedId, logTypeIds: ids })
  }

  const trackListError =
    !trackDialog && !rename && (reorderTracks.error || updateTrack.error)
      ? authErrorMessage(reorderTracks.error ?? updateTrack.error)
      : null
  const typeListError =
    !typeDialog && !rename && (reorderTypes.error || updateType.error)
      ? authErrorMessage(reorderTypes.error ?? updateType.error)
      : null

  return (
    <section
      className="flex w-full flex-col gap-6 lg:flex-row lg:flex-wrap lg:items-start lg:gap-8"
      aria-busy={tracks.isPending || (showTypes && logTypes.isPending) || trackBusy || typeBusy}
    >
      {showTracks ? (
        <div className={tracksPaneClass}>
          <div className="flex flex-col items-start gap-4">
            <h1 className="text-h2 text-h-2">{copy.types.title}</h1>
            <Button variant="primary" onClick={() => setTrackDialog({ kind: 'create' })}>
              {copy.types.newTrack}
            </Button>
          </div>
          {showTracksSkeleton ? <LoadingRows /> : null}
          {tracks.isError ? (
            <>
              <Alert tone="danger">{authErrorMessage(tracks.error)}</Alert>
              <Button variant="quiet" onClick={() => void tracks.refetch()}>
                {copy.types.tryAgain}
              </Button>
            </>
          ) : null}
          {trackListError ? <Alert tone="danger">{trackListError}</Alert> : null}
          {tracks.isSuccess && list.length === 0 ? (
            <EmptyState title={copy.types.emptyTracksTitle} body={copy.types.emptyTracksBody} />
          ) : null}
          {tracks.isSuccess && list.length > 0 ? (
            <ul aria-label={copy.types.title} className="flex flex-col gap-2">
              {list.map((track, index) => {
                const current = track.id === selectedId
                const renaming = rename?.kind === 'track' && rename.id === track.id
                return (
                  <li
                    key={track.id}
                    aria-labelledby={renaming ? undefined : `track-${track.id}`}
                    aria-label={renaming ? track.name : undefined}
                    className={`${rowClass} ${current && desktop ? selectedRowClass : ''}`}
                  >
                    {renaming ? (
                      <InlineName
                        value={track.name}
                        invalidMessage={copy.types.trackNameInvalid}
                        pending={updateTrack.isPending}
                        error={updateTrack.error ? authErrorMessage(updateTrack.error) : null}
                        onCancel={closeRename}
                        onSave={(name) =>
                          updateTrack.mutate({ id: track.id, patch: { name } }, { onSuccess: closeRename })
                        }
                      />
                    ) : (
                      <Link
                        to={`/types/${track.id}`}
                        aria-current={current && (desktop || routeTrackId.length > 0) ? 'page' : undefined}
                        aria-label={copy.types.openTypesName(track.name)}
                        className={linkClass}
                      >
                        <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                          <span id={`track-${track.id}`} className="min-w-0 break-words text-body text-ink">
                            {track.name}
                          </span>
                          {track.isDefault ? <span className="text-small text-ink">{copy.types.defaultTrack}</span> : null}
                        </span>
                        <span className="text-small text-muted">
                          {copy.types.trackSummary(track.logTypeCount, track.entryCount)}
                        </span>
                      </Link>
                    )}
                    {renaming ? null : (
                      <RowMenu
                        name={track.name}
                        triggerId={`track-actions-${track.id}`}
                        open={menu?.kind === 'track' && menu.id === track.id}
                        onOpenChange={(open) => setMenu(open ? { kind: 'track', id: track.id } : null)}
                      >
                        <MenuItem
                          onClick={() => {
                            pendingFocus.current = `track-actions-${track.id}`
                            setMenu(null)
                            setRename({ kind: 'track', id: track.id })
                          }}
                        >
                          {copy.types.rename}
                        </MenuItem>
                        {track.isDefault ? null : (
                          <MenuItem
                            disabled={trackBusy}
                            onClick={() => {
                              setMenu(null)
                              updateTrack.mutate({ id: track.id, patch: { isDefault: true } })
                            }}
                          >
                            {copy.types.makeDefault}
                          </MenuItem>
                        )}
                        {canReorderTracks ? (
                          <>
                            <MenuItem
                              disabled={trackBusy || index === 0}
                              onClick={() => {
                                setMenu(null)
                                moveTrack(index, -1)
                              }}
                            >
                              {copy.types.moveUp}
                            </MenuItem>
                            <MenuItem
                              disabled={trackBusy || index === list.length - 1}
                              onClick={() => {
                                setMenu(null)
                                moveTrack(index, 1)
                              }}
                            >
                              {copy.types.moveDown}
                            </MenuItem>
                          </>
                        ) : null}
                        {canDeleteTrack ? (
                          <>
                            <div role="separator" className={menuDividerClass} />
                            <MenuItem
                              tone="danger"
                              onClick={() => {
                                pendingFocus.current = `track-actions-${track.id}`
                                setMenu(null)
                                setTrackDialog({ kind: 'delete', track })
                              }}
                            >
                              {copy.types.delete}
                            </MenuItem>
                          </>
                        ) : null}
                      </RowMenu>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
      {showTypes ? (
        <div className={typesPaneClass}>
          {desktop ? null : <TextLink to="/types">{copy.types.back}</TextLink>}
          {missing ? (
            <>
              {desktop ? <h2 className="text-h2 text-h-2">{copy.types.notFoundTitle}</h2> : null}
              <EmptyState title={copy.types.notFoundTitle} body={copy.types.notFoundBody} />
            </>
          ) : tracks.isSuccess && list.length === 0 ? (
            <EmptyState title={copy.types.emptyTracksTitle} body={copy.types.emptyTracksBody} />
          ) : (
            <>
              <div className="flex flex-col items-start gap-4">
                {selected ? (
                  desktop ? (
                    <h2 className="min-w-0 break-words text-h2 text-h-2">{selected.name}</h2>
                  ) : (
                    <h1 className="min-w-0 break-words text-h2 text-h-2">{selected.name}</h1>
                  )
                ) : null}
                {showTracksSkeleton ? <Skeleton className="h-8 w-[calc(var(--spacing-10)*4)]" /> : null}
                {selected?.isDefault ? <p className="text-body text-ink">{copy.types.defaultTrack}</p> : null}
                {selected ? (
                  <Button variant="primary" onClick={() => setTypeDialog({ kind: 'create' })}>
                    {copy.types.newType}
                  </Button>
                ) : null}
              </div>
              {showTypesSkeleton ? <LoadingRows /> : null}
              {tracks.isError && !showTracks ? (
                <>
                  <Alert tone="danger">{authErrorMessage(tracks.error)}</Alert>
                  <Button variant="quiet" onClick={() => void tracks.refetch()}>
                    {copy.types.tryAgain}
                  </Button>
                </>
              ) : null}
              {logTypes.isError && selected ? (
                <>
                  <Alert tone="danger">{authErrorMessage(logTypes.error)}</Alert>
                  <Button variant="quiet" onClick={() => void logTypes.refetch()}>
                    {copy.types.tryAgain}
                  </Button>
                </>
              ) : null}
              {typeListError ? <Alert tone="danger">{typeListError}</Alert> : null}
              {logTypes.isSuccess && typeList.length === 0 ? (
                <EmptyState title={copy.types.emptyTypesTitle} body={copy.types.emptyTypesBody} />
              ) : null}
              {logTypes.isSuccess && typeList.length > 0 ? (
                <ul aria-label={copy.types.openTypes} className="flex flex-col gap-2">
                  {typeList.map((logType, index) => {
                    const icon = logType.iconKind === 'none' ? null : logType.iconValue
                    const paint = logTypeColor(logType.color)
                    const renaming = rename?.kind === 'type' && rename.id === logType.id
                    return (
                      <li
                        key={logType.id}
                        aria-labelledby={renaming ? undefined : `log-type-${logType.id}`}
                        aria-label={renaming ? logType.name : undefined}
                        className={rowClass}
                        style={{
                          background: paint.chip.background,
                          borderColor: paint.chip.borderColor,
                        }}
                      >
                        <LogTypeSwatch color={logType.color} />
                        {renaming ? (
                          <InlineName
                            value={logType.name}
                            invalidMessage={copy.types.typeNameInvalid}
                            pending={updateType.isPending}
                            error={updateType.error ? authErrorMessage(updateType.error) : null}
                            onCancel={closeRename}
                            onSave={(name) =>
                              updateType.mutate(
                                {
                                  id: logType.id,
                                  name,
                                  color: logType.color,
                                  iconKind: logType.iconKind,
                                  iconValue: logType.iconValue,
                                  trackStreaks: logType.trackStreaks,
                                },
                                { onSuccess: closeRename },
                              )
                            }
                          />
                        ) : (
                          <div className="flex min-h-touch min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-1">
                            <p
                              id={`log-type-${logType.id}`}
                              className="flex min-w-0 flex-wrap items-center gap-2 text-body text-ink"
                            >
                              {icon ? <span aria-hidden="true">{icon}</span> : null}
                              <span className="break-words">{logType.name}</span>
                            </p>
                            <p className="text-small text-ink">{paint.name}</p>
                            <p className="text-small text-muted">{copy.types.entrySummary(logType.entryCount)}</p>
                          </div>
                        )}
                        {renaming ? null : (
                          <RowMenu
                            name={logType.name}
                            triggerId={`type-actions-${logType.id}`}
                            open={menu?.kind === 'type' && menu.id === logType.id}
                            onOpenChange={(open) => setMenu(open ? { kind: 'type', id: logType.id } : null)}
                          >
                            <MenuItem
                              onClick={() => {
                                pendingFocus.current = `type-actions-${logType.id}`
                                setMenu(null)
                                setRename({ kind: 'type', id: logType.id })
                              }}
                            >
                              {copy.types.rename}
                            </MenuItem>
                            <MenuItem
                              onClick={() => {
                                setMenu(null)
                                setTypeDialog({ kind: 'edit', logType })
                              }}
                            >
                              {copy.types.edit}
                            </MenuItem>
                            {typeList.length > 1 ? (
                              <>
                                <MenuItem
                                  disabled={typeBusy || index === 0}
                                  onClick={() => {
                                    setMenu(null)
                                    moveType(index, -1)
                                  }}
                                >
                                  {copy.types.moveUp}
                                </MenuItem>
                                <MenuItem
                                  disabled={typeBusy || index === typeList.length - 1}
                                  onClick={() => {
                                    setMenu(null)
                                    moveType(index, 1)
                                  }}
                                >
                                  {copy.types.moveDown}
                                </MenuItem>
                              </>
                            ) : null}
                            <div role="separator" className={menuDividerClass} />
                            <MenuItem
                              tone="danger"
                              onClick={() => {
                                pendingFocus.current = `type-actions-${logType.id}`
                                setMenu(null)
                                setTypeDialog({ kind: 'delete', logType })
                              }}
                            >
                              {copy.types.delete}
                            </MenuItem>
                          </RowMenu>
                        )}
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      {trackDialog?.kind === 'create' ? (
        <TrackNameForm
          title={copy.types.newTrack}
          initialName=""
          pending={createTrack.isPending}
          error={createTrack.error ? authErrorMessage(createTrack.error) : null}
          onClose={closeTrackDialog}
          onSubmit={(name) =>
            createTrack.mutate(name, {
              onSuccess: (created) => {
                closeTrackDialog()
                if (desktop) {
                  void navigate(`/types/${created.id}`)
                }
              },
            })
          }
        />
      ) : null}
      {trackDialog?.kind === 'delete' ? (
        <ConfirmDialog
          title={copy.types.deleteTrackTitle(trackDialog.track.name)}
          body={copy.types.deleteTrackBody(trackDialog.track.logTypeCount, trackDialog.track.entryCount)}
          confirmLabel={copy.types.delete}
          cancelLabel={copy.types.cancel}
          pending={removeTrack.isPending}
          error={removeTrack.error ? authErrorMessage(removeTrack.error) : null}
          onClose={closeTrackDialog}
          onConfirm={() =>
            removeTrack.mutate(trackDialog.track.id, {
              onSuccess: () => {
                const deletedId = trackDialog.track.id
                closeTrackDialog()
                if (routeTrackId === deletedId) {
                  void navigate('/types')
                }
              },
            })
          }
        />
      ) : null}
      {typeDialog?.kind === 'create' && selectedId ? (
        <LogTypeForm
          title={copy.types.newType}
          initialName=""
          initialColor={nextPaletteKey(typeList.map((logType) => logType.color))}
          initialIconKind="none"
          initialIconValue=""
          initialTrackStreaks
          pending={createType.isPending}
          error={createType.error ? authErrorMessage(createType.error) : null}
          onClose={closeTypeDialog}
          onSubmit={(value) => createType.mutate({ trackId: selectedId, ...value }, { onSuccess: closeTypeDialog })}
        />
      ) : null}
      {typeDialog?.kind === 'edit' ? (
        <EditLogTypeForm
          logType={typeDialog.logType}
          pending={updateType.isPending}
          error={updateType.error ? authErrorMessage(updateType.error) : null}
          onClose={closeTypeDialog}
          onSubmit={(value) => updateType.mutate({ id: typeDialog.logType.id, ...value }, { onSuccess: closeTypeDialog })}
        />
      ) : null}
      {typeDialog?.kind === 'delete' ? (
        <ConfirmDialog
          title={copy.types.deleteTypeTitle(typeDialog.logType.name)}
          body={copy.types.deleteTypeBody(typeDialog.logType.entryCount)}
          confirmLabel={copy.types.delete}
          cancelLabel={copy.types.cancel}
          pending={removeType.isPending}
          error={removeType.error ? authErrorMessage(removeType.error) : null}
          onClose={closeTypeDialog}
          onConfirm={() => removeType.mutate(typeDialog.logType.id, { onSuccess: closeTypeDialog })}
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
      <div className="flex flex-col gap-2" aria-hidden="true">
        <Skeleton className="h-touch w-full" />
        <Skeleton className="h-touch w-full" />
      </div>
    </>
  )
}
