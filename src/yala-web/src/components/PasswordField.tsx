import { useId, useState } from 'react'

import { copy } from '../copy.ts'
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

function EyeIcon({ off }: { off: boolean }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'size-icon',
    'aria-hidden': true as const,
  }

  if (off) {
    return (
      <svg {...common}>
        <path d="M3 3l18 18" />
        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
        <path d="M9.9 5.1A10.5 10.5 0 0 1 12 5c5 0 9.3 3.1 11 7.5a11.6 11.6 0 0 1-3.1 4.3" />
        <path d="M6.6 6.6A11.6 11.6 0 0 0 1 12.5C2.7 16.9 7 20 12 20a10.5 10.5 0 0 0 4.1-.8" />
      </svg>
    )
  }

  return (
    <svg {...common}>
      <path d="M1 12.5C2.7 8.1 7 5 12 5s9.3 3.1 11 7.5c-1.7 4.4-6 7.5-11 7.5S2.7 16.9 1 12.5Z" />
      <circle cx="12" cy="12.5" r="3" />
    </svg>
  )
}

export function PasswordField({ label, value, onChange, autoComplete, error, hint, name }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const fieldId = useId()
  const showLabel = visible ? copy.auth.hidePasswordFor(label) : copy.auth.showPasswordFor(label)

  return (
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
      trailing={
        <button
          type="button"
          aria-label={showLabel}
          aria-pressed={visible}
          aria-controls={fieldId}
          onClick={() => setVisible((current) => !current)}
          className="pointer-events-auto flex size-touch shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-fast ease-emphasis hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <EyeIcon off={visible} />
        </button>
      }
    />
  )
}
