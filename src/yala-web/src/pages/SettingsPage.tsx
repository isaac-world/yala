import { copy } from '../copy.ts'
import { AccountSection } from './AccountSection.tsx'
import { DataSection } from './DataSection.tsx'

const cardClass = 'rounded-lg border border-line bg-surface-1 p-4'

export function SettingsPage() {
  return (
    <section className="mx-auto flex w-full max-w-[calc(var(--spacing-14)*14)] flex-col gap-6">
      <h1 className="text-h2 text-h-2">{copy.settings.title}</h1>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className={cardClass}>
          <AccountSection />
        </div>
        <div className={cardClass}>
          <DataSection />
        </div>
      </div>
    </section>
  )
}
