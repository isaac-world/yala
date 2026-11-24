import { useEffect, useId, useRef, type ReactNode } from 'react'

import { Button } from './Button.tsx'
import type { ButtonSize } from './buttonClass.ts'

type SheetDialogProps = {
  open: boolean
  title: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
  focusClose?: boolean
  closeSize?: ButtonSize
}

export function SheetDialog({
  open,
  title,
  closeLabel,
  onClose,
  children,
  focusClose = false,
  closeSize = 'touch',
}: SheetDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (open && !dialog.open) {
      dialog.showModal()
    }
    if (!open && dialog.open) {
      dialog.close()
    }
    if (open && focusClose) {
      closeRef.current?.focus()
    }
  }, [open, focusClose])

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
      className="m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-scrim open:flex open:items-end lg:open:items-center lg:open:justify-center"
    >
      <div className="max-h-full w-full overflow-auto rounded-t-xl bg-surface-1 p-4 max-lg:animate-sheet-in lg:max-w-[calc(var(--spacing-14)*8)] lg:rounded-xl lg:animate-dialog-in">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="min-w-0 break-words text-h3 text-h-3">
            {title}
          </h2>
          <Button ref={closeRef} variant="quiet" size={closeSize} autoFocus={focusClose} onClick={onClose}>
            {closeLabel}
          </Button>
        </div>
        <div className="mt-4 flex flex-col gap-3">{children}</div>
      </div>
    </dialog>
  )
}
