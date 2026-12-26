import { useRef, type RefObject } from 'react'

interface AmountInputProps {
  value: string
  onChange: (digits: string) => void
  ariaLabel?: string
  id?: string
  inputRef?: RefObject<HTMLInputElement | null>
  compact?: boolean
  invalid?: boolean
  placeholder?: string
  maxLength?: number
  dataAutofocus?: boolean
}

/**
 * Campo de monto en pesos: muestra separadores de miles mientras se escribe
 * y entrega solo los dígitos al padre. Usa teclado numérico en iPhone.
 */
export function AmountInput({
  value,
  onChange,
  ariaLabel,
  id,
  inputRef,
  compact = false,
  invalid = false,
  placeholder = '0',
  maxLength = 10,
  dataAutofocus = false,
}: AmountInputProps) {
  const innerRef = useRef<HTMLInputElement | null>(null)
  const display = value ? new Intl.NumberFormat('es-CO').format(Number(value)) : ''

  const assignRef = (el: HTMLInputElement | null) => {
    innerRef.current = el
    if (inputRef) inputRef.current = el
  }

  return (
    <div
      className={`amount-input ${compact ? 'amount-input-compact' : 'amount-input-large'} ${
        invalid ? 'is-invalid' : ''
      }`.trim()}
    >
      <span className="amount-symbol" aria-hidden="true">
        $
      </span>
      <input
        ref={assignRef}
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        value={display}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        data-autofocus={dataAutofocus ? 'true' : undefined}
        onChange={(event) => {
          const raw = event.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
          onChange(raw.slice(0, maxLength))
          window.requestAnimationFrame(() => {
            const el = innerRef.current
            if (el && document.activeElement === el) {
              const len = el.value.length
              try {
                el.setSelectionRange(len, len)
              } catch {
                // algunos tipos de input no permiten selección
              }
            }
          })
        }}
      />
    </div>
  )
}
