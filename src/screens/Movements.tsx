import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  ReceiptText,
  Search,
  X,
} from 'lucide-react'
import type {
  CurrencyCode,
  CurrencyFilter,
  CustomCategory,
  ExchangeRates,
  Transaction,
} from '../types'
import {
  getMonthTransactions,
  sortTransactionsDesc,
} from '../lib/calc'
import {
  domainLabel,
  paymentLabel,
  resolveCategoryForTransaction,
} from '../lib/categories'
import {
  currentMonthKey,
  dateGroupLabel,
  monthLabel,
  monthLabelCapitalized,
} from '../lib/dates'
import { conversionNote, formatCurrency, transactionsForView } from '../lib/currencies'
import { normalizeText, pluralize } from '../lib/format'
import { MonthToolbar } from '../components/MonthNav'
import { TxRow } from '../components/TxRow'

type Filter = 'all' | 'income' | 'expense'

interface MovementsProps {
  transactions: Transaction[]
  customCategories: CustomCategory[]
  rates: ExchangeRates
  month: string
  filterCurrency: CurrencyFilter
  displayCurrency: CurrencyCode
  onFilterCurrencyChange: (currency: CurrencyFilter) => void
  onDisplayCurrencyChange: (currency: CurrencyCode) => void
  onMonthChange: (month: string) => void
  onOpenMonthPicker: () => void
  onEdit: (tx: Transaction) => void
  onOpenQuickAdd: () => void
}

interface DateGroup {
  date: string
  items: Transaction[]
}

export function Movements({
  transactions,
  customCategories,
  rates: settingsRates,
  month,
  filterCurrency,
  displayCurrency,
  onFilterCurrencyChange,
  onDisplayCurrencyChange,
  onMonthChange,
  onOpenMonthPicker,
  onEdit,
  onOpenQuickAdd,
}: MovementsProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    setFilter('all')
    setQuery('')
  }, [month])

  const viewTxs = useMemo(
    () =>
      transactionsForView(
        transactions,
        filterCurrency,
        displayCurrency,
        settingsRates,
      ),
    [transactions, filterCurrency, displayCurrency, settingsRates],
  )
  const monthTx = useMemo(() => getMonthTransactions(viewTxs, month), [viewTxs, month])
  const note = conversionNote(filterCurrency, displayCurrency)

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    const digits = query.replace(/\D/g, '')
    return monthTx.filter((tx) => {
      if (filter !== 'all' && tx.type !== filter) return false
      if (!q) return true
      const category = resolveCategoryForTransaction(tx, customCategories)
      const haystack = normalizeText(
        [
          category.label,
          tx.description,
          domainLabel(tx),
          paymentLabel(tx.paymentMethod),
          tx.type === 'income' ? 'ingreso' : 'gasto',
        ].join(' '),
      )
      if (haystack.includes(q)) return true
      if (digits && String(tx.amount).includes(digits)) return true
      return false
    })
  }, [monthTx, filter, query, customCategories])

  const sorted = useMemo(() => sortTransactionsDesc(filtered), [filtered])

  const groups = useMemo<DateGroup[]>(() => {
    const map = new Map<string, Transaction[]>()
    for (const tx of sorted) {
      const existing = map.get(tx.date)
      if (existing) existing.push(tx)
      else map.set(tx.date, [tx])
    }
    return Array.from(map.entries()).map(([date, items]) => ({ date, items }))
  }, [sorted])

  const incomeCount = filtered.filter((t) => t.type === 'income').length
  const expenseCount = filtered.filter((t) => t.type === 'expense').length
  const incomeTotal = filtered
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0)
  const expenseTotal = filtered
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0)
  const hasActiveFilters = filter !== 'all' || query.trim() !== ''

  const resetFilters = () => {
    setFilter('all')
    setQuery('')
  }

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Movimientos</p>
          <h1 className="page-title">Tus movimientos</h1>
          <p className="page-sub">
            Revisa, edita y depura cada ingreso y gasto que registres.
          </p>
        </div>
      </header>

      <MonthToolbar
        month={month}
        onChange={onMonthChange}
        onOpenPicker={onOpenMonthPicker}
        filterCurrency={filterCurrency}
        displayCurrency={displayCurrency}
        onFilterCurrencyChange={onFilterCurrencyChange}
        onDisplayCurrencyChange={onDisplayCurrencyChange}
      />
      {note ? <p className="conversion-note">{note}</p> : null}

      {monthTx.length === 0 ? (
        <section className="card empty-state" aria-labelledby="mov-empty-title">
          <span className="empty-state-icon" aria-hidden="true">
            <ReceiptText size={28} />
          </span>
          <h2 id="mov-empty-title">
            Sin movimientos{filterCurrency === 'ALL' ? '' : ` en ${filterCurrency}`} en{' '}
            {monthLabel(month)}
          </h2>
          <p>
            Cuando registres tus ingresos, gastos o viajes de Uber, aparecerán aquí
            agrupados por día.
          </p>
          <div className="empty-state-actions">
            <button type="button" className="btn btn-primary" onClick={onOpenQuickAdd}>
              <Plus size={18} aria-hidden="true" />
              Registrar movimiento
            </button>
            {month !== currentMonthKey() ? (
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => onMonthChange(currentMonthKey())}
              >
                Ir al mes actual
              </button>
            ) : null}
          </div>
        </section>
      ) : (
        <>
          <div className="mov-tools">
            <div className="segmented segmented-filter" role="group" aria-label="Filtrar por tipo">
              {(
                [
                  ['all', 'Todos'],
                  ['income', 'Ingresos'],
                  ['expense', 'Gastos'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`seg-btn ${filter === value ? 'is-active is-dark' : ''}`.trim()}
                  onClick={() => setFilter(value)}
                  aria-pressed={filter === value}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="search-field">
              <Search size={17} className="search-icon" aria-hidden="true" />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                placeholder="Buscar por categoría, nota o monto"
                aria-label="Buscar movimientos"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query ? (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="mov-summary" aria-label="Totales de los movimientos filtrados">
            <div className="mov-sum-item is-income">
              <span className="mov-sum-icon" aria-hidden="true">
                <ArrowDownLeft size={19} />
              </span>
              <div>
                <small>
                  {incomeCount} {pluralize(incomeCount, 'ingreso', 'ingresos')}
                </small>
                <strong>+{formatCurrency(incomeTotal, displayCurrency)}</strong>
              </div>
            </div>
            <div className="mov-sum-item is-expense">
              <span className="mov-sum-icon" aria-hidden="true">
                <ArrowUpRight size={19} />
              </span>
              <div>
                <small>
                  {expenseCount} {pluralize(expenseCount, 'gasto', 'gastos')}
                </small>
                <strong>-{formatCurrency(expenseTotal, displayCurrency)}</strong>
              </div>
            </div>
          </div>

          {groups.length === 0 ? (
            <section className="card empty-state empty-state-compact" aria-labelledby="mov-no-results">
              <span className="empty-state-icon" aria-hidden="true">
                <Search size={26} />
              </span>
              <h2 id="mov-no-results">No encontramos movimientos</h2>
              <p>Prueba con otra búsqueda o cambia el filtro para ver todos tus movimientos.</p>
              <button type="button" className="btn btn-soft" onClick={resetFilters}>
                Limpiar filtros
              </button>
            </section>
          ) : (
            <div className="mov-list">
              {groups.map((group) => {
                const dayNet = group.items.reduce(
                  (sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount),
                  0,
                )
                const dayCount = group.items.length
                return (
                  <section key={group.date} className="card mov-group" aria-label={dateGroupLabel(group.date)}>
                    <div className="mov-group-head">
                      <div className="mov-group-date">
                        <h2>{dateGroupLabel(group.date)}</h2>
                        <span>{monthLabelCapitalized(group.date.slice(0, 7))}</span>
                      </div>
                      <div className="mov-group-right">
                        <span className="mov-group-count">
                          {dayCount} {pluralize(dayCount, 'movimiento', 'movimientos')}
                        </span>
                        <span
                          className={`mov-group-net ${
                            dayNet > 0 ? 'is-income' : dayNet < 0 ? 'is-expense' : ''
                          }`.trim()}
                        >
                          {dayNet > 0
                            ? `+${formatCurrency(dayNet, displayCurrency)}`
                            : dayNet < 0
                              ? `-${formatCurrency(-dayNet, displayCurrency)}`
                              : formatCurrency(0, displayCurrency)}
                        </span>
                      </div>
                    </div>
                    <div className="tx-list">
                      {group.items.map((tx) => (
                        <TxRow
                          key={tx.id}
                          tx={tx}
                          onClick={onEdit}
                          showChevron
                          customCategories={customCategories}
                        />
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
          )}

          {hasActiveFilters && groups.length > 0 ? (
            <p className="mov-filter-note">
              Mostrando {filtered.length} de {monthTx.length}{' '}
              {pluralize(monthTx.length, 'movimiento', 'movimientos')} de {monthLabel(month)}.
            </p>
          ) : null}
        </>
      )}
    </div>
  )
}
