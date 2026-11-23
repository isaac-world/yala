import { Link } from 'react-router'

import { copy } from '../copy.ts'
import { buttonClass } from '../components/buttonClass.ts'
import { EmptyState } from '../components/EmptyState.tsx'

export function TypesPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-h2">{copy.types.title}</h1>
      <EmptyState
        title={copy.types.emptyTitle}
        body={copy.types.emptyBody}
        action={
          <Link to="/" className={buttonClass.quiet}>
            {copy.types.action}
          </Link>
        }
      />
    </section>
  )
}
