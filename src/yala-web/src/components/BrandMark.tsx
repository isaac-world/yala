import { copy } from '../copy.ts'

export function BrandMark() {
  return (
    <svg viewBox="0 0 100 100" className="size-icon shrink-0 rounded-icon" aria-hidden="true">
      <rect width="100" height="100" rx="24" fill="var(--yala-color-accent)" />
      <circle cx="22" cy="57" r="7" fill="var(--yala-color-on-accent)" fillOpacity="0.45" />
      <circle cx="43" cy="54" r="10" fill="var(--yala-color-on-accent)" fillOpacity="0.7" />
      <circle cx="70" cy="49" r="15" fill="var(--yala-color-on-accent)" />
    </svg>
  )
}

export function Wordmark() {
  return <span className="text-wordmark text-ink">{copy.brand}</span>
}
