import { useId, useState } from 'react'
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
} from 'lucide-react'
import {
  MONTHS,
  MONTHS_SHORT,
  addMonths,
  currentMonthKey,
  makeMonthKey,
  monthLabelCapitalized,
  monthParts,
} from '../lib/dates'
import type { CurrencyCode } from '../types'
import { CURRENCY_CODES } from '../lib/currencies'
import { Sheet } from './Sheet'

interface MonthNavProps {
  month: string
  onChange: (month: string) => void
  onOpenPicker: () => void
}

export function MonthNav({ month, onChange, onOpenPicker }: MonthNavProps) {
  return (
    <div className="month-nav" role="group" aria-label="Navegación por mes">
      <button
        type="button"
        className="month-arrow"
        onClick={() => onChange(addMonths(month, -1))}
        aria-label="Mes anterior"
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="month-label-btn"
        onClick={onOpenPicker}
        aria-label={`Cambiar mes. Mes seleccionado: ${monthLabelCapitalized(month)}`}
      >
        <CalendarDays size={15} aria-hidden="true" />
        <span>{monthLabelCapitalized(month)}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="month-arrow"
        onClick={() => onChange(addMonths(month, 1))}
        aria-label="Mes siguiente"
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  )
}

interface MonthToolbarProps {
  month: string
  onChange: (month: string) => void
  onOpenPicker: () => void
  /** Texto opcional a la derecha (ej. cantidad de movimientos). */
  aside?: string
  currency?: CurrencyCode
  onCurrencyChange?: (currency: CurrencyCode) => void
}

export function MonthToolbar({
  month,
  onChange,
  onOpenPicker,
  aside,
  currency,
  onCurrencyChange,
}: MonthToolbarProps) {
  const isCurrent = month === currentMonthKey()
  return (
    <div className="month-toolbar">
      <MonthNav month={month} onChange={onChange} onOpenPicker={onOpenPicker} />
      <div className="month-toolbar-right">
        {currency && onCurrencyChange ? (
          <label className="currency-inline">
            <span className="sr-only">Moneda de las finanzas</span>
            <select
              value={currency}
              onChange={(event) => onCurrencyChange(event.target.value as CurrencyCode)}
              aria-label="Moneda de las finanzas"
              title="Moneda de las finanzas"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            <ChevronDown size={13} className="currency-inline-caret" aria-hidden="true" />
          </label>
        ) : null}
        {aside ? <span className="month-aside">{aside}</span> : null}
        {!isCurrent ? (
          <button
            type="button"
            className="today-btn"
            onClick={() => onChange(currentMonthKey())}
          >
            <RotateCcw size={13} aria-hidden="true" />
            Mes actual
          </button>
        ) : null}
      </div>
    </div>
  )
}

interface MonthPickerProps {
  month: string
  onSelect: (month: string) => void
  onClose: () => void
}

export function MonthPicker({ month, onSelect, onClose }: MonthPickerProps) {
  const titleId = useId()
  const selected = monthParts(month)
  const current = monthParts(currentMonthKey())
  const [year, setYear] = useState(selected.year)

  return (
    <Sheet
      onClose={onClose}
      labelledBy={titleId}
      variant="dialog"
      className="month-picker-sheet"
    >
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Periodo</p>
          <h2 id={titleId} className="sheet-title">
            Elige un mes
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="sheet-body month-picker-body">
        <div className="year-switch">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setYear((y) => y - 1)}
            aria-label="Año anterior"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <strong aria-live="polite">{year}</strong>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setYear((y) => y + 1)}
            aria-label="Año siguiente"
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="month-grid" role="group" aria-label={`Meses de ${year}`}>
          {MONTHS_SHORT.map((shortName, index) => {
            const monthNumber = index + 1
            const key = makeMonthKey(year, monthNumber)
            const isSelected = key === month
            const isCurrent = key === `${current.year}-${String(current.month).padStart(2, '0')}`
            return (
              <button
                key={key}
                type="button"
                className={`month-option ${isSelected ? 'is-selected' : ''} ${
                  isCurrent ? 'is-current' : ''
                }`.trim()}
                onClick={() => onSelect(key)}
                aria-pressed={isSelected}
                aria-label={`${MONTHS[index]} de ${year}${isCurrent ? ' (mes actual)' : ''}`}
              >
                <span className="month-option-short">{shortName}</span>
                {isCurrent ? <span className="month-option-dot" aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={() => onSelect(currentMonthKey())}
        >
          <RotateCcw size={16} aria-hidden="true" />
          Ir al mes actual
        </button>
      </div>
    </Sheet>
  )
}
