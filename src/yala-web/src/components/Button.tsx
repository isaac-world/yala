import type { ButtonHTMLAttributes, Ref } from 'react'

import { copy } from '../copy.ts'
import { buttonClassName, type ButtonSize, type ButtonVariant } from './buttonClass.ts'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  ref?: Ref<HTMLButtonElement>
}

function LoadingSpinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-icon animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  )
}

export function Button({
  variant = 'quiet',
  size = 'touch',
  loading = false,
  className = '',
  type = 'button',
  disabled,
  children,
  ref,
  ...props
}: ButtonProps) {
  const busy = loading
  return (
    <button
      ref={ref}
      type={type}
      {...props}
      className={`relative ${buttonClassName(variant, size)} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
    >
      <span className={busy ? 'invisible inline-flex items-center gap-2' : 'inline-flex items-center gap-2'}>
        {children}
      </span>
      {busy ? (
        <span className="pointer-events-none absolute inset-0 inline-flex items-center justify-center gap-2">
          <LoadingSpinner />
          <span className="sr-only">{copy.shell.loading}</span>
        </span>
      ) : null}
    </button>
  )
}
