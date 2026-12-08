import type { ReactNode } from 'react'

import { Alert } from './Alert.tsx'
import { Button } from './Button.tsx'
import type { ButtonSize } from './buttonClass.ts'
import { SheetDialog } from './SheetDialog.tsx'

type ConfirmDialogProps = {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  pending?: boolean
  error?: ReactNode
  size?: ButtonSize
  onConfirm: () => void
  onClose: () => void
  alternate?: {
    label: string
    onClick: () => void
  }
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  pending = false,
  error,
  size = 'touch',
  onConfirm,
  onClose,
  alternate,
}: ConfirmDialogProps) {
  return (
    <SheetDialog open title={title} closeLabel={cancelLabel} onClose={onClose} focusClose closeSize={size}>
      <p className="text-body text-ink">{body}</p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button variant="danger" size={size} onClick={onConfirm} disabled={pending}>
        {confirmLabel}
      </Button>
      {alternate ? (
        <Button variant="danger" size={size} onClick={alternate.onClick} disabled={pending}>
          {alternate.label}
        </Button>
      ) : null}
    </SheetDialog>
  )
}
