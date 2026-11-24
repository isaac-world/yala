import { copy } from '../copy.ts'
import type { IconKind } from '../api/tracksApi.ts'

const textIcon = /^[\p{L}\p{Nd}]{1,2}$/u

function graphemes(value: string): string[] {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return [...segmenter.segment(value)].map((part) => part.segment)
}

export function iconError(kind: IconKind, value: string): string | null {
  if (kind === 'none') {
    return null
  }
  const trimmed = value.trim()
  if (kind === 'text') {
    return textIcon.test(trimmed) ? null : copy.types.iconInvalid
  }
  const parts = graphemes(trimmed)
  if (parts.length !== 1 || textIcon.test(trimmed)) {
    return copy.types.iconInvalid
  }
  return null
}
