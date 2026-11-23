function decodeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=')
  return atob(padded)
}

export function readAccessTokenEmail(accessToken: string): string | null {
  const payload = accessToken.split('.')[1]
  if (!payload) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(decodeBase64Url(payload))
    if (typeof parsed !== 'object' || parsed === null) {
      return null
    }
    const email = (parsed as { email?: unknown }).email
    return typeof email === 'string' && email ? email : null
  } catch {
    return null
  }
}
