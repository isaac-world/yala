import { useEffect, useState } from 'react'

export const desktopQuery = '(min-width: 1024px)'
export const wideQuery = '(min-width: 1280px)'

function matchesQuery(query: string) {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => matchesQuery(query))

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return
    }
    const media = window.matchMedia(query)
    function onChange() {
      setMatches(media.matches)
    }
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [query])

  return matches
}

export function useDesktopLayout() {
  return useMediaQuery(desktopQuery)
}

/** Three-month calendar layout from the `xl` (1280px) breakpoint. */
export function useWideLayout() {
  return useMediaQuery(wideQuery)
}
