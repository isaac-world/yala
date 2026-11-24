import { Alert } from './Alert.tsx'
import { Button } from './Button.tsx'
import { SheetDialog } from './SheetDialog.tsx'

type ConfirmDialogProps = {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  pending?: boolean
  error?: string | null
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
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <SheetDialog open title={title} closeLabel={cancelLabel} onClose={onClose} focusClose>
      <p className="text-body text-ink">{body}</p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button variant="primary" onClick={onConfirm} disabled={pending}>
        {confirmLabel}
      </Button>
    </SheetDialog>
  )
}
