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
  layout?: SheetDialogLayout
}

const dialogFrame =
  'm-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-scrim open:flex open:items-end'

const layouts: Record<SheetDialogLayout, { frame: string; panel: string }> = {
  dialog: {
    frame: `${dialogFrame} lg:open:items-center lg:open:justify-center`,
    panel:
      'max-h-full w-full overflow-auto rounded-t-xl bg-surface-1 p-4 max-lg:animate-sheet-in lg:max-w-[calc(var(--spacing-14)*8)] lg:rounded-xl lg:animate-dialog-in',
  },
  panel: {
    frame: `${dialogFrame} lg:open:items-stretch lg:open:justify-end`,
    panel:
      'max-h-full w-full overflow-auto rounded-t-xl bg-surface-1 p-4 max-lg:animate-sheet-in lg:h-full lg:w-[calc(var(--spacing-14)*12)] lg:max-w-full lg:rounded-none lg:border-s lg:border-line lg:animate-dialog-in',
  },
}

export function SheetDialog({
  open,
  title,
  closeLabel,
  onClose,
  children,
  focusClose = false,
  closeSize = 'touch',
  layout = 'dialog',
}: SheetDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const look = layouts[layout]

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
      <div className={look.panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={titleId} className="min-w-0 flex-1 font-display text-h3 text-h-3">
            {title}
          </h2>
          <Button ref={closeRef} variant="quiet" size={closeSize} autoFocus={focusClose} onClick={onClose}>
            {closeLabel}
          </Button>
        </div>
        <div className="mt-4 flex flex-col gap-4">{children}</div>
      </div>
    </dialog>
  )
}
