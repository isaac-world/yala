import { useEffect, useState } from 'react'

import { motionMs } from '../generated/themes.ts'

/**
 * Returns true only after `loading` has stayed true for `delayMs`.
 * Fast responses never flash a skeleton or other loading chrome.
 */
export function useDelayedLoading(loading: boolean, delayMs: number = motionMs.delay) {
  const [elapsed, setElapsed] = useState(false)

  useEffect(() => {
    if (!loading) {
      return
    }
    const id = window.setTimeout(() => setElapsed(true), delayMs)
    return () => {
      window.clearTimeout(id)
      setElapsed(false)
    }
  }, [loading, delayMs])

  return loading && elapsed
}
