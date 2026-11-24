export function movedIds(ids: readonly string[], index: number, direction: -1 | 1): string[] | null {
  const target = index + direction
  if (target < 0 || target >= ids.length) {
    return null
  }
  const next = ids.slice()
  const [item] = next.splice(index, 1)
  if (item === undefined) {
    return null
  }
  next.splice(target, 0, item)
  return next
}
