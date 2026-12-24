export type ButtonVariant = 'primary' | 'quiet' | 'secondary' | 'danger'
export type ButtonSize = 'touch' | 'comfort'

const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function buttonClassName(variant: ButtonVariant, size: ButtonSize = 'touch') {
  const height = size === 'comfort' ? 'min-h-14' : 'min-h-touch'
  const type = size === 'comfort' ? 'text-body' : 'text-label'
  const shared = `inline-flex ${height} items-center justify-center gap-2 rounded-md px-4 ${type} transition-colors duration-fast ease-emphasis ${focus}`
  if (variant === 'primary') {
    return `${shared} bg-accent text-on-accent enabled:hover:bg-accent/90 enabled:active:bg-accent/80 disabled:bg-surface-3 disabled:text-tertiary`
  }
  if (variant === 'danger') {
    return `${shared} bg-danger text-on-accent enabled:hover:bg-danger/90 enabled:active:bg-danger/80 disabled:bg-surface-3 disabled:text-tertiary`
  }
  if (variant === 'secondary') {
    return `${shared} border border-line bg-surface-1 text-ink enabled:hover:bg-surface-2 enabled:active:bg-surface-3 disabled:border-line disabled:text-tertiary`
  }
  return `${shared} bg-transparent text-ink enabled:hover:bg-surface-2 enabled:active:bg-surface-3 disabled:text-tertiary`
}

export const buttonClass = {
  primary: buttonClassName('primary'),
  quiet: buttonClassName('quiet'),
  secondary: buttonClassName('secondary'),
  danger: buttonClassName('danger'),
} as const
