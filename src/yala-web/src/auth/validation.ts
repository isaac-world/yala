import { copy } from '../copy.ts'

const passwordMin = 8
const passwordMax = 128

export function isValidEmail(value: string): boolean {
  const normalized = value.trim().toLowerCase()
  if (normalized.length < 3 || normalized.length > 254) {
    return false
  }
  const at = normalized.indexOf('@')
  if (at <= 0 || at !== normalized.lastIndexOf('@') || at >= normalized.length - 1) {
    return false
  }
  const local = normalized.slice(0, at)
  const domain = normalized.slice(at + 1)
  if (local.length > 64 || domain.length < 3 || domain.length > 253) {
    return false
  }
  if (
    !domain.includes('.') ||
    domain.startsWith('.') ||
    domain.endsWith('.') ||
    domain.includes('..') ||
    local.startsWith('.') ||
    local.endsWith('.')
  ) {
    return false
  }
  const blocked = new Set(['<', '>', '(', ')', ',', ';', ':', '\\', '"', '[', ']'])
  return ![...normalized].some((character) => /\s/u.test(character) || blocked.has(character))
}

export function emailRequired(value: string): string | null {
  if (value.trim() === '') {
    return copy.auth.emailRequired
  }
  return null
}

export function emailFormat(value: string): string | null {
  if (value.trim() === '') {
    return copy.auth.emailRequired
  }
  if (!isValidEmail(value)) {
    return copy.auth.emailInvalid
  }
  return null
}

export function passwordRequired(value: string): string | null {
  if (value === '') {
    return copy.auth.passwordRequired
  }
  return null
}

export function passwordLength(value: string, emptyMessage: string): string | null {
  if (value === '') {
    return emptyMessage
  }
  if (value.length < passwordMin || value.length > passwordMax) {
    return copy.auth.passwordLength
  }
  return null
}
