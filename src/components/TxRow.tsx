import type { CustomCategory, Transaction } from '../types'
import {
  domainLabel,
  getCategory,
  paymentLabel,
  resolveCategoryForTransaction,
} from '../lib/categories'
import { hexToRgba } from '../lib/color'
import { dateShortNoWeekday } from '../lib/dates'
import { formatSignedCurrency, txCurrency } from '../lib/currencies'

interface TxRowProps {
  tx: Transaction
  onClick: (tx: Transaction) => void
  /** Muestra la fecha corta en la línea secundaria (para listas sin encabezados de fecha). */
  showDate?: boolean
  /** Oculta la fecha y el método (lista compacta de últimos movimientos). */
  compact?: boolean
  showChevron?: boolean
  customCategories?: CustomCategory[]
}

function describeTx(
  tx: Transaction,
  customCategories: CustomCategory[] = [],
  compact = false,
): { title: string; meta: string } {
  const category = resolveCategoryForTransaction(tx, customCategories)
  const title = tx.description.trim() || category.label
  const parts: string[] = []
  const hasDescription = tx.description.trim().length > 0
  const isUberIncome = tx.type === 'income' && tx.source === 'uber'
  // En ingresos de Uber, el título ya dice "Uber" si no hay descripción:
  // evitar duplicarlo y dar prioridad a viajes, método y fecha.
  if (hasDescription && !isUberIncome) parts.push(category.label)
  if (tx.type === 'income') {
    if (isUberIncome) {
      if (hasDescription) parts.push('Uber')
    } else if (!hasDescription) {
      parts.push(domainLabel(tx))
    }
  } else if (!hasDescription || compact) {
    parts.push(tx.scope === 'work' ? 'Trabajo' : 'Personal')
  }
  if (compact) {
    parts.push(dateShortNoWeekday(tx.date))
  } else {
    parts.push(paymentLabel(tx.paymentMethod))
  }
  return { title, meta: parts.join(' · ') }
}

/** Fila reutilizable para movimientos (dashboard y lista completa). */
export function TxRow({
  tx,
  onClick,
  showDate = false,
  compact = false,
  showChevron = false,
  customCategories = [],
}: TxRowProps) {
  const category = getCategory(tx.category, customCategories)
  const Icon = category.icon
  const described = describeTx(tx, customCategories, compact)
  const meta = showDate && !compact
    ? `${described.meta} · ${dateShortNoWeekday(tx.date)}`
    : described.meta

  return (
    <button type="button" className="tx-row" onClick={() => onClick(tx)}>
      <span
        className="tx-icon"
        style={{
          backgroundColor: hexToRgba(category.color, 0.12),
          color: category.color,
        }}
        aria-hidden="true"
      >
        <Icon size={19} strokeWidth={2.2} />
      </span>
      <span className="tx-main">
        <span className="tx-title">{described.title}</span>
        <span className="tx-meta">{meta}</span>
      </span>
      <span className={`tx-amount tx-amount-${tx.type}`}>
        {formatSignedCurrency(tx.amount, tx.type, txCurrency(tx))}
      </span>
      {showChevron ? (
        <span className="tx-chevron" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M9 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      ) : null}
    </button>
  )
}
