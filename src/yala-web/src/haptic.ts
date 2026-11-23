const shortPulseMs = 10

export function pulse() {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(shortPulseMs)
  }
}
