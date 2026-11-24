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
  error?: string | null
  size?: ButtonSize
  onConfirm: () => void
  onClose: () => void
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
}: ConfirmDialogProps) {
  return (
    <SheetDialog open title={title} closeLabel={cancelLabel} onClose={onClose} focusClose closeSize={size}>
      <p className="text-body text-ink">{body}</p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button variant="primary" size={size} onClick={onConfirm} disabled={pending}>
        {confirmLabel}
      </Button>
    </SheetDialog>
  )
}
