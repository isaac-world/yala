import type { ReactNode } from 'react'

const toneClass = {
  danger: 'border-danger',
  success: 'border-success',
  info: 'border-info',
} as const

type AlertProps = {
  tone: keyof typeof toneClass
  children: ReactNode
}

export function Alert({ tone, children }: AlertProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-md border bg-surface-1 p-4 text-body text-ink ${toneClass[tone]}`}
    >
      {children}
    </div>
  )
}
