import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string | null
  trailing?: ReactNode
}

export function TextField({ label, hint, error, trailing, id, className = '', ...props }: TextFieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const hintId = `${fieldId}-hint`
  const errorId = `${fieldId}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')
  const inputPadding = trailing ? 'pr-[calc(var(--spacing-touch)+var(--spacing-1))]' : ''

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={fieldId} className="text-body text-ink">
        {label}
      </label>
      <div className="relative min-w-0">
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`min-h-14 w-full min-w-0 rounded-md border border-line bg-surface-1 px-4 text-body text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${inputPadding} ${className}`}
          {...props}
        />
        {trailing ? (
          <div className="pointer-events-none absolute inset-y-0 end-0 flex items-center">{trailing}</div>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-small text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-body text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
