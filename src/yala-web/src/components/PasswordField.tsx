import { useId, useState } from 'react'

import { copy } from '../copy.ts'
import { Button } from './Button.tsx'
import { TextField } from './TextField.tsx'

type PasswordFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
  error?: string | null
  hint?: string
  name?: string
}

export function PasswordField({ label, value, onChange, autoComplete, error, hint, name }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const fieldId = useId()
  const showLabel = visible ? copy.auth.hidePasswordFor(label) : copy.auth.showPasswordFor(label)

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <TextField
        id={fieldId}
        name={name}
        label={label}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={error}
        hint={hint}
        required
      />
      <Button
        variant="quiet"
        size="comfort"
        aria-pressed={visible}
        aria-controls={fieldId}
        onClick={() => setVisible((current) => !current)}
        className="self-start"
      >
        {showLabel}
      </Button>
    </div>
  )
}
