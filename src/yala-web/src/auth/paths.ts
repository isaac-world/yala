const publicPaths = new Set(['/login', '/register', '/forgot-password', '/reset-password'])

export function isPublicPath(pathname: string): boolean {
  return publicPaths.has(pathname)
}

export function safeNext(from: unknown): string {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.startsWith('/\\')) {
    return '/'
  }
  const path = from.split('?')[0]?.split('#')[0] ?? '/'
  if (!path.startsWith('/') || path.startsWith('//') || isPublicPath(path)) {
    return '/'
  }
  return from
}
