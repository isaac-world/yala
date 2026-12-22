import { useEffect, useState } from 'react'

export const desktopQuery = '(min-width: 1024px)'

function matchesDesktop() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(desktopQuery).matches
}

export function useDesktopLayout() {
  const [desktop, setDesktop] = useState(matchesDesktop)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return
    }
    const media = window.matchMedia(desktopQuery)
    function onChange() {
      setDesktop(media.matches)
    }
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  return desktop
}
