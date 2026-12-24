import { useRef, type TouchEvent } from 'react'

/** Matches `--spacing-14` (3.5rem / 56px). */
export const swipeMinDistance = 56
const horizontalBias = 1.5

type SwipeOrigin = {
  x: number
  y: number
}

/**
 * Horizontal swipe between months. Vertical scrolling stays native via `touch-pan-y`
 * on the container. Multi-touch (pinch) and mostly-vertical gestures are ignored.
 */
export function useMonthSwipe(onMove: (delta: number) => void) {
  const origin = useRef<SwipeOrigin | null>(null)

  function clear() {
    origin.current = null
  }

  function onTouchStart(event: TouchEvent<HTMLElement>) {
    if (event.touches.length !== 1) {
      clear()
      return
    }
    const touch = event.touches[0]
    if (!touch) {
      clear()
      return
    }
    origin.current = { x: touch.clientX, y: touch.clientY }
  }

  function onTouchEnd(event: TouchEvent<HTMLElement>) {
    const start = origin.current
    clear()
    if (!start || event.changedTouches.length !== 1) {
      return
    }
    const touch = event.changedTouches[0]
    if (!touch) {
      return
    }
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < swipeMinDistance) {
      return
    }
    if (Math.abs(dx) <= Math.abs(dy) * horizontalBias) {
      return
    }
    onMove(dx < 0 ? 1 : -1)
  }

  function onTouchCancel() {
    clear()
  }

  return { onTouchStart, onTouchEnd, onTouchCancel }
}
