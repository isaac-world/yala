import { copy } from '../copy.ts'
import { Skeleton } from './Skeleton.tsx'

export function SessionSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="min-h-dvh bg-canvas px-4 py-8">
      <span className="sr-only">{copy.auth.loading}</span>
      <div className="mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-6">
        <Skeleton className="size-icon rounded-icon" />
        <Skeleton className="h-8 w-[calc(var(--spacing-10)*4)]" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </div>
  )
}
