import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'

import { maxImportBytes } from '../api/dataApi.ts'
import { ApiError } from '../api/errors.ts'
import type { Track } from '../api/tracksApi.ts'
import { authErrorMessage } from '../auth/hooks.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { EmptyState } from '../components/EmptyState.tsx'
import { Skeleton } from '../components/Skeleton.tsx'
import { copy } from '../copy.ts'
import { useExportData, useImportData } from '../data/hooks.ts'
import { useTracks } from '../tracks/hooks.ts'

function replaceBody(tracks: Track[] | undefined): string {
  if (!tracks) {
    return copy.data.replaceAll
  }
  const logTypes = tracks.reduce((total, track) => total + track.logTypeCount, 0)
  const entries = tracks.reduce((total, track) => total + track.entryCount, 0)
  return copy.data.replaceCounts(tracks.length, logTypes, entries)
}

function failureLines(error: unknown): string[] {
  if (error instanceof ApiError && error.details.length > 0) {
    return [...error.details]
  }
  return [authErrorMessage(error)]
}

function leavesDataAlone(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 422 || error.status === 413)
}

function Failure({ error, unchanged }: { error: unknown; unchanged: boolean }) {
  const lines = typeof error === 'string' ? [error] : failureLines(error)
  return (
    <div className="flex flex-col gap-2">
      {lines.map((line, index) => (
        <p key={`${index}-${line}`}>{line}</p>
      ))}
      {unchanged ? <p>{copy.data.nothingChanged}</p> : null}
    </div>
  )
}

export function DataSection() {
  const tracks = useTracks()
  const exportData = useExportData()
  const importData = useImportData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [readError, setReadError] = useState<string | null>(null)
  const [imported, setImported] = useState(false)
  const loaded = tracks.isSuccess ? tracks.data : undefined

  function openFile() {
    setImported(false)
    fileRef.current?.click()
  }

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null
    event.target.value = ''
    exportData.reset()
    importData.reset()
    setReadError(null)
    setImported(false)
    setFile(next)
  }

  function closeImport() {
    setFile(null)
    setReadError(null)
    importData.reset()
  }

  async function confirmImport() {
    if (!file) {
      return
    }
    setReadError(null)
    if (file.size > maxImportBytes) {
      setReadError(copy.data.tooLarge)
      return
    }
    let document: unknown
    try {
      document = JSON.parse(await file.text()) as unknown
    } catch {
      setReadError(copy.data.fileInvalid)
      return
    }
    importData.mutate(document, {
      onSuccess: () => {
        setFile(null)
        setReadError(null)
        setImported(true)
      },
    })
  }

  let dialogError: ReactNode = null
  if (readError) {
    dialogError = <Failure error={readError} unchanged />
  } else if (importData.error) {
    dialogError = <Failure error={importData.error} unchanged={leavesDataAlone(importData.error)} />
  }

  return (
    <section id="data" aria-labelledby="data-heading" className="flex flex-col gap-4" aria-busy={tracks.isPending}>
      <div className="flex flex-col gap-2">
        <h2 id="data-heading" className="text-h3 text-h-3">
          {copy.data.title}
        </h2>
        <p className="text-small text-muted">{copy.data.hint}</p>
      </div>
      {tracks.isPending ? (
        <>
          <p className="sr-only" role="status">
            {copy.data.loading}
          </p>
          <Skeleton className="h-6 w-full" />
        </>
      ) : null}
      {tracks.isError ? (
        <>
          <Alert tone="danger">{authErrorMessage(tracks.error)}</Alert>
          <Button variant="quiet" size="comfort" onClick={() => void tracks.refetch()}>
            {copy.data.tryAgain}
          </Button>
        </>
      ) : null}
      {tracks.isSuccess && tracks.data.length === 0 ? (
        <EmptyState
          title={copy.data.emptyTitle}
          body={copy.data.emptyBody}
          action={
            <ButtonLink to="/types" variant="quiet" size="comfort">
              {copy.nav.types}
            </ButtonLink>
          }
        />
      ) : null}
      {imported ? <Alert tone="success">{copy.data.imported}</Alert> : null}
      {exportData.error ? <Alert tone="danger">{authErrorMessage(exportData.error)}</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          size="comfort"
          onClick={() => {
            setImported(false)
            exportData.mutate()
          }}
          loading={exportData.isPending}
          disabled={importData.isPending}
        >
          {copy.data.export}
        </Button>
        <Button
          variant="secondary"
          size="comfort"
          onClick={openFile}
          loading={importData.isPending}
          disabled={exportData.isPending}
        >
          {copy.data.import}
        </Button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        tabIndex={-1}
        aria-label={copy.data.chooseFile}
        onChange={onFile}
      />
      {file ? (
        <ConfirmDialog
          title={copy.data.importTitle}
          body={replaceBody(loaded)}
          confirmLabel={copy.data.replace}
          cancelLabel={copy.data.cancel}
          pending={importData.isPending}
          error={dialogError}
          size="comfort"
          onClose={closeImport}
          onConfirm={() => {
            void confirmImport()
          }}
        />
      ) : null}
    </section>
  )
}
