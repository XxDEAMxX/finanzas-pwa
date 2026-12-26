import { CircleAlert, Info, CheckCircle2, X } from 'lucide-react'
import type { ToastMessage } from '../types'

interface ToastProps {
  toast: ToastMessage | null
  onDismiss: () => void
}

/** Aviso flotante; App lo monta con `key={toast.id}` para reiniciar la animación. */
export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null
  const Icon =
    toast.tone === 'error'
      ? CircleAlert
      : toast.tone === 'info'
        ? Info
        : CheckCircle2

  return (
    <div className={`toast toast-${toast.tone}`} role="status" aria-live="polite">
      <Icon size={18} className="toast-icon" aria-hidden="true" />
      <span className="toast-text">{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            const action = toast.action
            onDismiss()
            action?.onClick()
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        className="toast-close"
        aria-label="Cerrar notificación"
        onClick={onDismiss}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  )
}
