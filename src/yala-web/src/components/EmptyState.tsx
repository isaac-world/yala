import type { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  body: string
  action?: ReactNode
}

export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-surface-1 p-6">
      <h2 className="text-h3 text-h-3">{title}</h2>
      <p className="max-w-[calc(var(--spacing-14)*8)] text-body text-muted">{body}</p>
      {action}
    </div>
  )
}
