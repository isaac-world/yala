import { useEffect, useRef, useState } from 'react'

import { motionMs } from '../generated/themes.ts'

type DelayedBusyOptions = {
  showDelayMs?: number
  minVisibleMs?: number
}

/**
 * Delays showing a busy indicator, then keeps it visible for a short minimum
 * so it does not flicker when requests finish quickly after appearing.
 */
export function useDelayedBusy(
  busy: boolean,
  { showDelayMs = motionMs.delay, minVisibleMs = motionMs.linger }: DelayedBusyOptions = {},
) {
  const [visible, setVisible] = useState(false)
  const shownAt = useRef<number | null>(null)
  const hideTimer = useRef<number | null>(null)

  useEffect(() => {
    if (hideTimer.current !== null) {
      window.clearTimeout(hideTimer.current)
      hideTimer.current = null
    }

    if (busy) {
      if (visible) {
        return
      }
      const showTimer = window.setTimeout(() => {
        shownAt.current = Date.now()
        setVisible(true)
      }, showDelayMs)
      return () => window.clearTimeout(showTimer)
    }

    if (!visible) {
      return
    }

    const elapsed = shownAt.current === null ? minVisibleMs : Date.now() - shownAt.current
    const remaining = Math.max(0, minVisibleMs - elapsed)
    hideTimer.current = window.setTimeout(() => {
      shownAt.current = null
      setVisible(false)
      hideTimer.current = null
    }, remaining)

    return () => {
      if (hideTimer.current !== null) {
        window.clearTimeout(hideTimer.current)
        hideTimer.current = null
      }
    }
  }, [busy, visible, showDelayMs, minVisibleMs])

  return visible
}
