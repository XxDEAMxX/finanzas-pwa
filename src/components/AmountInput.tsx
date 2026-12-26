import { useRef, type RefObject } from 'react'

interface AmountInputProps {
  value: string
  onChange: (raw: string) => void
  ariaLabel?: string
  id?: string
  inputRef?: RefObject<HTMLInputElement | null>
  compact?: boolean
  invalid?: boolean
  placeholder?: string
  maxLength?: number
  dataAutofocus?: boolean
  /** 0 para pesos enteros (COP); 2 para dólares con centavos (USD/CAD). */
  decimals?: 0 | 2
  /** Símbolo visible antes del monto ($ / US$ / CA$). */
  symbol?: string
}

function formatIntegerDisplay(raw: string): string {
  if (!raw) return ''
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(
    Number(raw.replace(/\D/g, '') || '0'),
  )
}

/** Limpia lo escrito en modo decimal y devuelve "1234,56" (coma decimal). */
function sanitizeDecimalInput(input: string): string {
  let cleaned = input.replace(/\./g, ',').replace(/[^\d,]/g, '')
  const firstComma = cleaned.indexOf(',')
  let intPart: string
  let decPart: string | null = null
  if (firstComma === -1) {
    intPart = cleaned
  } else {
    intPart = cleaned.slice(0, firstComma)
    decPart = cleaned.slice(firstComma + 1).replace(/,/g, '').slice(0, 2)
  }
  intPart = intPart.replace(/^0+(?=\d)/, '').slice(0, 9)
  if (decPart === null) return intPart
  return `${intPart || '0'},${decPart}`
}

/**
 * Campo de monto. En COP muestra separadores de miles mientras se escribe;
 * en USD/CAD admite centavos (coma decimal) y usa teclado decimal en iPhone.
 */
export function AmountInput({
  value,
  onChange,
  ariaLabel,
  id,
  inputRef,
  compact = false,
  invalid = false,
  placeholder,
  maxLength = 10,
  dataAutofocus = false,
  decimals = 0,
  symbol = '$',
}: AmountInputProps) {
  const innerRef = useRef<HTMLInputElement | null>(null)
  const isDecimal = decimals === 2
  // En COP se agrupan miles mientras se escribe; en USD/CAD se muestra el
  // valor tal cual (coma decimal) para no mover el cursor al enfocar.
  const display = isDecimal ? value : formatIntegerDisplay(value)

  const assignRef = (el: HTMLInputElement | null) => {
    innerRef.current = el
    if (inputRef) inputRef.current = el
  }

  const moveCaretToEnd = () => {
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
  }

  return (
    <div
      className={`amount-input ${compact ? 'amount-input-compact' : 'amount-input-large'} ${
        invalid ? 'is-invalid' : ''
      }`.trim()}
    >
      <span className="amount-symbol" aria-hidden="true">
        {symbol}
      </span>
      <input
        ref={assignRef}
        id={id}
        type="text"
        inputMode={isDecimal ? 'decimal' : 'numeric'}
        pattern={isDecimal ? '[0-9.,]*' : '[0-9]*'}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        value={display}
        placeholder={placeholder ?? (isDecimal ? '0,00' : '0')}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        data-autofocus={dataAutofocus ? 'true' : undefined}
        onChange={(event) => {
          const raw = event.target.value
          if (isDecimal) {
            onChange(sanitizeDecimalInput(raw))
          } else {
            const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
            onChange(digits.slice(0, maxLength))
          }
          moveCaretToEnd()
        }}
      />
    </div>
  )
}
