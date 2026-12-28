import { useEffect, useId, useRef, type ReactNode } from 'react'

import { Button } from './Button.tsx'
import type { ButtonSize } from './buttonClass.ts'

type SheetDialogLayout = 'dialog' | 'panel'

type SheetDialogProps = {
  open: boolean
  title: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
  focusClose?: boolean
  closeSize?: ButtonSize
  closeIcon?: boolean
  layout?: SheetDialogLayout
  /** Opt-in fixed panel height so loading / data / empty states do not resize the chrome. */
  fixedHeight?: boolean
}

const dialogFrame =
  'm-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-scrim open:flex open:items-end'

/** Token-based height capped by the viewport — shared by phone sheet and desktop dialog. */
const fixedPanelSize =
  'h-[min(calc(var(--spacing-14)*12),80dvh)] max-h-[min(calc(var(--spacing-14)*12),80dvh)] flex flex-col overflow-hidden'

const layouts: Record<
  SheetDialogLayout,
  { frame: string; panel: string; panelFixed: string; body: string; bodyFixed: string }
> = {
  dialog: {
    frame: `${dialogFrame} lg:open:items-center lg:open:justify-center`,
    panel:
      'max-h-[calc(100dvh-2rem)] w-full overflow-auto rounded-t-xl bg-surface-1 p-3 max-lg:animate-sheet-in lg:max-w-[calc(var(--spacing-14)*8)] lg:rounded-xl lg:animate-dialog-in',
    panelFixed: `w-full rounded-t-xl bg-surface-1 p-3 max-lg:animate-sheet-in lg:max-w-[calc(var(--spacing-14)*8)] lg:rounded-xl lg:animate-dialog-in ${fixedPanelSize}`,
    body: 'mt-3 flex flex-col gap-3',
    bodyFixed: 'mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden',
  },
  panel: {
    frame: `${dialogFrame} lg:open:items-stretch lg:open:justify-end`,
    panel:
      'max-h-full w-full overflow-auto rounded-t-xl bg-surface-1 p-4 max-lg:animate-sheet-in lg:h-full lg:w-[calc(var(--spacing-14)*12)] lg:max-w-full lg:rounded-none lg:border-s lg:border-line lg:animate-dialog-in',
    panelFixed: `w-full rounded-t-xl bg-surface-1 p-4 max-lg:animate-sheet-in lg:w-[calc(var(--spacing-14)*12)] lg:max-w-full lg:rounded-none lg:border-s lg:border-line lg:animate-dialog-in ${fixedPanelSize}`,
    body: 'mt-4 flex flex-col gap-4',
    bodyFixed: 'mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-hidden',
  },
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-icon shrink-0" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
    </svg>
  )
}

export function SheetDialog({
  open,
  title,
  closeLabel,
  onClose,
  children,
  focusClose = false,
  closeSize = 'touch',
  closeIcon = false,
  layout = 'dialog',
  fixedHeight = false,
}: SheetDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const look = layouts[layout]
  const panelClass = fixedHeight ? look.panelFixed : look.panel
  const bodyClass = fixedHeight ? look.bodyFixed : look.body

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (open && !dialog.open) {
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
    }
    if (!open && dialog.open) {
      dialog.close()
    }
    if (open && focusClose) {
      closeRef.current?.focus()
    }
  }, [open, focusClose])

  useEffect(() => {
    return () => {
      previousFocus.current?.focus()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose()
        }
      }}
      className={look.frame}
    >
      <div className={panelClass}>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <h2 id={titleId} className="min-w-0 flex-1 font-display text-h3 text-h-3">
            {title}
          </h2>
          <Button
            ref={closeRef}
            variant="quiet"
            size={closeSize}
            aria-label={closeIcon ? closeLabel : undefined}
            autoFocus={focusClose}
            className={closeIcon ? 'min-w-touch justify-center px-0 text-muted hover:text-ink' : undefined}
            onClick={onClose}
          >
            {closeIcon ? <CloseIcon /> : closeLabel}
          </Button>
        </div>
        <div className={bodyClass}>{children}</div>
      </div>
    </dialog>
  )
}
