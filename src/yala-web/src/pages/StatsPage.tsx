import { Link } from 'react-router'

import { copy } from '../copy.ts'
import { buttonClass } from '../components/buttonClass.ts'
import { EmptyState } from '../components/EmptyState.tsx'

export function StatsPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-h2">{copy.stats.title}</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile value="0" unit="days" label="Current streak" />
        <StatTile value="0" unit="days" label="Longest streak" />
        <StatTile value="—" unit="" label="Last logged" />
      </div>
      <EmptyState
        title={copy.stats.emptyTitle}
        body={copy.stats.emptyBody}
        action={
          <Link to="/" className={buttonClass.quiet}>
            {copy.stats.action}
          </Link>
        }
      />
    </section>
  )
}

function StatTile({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface-1 p-4">
      <p className="text-small text-muted">{label}</p>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="text-stat-number text-ink">{value}</span>
        {unit ? <span className="text-stat-unit text-muted">{unit}</span> : null}
      </p>
    </div>
  )
}
