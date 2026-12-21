import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

import { Button } from '../components/Button.tsx'
import { copy } from '../copy.ts'

const nameMax = 100

type InlineNameProps = {
  value: string
  invalidMessage: string
  pending: boolean
  error: string | null
  onSave: (name: string) => void
  onCancel: () => void
}

export function InlineName({ value, invalidMessage, pending, error, onSave, onCancel }: InlineNameProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState(value)
  const [localError, setLocalError] = useState<string | null>(null)
  const message = localError ?? error

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  function submit() {
    const trimmed = draft.trim()
    if (trimmed.length < 1 || trimmed.length > nameMax) {
      setLocalError(invalidMessage)
      return
    }
    setLocalError(null)
    if (trimmed === value) {
      onCancel()
      return
    }
    onSave(trimmed)
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submit()
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Escape') {
      return
    }
    event.preventDefault()
    onCancel()
  }

  return (
    <form className="flex min-w-0 flex-1 flex-col gap-1" noValidate onSubmit={onSubmit}>
      <label htmlFor={inputId} className="sr-only">
        {copy.types.trackName}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        name="name"
        value={draft}
        maxLength={nameMax}
        autoComplete="off"
        disabled={pending}
        aria-invalid={message ? true : undefined}
        onChange={(event) => {
          setDraft(event.target.value)
          setLocalError(null)
        }}
        onKeyDown={onKeyDown}
        className="min-h-touch w-full min-w-0 rounded-md border border-line bg-surface-1 px-3 text-body text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />
      {message ? (
        <p role="alert" className="text-small text-danger">
          {message}
        </p>
      ) : (
        <p className="sr-only">{copy.types.renameHint}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="quiet" disabled={pending}>
          {copy.types.save}
        </Button>
        <Button type="button" variant="quiet" disabled={pending} onClick={onCancel}>
          {copy.types.cancel}
        </Button>
      </div>
    </form>
  )
}
