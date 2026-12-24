/** Top-level route segment for page transitions. Nested `/types/:id` stays on `types`. */
export function routeSegment(pathname: string) {
  const segment = pathname.split('/').filter(Boolean)[0]
  return segment ?? ''
}
