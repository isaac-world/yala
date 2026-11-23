import type { LinkProps } from 'react-router'
import { Link } from 'react-router'

export function TextLink({ className = '', ...props }: LinkProps) {
  return (
    <Link
      className={`inline-flex min-h-14 items-center text-body text-ink underline decoration-line underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
      {...props}
    />
  )
}
