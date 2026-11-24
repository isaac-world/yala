import { useId, useState, type FormEvent } from 'react'

import type { IconKind, LogTypeWrite } from '../api/tracksApi.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { SheetDialog } from '../components/SheetDialog.tsx'
import { TextField } from '../components/TextField.tsx'
import { copy } from '../copy.ts'
import { logTypes } from '../generated/themes.ts'
import { iconError } from '../tracks/icon.ts'
import { logTypeSwatch, type PaletteKey } from '../tracks/palette.ts'

const nameMax = 100

const iconOptions: { id: IconKind; label: string }[] = [
  { id: 'none', label: copy.types.iconNone },
  { id: 'emoji', label: copy.types.iconEmoji },
  { id: 'text', label: copy.types.iconLetters },
]

type LogTypeFormProps = {
  title: string
  initialName: string
  initialColor: PaletteKey
  initialIconKind: IconKind
  initialIconValue: string
  initialTrackStreaks: boolean
  pending: boolean
  error: string | null
  onClose: () => void
  onSubmit: (value: LogTypeWrite) => void
}

export function LogTypeForm({
  title,
  initialName,
  initialColor,
  initialIconKind,
  initialIconValue,
  initialTrackStreaks,
  pending,
  error,
  onClose,
  onSubmit,
}: LogTypeFormProps) {
  const [name, setName] = useState(initialName)
  const [color, setColor] = useState<PaletteKey>(initialColor)
  const [iconKind, setIconKind] = useState<IconKind>(initialIconKind)
  const [iconValue, setIconValue] = useState(initialIconValue)
  const [trackStreaks, setTrackStreaks] = useState(initialTrackStreaks)
  const streaksHintId = useId()
  const [nameError, setNameError] = useState<string | null>(null)
  const [iconFieldError, setIconFieldError] = useState<string | null>(null)

  function chooseKind(kind: IconKind) {
    setIconKind(kind)
    setIconValue('')
    setIconFieldError(null)
  }

  function onSubmitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    const nextNameError = trimmed.length < 1 || trimmed.length > nameMax ? copy.types.typeNameInvalid : null
    const nextIconError = iconError(iconKind, iconValue)
    setNameError(nextNameError)
    setIconFieldError(nextIconError)
    if (nextNameError || nextIconError) {
      return
    }
    onSubmit({
      name: trimmed,
      color,
      iconKind,
      iconValue: iconKind === 'none' ? null : iconValue.trim(),
      trackStreaks,
    })
  }

  const iconHint = iconKind === 'emoji' ? copy.types.iconEmojiHint : copy.types.iconLettersHint
  const iconLabel = iconKind === 'emoji' ? copy.types.iconEmojiField : copy.types.iconLettersField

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
        <fieldset className="flex flex-col gap-2">
          <legend className="text-h3 text-h-3">{copy.types.color}</legend>
          <div className="grid grid-cols-2 gap-2">
            {logTypes.map((item) => {
              const selected = color === item.id
              return (
                <label
                  key={item.id}
                  className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-md border px-3 text-body text-ink ${
                    selected ? 'border-accent bg-surface-2' : 'border-line bg-surface-1'
                  }`}
                >
                  <input
                    type="radio"
                    name="color"
                    value={item.id}
                    checked={selected}
                    onChange={() => setColor(item.id)}
                    className="size-icon shrink-0 accent-accent"
                  />
                  <span aria-hidden="true" className="size-chip shrink-0 rounded-full" style={logTypeSwatch(item.id)} />
                  {item.name}
                </label>
              )
            })}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-h3 text-h-3">{copy.types.icon}</legend>
          {iconOptions.map((option) => {
            const selected = iconKind === option.id
            return (
              <label
                key={option.id}
                className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-md border px-3 text-body text-ink ${
                  selected ? 'border-accent bg-surface-2' : 'border-line bg-surface-1'
                }`}
              >
                <input
                  type="radio"
                  name="icon"
                  value={option.id}
                  checked={selected}
                  onChange={() => chooseKind(option.id)}
                  className="size-icon shrink-0 accent-accent"
                />
                {option.label}
              </label>
            )
          })}
          {iconKind === 'none' ? null : (
            <TextField
              label={iconLabel}
              name="icon-value"
              value={iconValue}
              onChange={(event) => {
                setIconValue(event.target.value)
                setIconFieldError(null)
              }}
              maxLength={iconKind === 'text' ? 2 : 32}
              autoComplete="off"
              hint={iconHint}
              error={iconFieldError}
            />
          )}
        </fieldset>
        <div className="flex flex-col gap-2">
          <label
            className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-md border px-3 text-body text-ink ${
              trackStreaks ? 'border-accent bg-surface-2' : 'border-line bg-surface-1'
            }`}
          >
            <input
              type="checkbox"
              role="switch"
              name="track-streaks"
              checked={trackStreaks}
              aria-describedby={streaksHintId}
              onChange={(event) => setTrackStreaks(event.target.checked)}
              className="size-icon shrink-0 accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            {copy.types.showStreaks}
          </label>
          <p id={streaksHintId} className="text-small text-muted">
            {copy.types.showStreaksHint}
          </p>
        </div>
        <Button type="submit" variant="primary" size="comfort" className="w-full" disabled={pending}>
          {copy.types.save}
        </Button>
      </form>
    </SheetDialog>
  )
}
