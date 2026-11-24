export type ButtonVariant = 'primary' | 'quiet' | 'danger'
export type ButtonSize = 'touch' | 'comfort'

export function buttonClassName(variant: ButtonVariant, size: ButtonSize = 'touch') {
  const height = size === 'comfort' ? 'min-h-14' : 'min-h-touch'
  const type = size === 'comfort' ? 'text-body' : 'text-label'
  const shared = `inline-flex ${height} items-center justify-center gap-2 rounded-md px-4 ${type} transition-colors duration-fast ease-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`
  if (variant === 'primary') {
    return `${shared} bg-accent text-on-accent disabled:bg-surface-3 disabled:text-tertiary`
  }
  if (variant === 'danger') {
    return `${shared} bg-danger text-on-accent disabled:bg-surface-3 disabled:text-tertiary`
  }
  return `${shared} bg-transparent text-ink disabled:text-tertiary`
}

export const buttonClass = {
  primary: buttonClassName('primary'),
  quiet: buttonClassName('quiet'),
  danger: buttonClassName('danger'),
} as const
