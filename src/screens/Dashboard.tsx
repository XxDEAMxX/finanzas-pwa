import { ArrowRight, ReceiptText, TrendingDown, Wallet } from 'lucide-react'
import type {
  CurrencyCode,
  CurrencyFilter,
  QuickAddKind,
  Settings,
  Tab,
  Transaction,
} from '../types'
import {
  categoryTotals,
  getMonthTransactions,
  sortTransactionsDesc,
  summarize,
} from '../lib/calc'
import { monthLabel, monthLabelCapitalized } from '../lib/dates'
import { conversionNote, formatCurrency, transactionsForView } from '../lib/currencies'
import { accountBalances, accountTotals } from '../lib/accounts'
import { formatPercent, pluralize } from '../lib/format'
import { MonthToolbar } from '../components/MonthNav'
import { TxRow } from '../components/TxRow'

interface DashboardProps {
  transactions: Transaction[]
  settings: Settings
  month: string
  filterCurrency: CurrencyFilter
  displayCurrency: CurrencyCode
  onFilterCurrencyChange: (currency: CurrencyFilter) => void
  onDisplayCurrencyChange: (currency: CurrencyCode) => void
  onMonthChange: (month: string) => void
  onOpenMonthPicker: () => void
  onQuickAdd: (kind: QuickAddKind) => void
  onEdit: (tx: Transaction) => void
  onNavigate: (tab: Tab) => void
}

function greetingForNow(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

export function Dashboard({
  transactions,
  settings,
  month,
  filterCurrency,
  displayCurrency,
  onFilterCurrencyChange,
  onDisplayCurrencyChange,
  onMonthChange,
  onOpenMonthPicker,
  onQuickAdd,
  onEdit,
  onNavigate,
}: DashboardProps) {
  const firstName = settings.userName.trim().split(/\s+/)[0] ?? ''
  const greeting = greetingForNow()
  const title = firstName ? `${greeting}, ${firstName}` : greeting
  const allEmpty = transactions.length === 0

  const viewTxs = transactionsForView(
    transactions,
    filterCurrency,
    displayCurrency,
    settings.exchangeRates,
  )
  const monthTx = getMonthTransactions(viewTxs, month)
  const summary = summarize(monthTx, month)
  const note = conversionNote(filterCurrency, displayCurrency)
  const moneyTotals = accountTotals(
    accountBalances(
      transactions,
      settings.accountTransfers,
      settings.accountAdjustments,
    ),
    displayCurrency,
    settings.exchangeRates,
  )
  const recent = sortTransactionsDesc(monthTx).slice(0, 6)
  const expenseTotals = categoryTotals(monthTx, 'expense', settings.customCategories)
  const balanceClass =
    summary.balance > 0 ? 'is-positive' : summary.balance < 0 ? 'is-negative' : ''

  return (
    <div className="screen home-screen">
      <header className="page-head">
        <div>
          <h1 className="page-title">{title}</h1>
        </div>
      </header>

      <div className={`home-grid ${allEmpty ? 'home-grid-empty' : ''}`.trim()}>
        <div className="quick-row home-quick area-quick" aria-label="Registro rápido">
          <button
            type="button"
            className="quick-btn"
            onClick={() => onQuickAdd('income')}
            aria-label="Registrar ingreso"
          >
            <span className="q-ico q-income" aria-hidden="true">
              <Wallet size={21} strokeWidth={2.3} />
            </span>
            <span className="q-text">
              <strong>Ingreso</strong>
            </span>
          </button>
          <button
            type="button"
            className="quick-btn"
            onClick={() => onQuickAdd('expense')}
            aria-label="Registrar gasto"
          >
            <span className="q-ico q-expense" aria-hidden="true">
              <TrendingDown size={21} strokeWidth={2.3} />
            </span>
            <span className="q-text">
              <strong>Gasto</strong>
            </span>
          </button>
        </div>

        {allEmpty ? (
          <section
            className="welcome-card welcome-compact area-welcome"
            aria-labelledby="welcome-title"
          >
            <svg
              className="welcome-route"
              viewBox="0 0 520 420"
              fill="none"
              aria-hidden="true"
            >
              <path
                className="route-line"
                d="M-30 340C120 340 160 210 270 220C380 230 370 90 560 60"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="10 16"
                opacity="0.55"
              />
              <circle className="route-dot" cx="270" cy="220" r="10" opacity="0.9" />
              <circle className="route-ring" cx="270" cy="220" r="22" strokeWidth="2" opacity="0.3" />
              <circle cx="455" cy="86" r="6" fill="#FFFFFF" opacity="0.75" />
              <circle cx="455" cy="86" r="18" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.22" />
              <path
                className="route-flag"
                d="M363 330l22-42 22 42-22 12z"
                strokeWidth="2.5"
                strokeLinejoin="round"
                opacity="0.32"
              />
            </svg>
            <div className="welcome-content">
              <h2 id="welcome-title" className="welcome-title">
                Tus finanzas,
                <br />
                en orden.
              </h2>
            </div>
          </section>
        ) : (
          <>
            <div className="area-home-month">
              <MonthToolbar
                month={month}
                onChange={onMonthChange}
                onOpenPicker={onOpenMonthPicker}
                aside={`${summary.count} ${pluralize(summary.count, 'movimiento', 'movimientos')}`}
                filterCurrency={filterCurrency}
                displayCurrency={displayCurrency}
                onFilterCurrencyChange={onFilterCurrencyChange}
                onDisplayCurrencyChange={onDisplayCurrencyChange}
              />
              {note ? <p className="conversion-note">{note}</p> : null}
            </div>

            <section className="hero-card hero-compact area-hero" aria-labelledby="hero-title">
              <div className="hero-top">
                <span className="hero-chip" id="hero-title">
                  <Wallet size={14} aria-hidden="true" />
                  Balance del mes
                </span>
                <span className="hero-month">
                  {monthLabelCapitalized(month)} · {displayCurrency}
                </span>
              </div>
              <div className="hero-main">
                <div className={`hero-amount ${balanceClass}`.trim()}>
                  {formatCurrency(summary.balance, displayCurrency)}
                </div>
              </div>
              <div className="hero-stats">
                <div className="hero-stat">
                  <span>
                    <i className="stat-dot income" aria-hidden="true" />
                    Ingresos
                  </span>
                  <strong>+{formatCurrency(summary.income, displayCurrency)}</strong>
                </div>
                <div className="hero-stat">
                  <span>
                    <i className="stat-dot expense" aria-hidden="true" />
                    Gastos
                  </span>
                  <strong>-{formatCurrency(summary.expenses, displayCurrency)}</strong>
                </div>
                <div className="hero-stat">
                  <span>
                    <i className="stat-dot saving" aria-hidden="true" />
                    Ahorro
                  </span>
                  <strong>
                    {summary.income > 0 ? formatPercent(summary.savingsRate, 0) : '—'}
                  </strong>
                </div>
              </div>
            </section>

            <section className="card home-money-card area-money" aria-labelledby="home-money-title">
              <div className="card-head">
                <div>
                  <h2 id="home-money-title" className="card-title">
                    <span className="title-icon">
                      <Wallet size={17} aria-hidden="true" />
                    </span>
                    Dinero total
                  </h2>

                </div>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => onNavigate('accounts')}
                >
                  Ver cuentas
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
              <div className="home-money-total">
                {formatCurrency(moneyTotals.totalDisplay, displayCurrency)}
              </div>
              <div className="home-money-split">
                <span>
                  En físico:{' '}
                  <strong>{formatCurrency(moneyTotals.cashDisplay, displayCurrency)}</strong>
                </span>
                <span>
                  En cuentas:{' '}
                  <strong>{formatCurrency(moneyTotals.accountsDisplay, displayCurrency)}</strong>
                </span>
              </div>
            </section>

            <section className="card home-expenses-card area-expenses" aria-labelledby="home-expenses-title">
              <div className="card-head">
                <div>
                  <h2 id="home-expenses-title" className="card-title">
                    <span className="title-icon">
                      <TrendingDown size={17} aria-hidden="true" />
                    </span>
                    Gastos del mes
                  </h2>
                </div>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => onNavigate('insights')}
                >
                  Ver análisis
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
              {expenseTotals.length === 0 ? (
                <p className="home-expenses-empty">Sin gastos este mes.</p>
              ) : (
                <>
                  <ul className="cat-list">
                    {expenseTotals.slice(0, 4).map((item) => (
                      <li key={item.category.id} className="cat-item">
                        <span
                          className="cat-dot"
                          style={{ backgroundColor: item.category.color }}
                          aria-hidden="true"
                        />
                        <span className="cat-name">{item.category.label}</span>
                        <span className="cat-amount">
                          {formatCurrency(item.total, displayCurrency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="cats-foot">
                    <span>Total gastos</span>
                    <strong>{formatCurrency(summary.expenses, displayCurrency)}</strong>
                  </div>
                </>
              )}
            </section>

            <section className="card recent-card area-recent" aria-labelledby="recent-title">
              <div className="card-head">
                <div>
                  <h2 id="recent-title" className="card-title">
                    Últimos movimientos
                  </h2>
                  <p className="card-sub">{monthLabelCapitalized(month)}</p>
                </div>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => onNavigate('movements')}
                >
                  Ver todos
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
              {recent.length === 0 ? (
                <div className="empty-inline">
                  <span className="empty-inline-icon" aria-hidden="true">
                    <ReceiptText size={22} />
                  </span>
                  <p>
                    No hay movimientos{filterCurrency === 'ALL' ? '' : ` en ${filterCurrency}`} en {monthLabel(month)}.
                  </p>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onQuickAdd('expense')}
                  >
                    Agregar gasto
                  </button>
                </div>
              ) : (
                <div className="tx-list tx-list-dashboard">
                  {recent.map((tx) => (
                    <TxRow
                      key={tx.id}
                      tx={tx}
                      onClick={onEdit}
                      compact
                      showChevron
                      customCategories={settings.customCategories}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
