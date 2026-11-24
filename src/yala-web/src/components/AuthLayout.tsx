import type { ReactNode } from 'react'

import { BrandMark, Wordmark } from './BrandMark.tsx'

type AuthLayoutProps = {
  title: string
  children: ReactNode
}

export function AuthLayout({ title, children }: AuthLayoutProps) {
  return (
    <main className="min-h-dvh bg-canvas px-4 py-8 text-ink">
      <div className="mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-8">
        <div className="flex items-center gap-3">
          <BrandMark />
          <Wordmark />
        </div>
        <h1 className="text-h1 text-h-1">{title}</h1>
        {children}
      </div>
    </main>
  )
}
