import { useState, type FormEvent } from 'react'

import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { SheetDialog } from '../components/SheetDialog.tsx'
import { TextField } from '../components/TextField.tsx'
import { copy } from '../copy.ts'

const nameMax = 100

type TrackNameFormProps = {
  title: string
  initialName: string
  pending: boolean
  error: string | null
  onClose: () => void
  onSubmit: (name: string) => void
}

export function TrackNameForm({ title, initialName, pending, error, onClose, onSubmit }: TrackNameFormProps) {
  const [name, setName] = useState(initialName)
  const [nameError, setNameError] = useState<string | null>(null)

  function onSubmitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 1 || trimmed.length > nameMax) {
      setNameError(copy.types.trackNameInvalid)
      return
    }
    setNameError(null)
    onSubmit(trimmed)
  }

  return (
    <SheetDialog open title={title} closeLabel={copy.types.cancel} onClose={onClose}>
      <form className="flex flex-col gap-4" noValidate onSubmit={onSubmitForm}>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <TextField
          label={copy.types.trackName}
          name="name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setNameError(null)
          }}
          maxLength={nameMax}
          autoComplete="off"
          autoFocus
          hint={copy.types.nameHint}
          error={nameError}
        />
        <Button type="submit" variant="primary" size="comfort" className="w-full" disabled={pending}>
          {copy.types.save}
        </Button>
      </form>
    </SheetDialog>
  )
}
