const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const quietPress =
  'hover:bg-surface-2 active:bg-surface-3 disabled:text-tertiary disabled:hover:bg-transparent disabled:active:bg-transparent'

const dangerPress =
  'hover:bg-danger/10 active:bg-danger/15 disabled:text-tertiary disabled:hover:bg-transparent disabled:active:bg-transparent'

const menuItemShared =
  'flex min-h-touch min-w-0 items-center gap-2 rounded-md ps-3 pe-3 text-start text-body transition-colors duration-fast ease-emphasis'

export const dropdownTriggerClass = `inline-flex min-h-touch min-w-0 max-w-full items-center gap-2 rounded-md bg-transparent ps-3 pe-3 text-body text-ink transition-colors duration-fast ease-emphasis ${quietPress} ${focus}`

export const dropdownSelectClass = `inline-flex min-h-touch min-w-0 max-w-full items-center gap-2 rounded-md border border-line ps-3 pe-3 text-body text-ink transition-colors duration-fast ease-emphasis hover:bg-surface-2 active:bg-surface-3 disabled:text-tertiary disabled:hover:bg-transparent disabled:active:bg-transparent ${focus}`

export const accountTriggerClass = `inline-flex min-h-touch min-w-touch shrink-0 items-center gap-1 rounded-md bg-transparent ps-1 pe-2 text-ink transition-colors duration-fast ease-emphasis ${quietPress} ${focus}`

export const menuItemClass = `${menuItemShared} text-ink ${quietPress} ${focus}`

export const menuItemDangerClass = `${menuItemShared} text-danger ${dangerPress} ${focus}`

export const menuDividerClass = 'mx-1 border-t border-line'

export const menuPanelClass =
  'absolute top-full z-10 mt-1 flex max-h-[calc(var(--spacing-14)*6)] w-max max-w-[calc(100vw-var(--spacing-8))] flex-col gap-1 overflow-auto rounded-md border border-line bg-surface-1 p-1'

export const menuItemSelector = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]'
