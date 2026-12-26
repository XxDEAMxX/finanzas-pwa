import { useState, type ReactNode } from 'react'
import { useId } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Sheet } from './Sheet'

interface ConfirmDialogProps {
  title: string
  message: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'default'
  icon?: LucideIcon
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'default',
  icon: Icon,
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const titleId = useId()
  const [working, setWorking] = useState(false)

  const handleConfirm = async () => {
    if (working || busy) return
    setWorking(true)
    try {
      await Promise.resolve(onConfirm())
    } finally {
      setWorking(false)
    }
  }

  return (
    <Sheet
      onClose={() => {
        if (!working && !busy) onClose()
      }}
      labelledBy={titleId}
      variant="dialog"
      className="confirm-dialog"
    >
      <div className="confirm-body">
        {Icon ? (
          <span className={`confirm-icon ${tone === 'danger' ? 'danger' : ''}`.trim()}>
            <Icon size={24} aria-hidden="true" />
          </span>
        ) : null}
        <h2 id={titleId} className="confirm-title">
          {title}
        </h2>
        <div className="confirm-message">{message}</div>
      </div>
      <div className="confirm-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClose}
          disabled={working || busy}
          data-autofocus
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
          onClick={handleConfirm}
          disabled={working || busy}
        >
          {working || busy ? 'Procesando…' : confirmLabel}
        </button>
      </div>
    </Sheet>
  )
}
