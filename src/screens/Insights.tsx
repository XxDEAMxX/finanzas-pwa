import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bike,
  Coins,
  Flag,
  Plus,
  ReceiptText,
  Target,
  Wallet,
} from 'lucide-react'
import type {
  CurrencyCode,
  CurrencyFilter,
  Settings,
  Transaction,
} from '../types'
import {
  categoryTotals,
  donutItems,
  getMonthTransactions,
  summarize,
  summarizeMonth,
  trendSeries,
} from '../lib/calc'
import {
  addMonths,
  monthLabel,
  monthShortYear,
} from '../lib/dates'
import {
  conversionNote,
  convertCurrency,
  formatCompactCurrency,
  formatCurrency,
  transactionsForView,
} from '../lib/currencies'
import { formatNumber, formatPercent, percentChange } from '../lib/format'
import { computeBudgetSummary } from '../lib/budget'
import { hexToRgba } from '../lib/color'
import { DonutChart } from '../components/DonutChart'
import { MonthToolbar } from '../components/MonthNav'
import { TrendChart, TrendLegend } from '../components/TrendChart'

interface InsightsProps {
  transactions: Transaction[]
  settings: Settings
  month: string
  filterCurrency: CurrencyFilter
  displayCurrency: CurrencyCode
  onFilterCurrencyChange: (currency: CurrencyFilter) => void
  onDisplayCurrencyChange: (currency: CurrencyCode) => void
  onMonthChange: (month: string) => void
  onOpenMonthPicker: () => void
  onOpenQuickAdd: () => void
  onOpenSettings: () => void
}

function DeltaNote({
  current,
  previous,
  previousLabel,
  goodWhenUp = true,
}: {
  current: number
  previous: number
  previousLabel: string
  goodWhenUp?: boolean
}) {
  const delta = percentChange(current, previous)
  if (delta === null) {
    return <span className="kpi-foot-muted">—</span>
  }
  if (Math.abs(delta) < 0.05) {
    return <span className="kpi-foot-muted">= {previousLabel}</span>
  }
  const up = delta > 0
  const good = goodWhenUp ? delta > 0 : delta < 0
  return (
    <span className={`kpi-delta ${good ? 'is-good' : 'is-bad'}`}>
      <ArrowUpRight
        size={13}
        aria-hidden="true"
        style={{ transform: up ? undefined : 'rotate(90deg)' }}
      />
      {formatPercent(Math.abs(delta), Math.abs(delta) < 10 ? 1 : 0)}
      <span className="kpi-delta-label"> vs. {previousLabel}</span>
    </span>
  )
}

function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
  children,
}: {
  label: string
  value: string
  icon: LucideIcon
  tone: 'income' | 'expense' | 'balance' | 'saving'
  children?: ReactNode
}) {
  return (
    <article className={`kpi-card kpi-${tone}`}>
      <div className="kpi-head">
        <span className="kpi-icon" aria-hidden="true">
          <Icon size={16} strokeWidth={2.3} />
        </span>
        <span className="kpi-label">{label}</span>
      </div>
      <strong className="kpi-value">{value}</strong>
      {children ? <div className="kpi-foot">{children}</div> : null}
    </article>
  )
}

export function Insights({
  transactions,
  settings,
  month,
  filterCurrency,
  displayCurrency,
  onFilterCurrencyChange,
  onDisplayCurrencyChange,
  onMonthChange,
  onOpenMonthPicker,
  onOpenQuickAdd,
  onOpenSettings,
}: InsightsProps) {
  const currency = displayCurrency
  const rates = settings.exchangeRates
  const viewTxs = transactionsForView(transactions, filterCurrency, currency, rates)
  const monthTx = getMonthTransactions(viewTxs, month)
  const summary = summarize(monthTx, month)
  const previousMonth = addMonths(month, -1)
  const previous = summarizeMonth(viewTxs, previousMonth)
  const previousLabel = monthShortYear(previousMonth)
  const customCategories = settings.customCategories ?? []
  const expenseTotals = categoryTotals(monthTx, 'expense', customCategories)
  const expenseDonut = donutItems(expenseTotals, 6)
  const series = trendSeries(viewTxs, month, 6)
  const note = conversionNote(filterCurrency, currency)
  const hasTrendData = series.some((m) => m.income > 0 || m.expenses > 0)
  const hasUberData =
    summary.uberIncome > 0 || summary.uberTrips > 0 || summary.workExpenses > 0
  const marginPct =
    summary.uberIncome > 0 ? (summary.uberRealProfit / summary.uberIncome) * 100 : 0
  const uberIncomePct = summary.income > 0 ? (summary.uberIncome / summary.income) * 100 : 0
  const otherIncomePct = summary.income > 0 ? (summary.otherIncome / summary.income) * 100 : 0
  const monthHasData = monthTx.length > 0
  // Presupuesto y meta se guardan en COP y se convierten a la moneda de vista.
  const budgetSummary = computeBudgetSummary(settings, monthTx, currency, summary.income)
  const hasBudget = budgetSummary.budget !== null && budgetSummary.budget > 0
  const hasFixed = budgetSummary.fixed.length > 0
  const uberGoal =
    settings.uberGoal && settings.uberGoal > 0
      ? convertCurrency(settings.uberGoal, 'COP', currency, rates)
      : null
  const goalPct = uberGoal && uberGoal > 0 ? (summary.uberIncome / uberGoal) * 100 : 0

  const trendCard = hasTrendData ? (
    <section className="card trend-card" aria-labelledby="trend-title">
      <div className="card-head trend-head">
        <div>
          <h2 id="trend-title" className="card-title">
            Ingresos vs. gastos
          </h2>
          <p className="card-sub">Últimos 6 meses</p>
        </div>
        <TrendLegend />
      </div>
      <TrendChart series={series} currency={currency} />
    </section>
  ) : null

  const budgetCard =
    monthHasData && (hasBudget || hasFixed) ? (
      <section className="card insights-budget" aria-labelledby="ins-budget-title">
        <div className="insights-budget-head">
          <h2 id="ins-budget-title" className="card-title">
            <span className="title-icon">
              <Target size={17} aria-hidden="true" />
            </span>
            Presupuesto mensual
          </h2>
          <div className="insights-budget-actions">
            {hasBudget ? (
              <span
                className={`status-pill ${
                  budgetSummary.budgetPct > 100
                    ? 'is-danger'
                    : budgetSummary.budgetPct >= 80
                      ? 'is-warn'
                      : 'is-ok'
                }`}
              >
                {formatPercent(budgetSummary.budgetPct, 0)}
              </span>
            ) : null}
            <button type="button" className="text-btn" onClick={onOpenSettings}>
              Configurar
            </button>
          </div>
        </div>

        <div className="insights-budget-body">
          {hasBudget ? (
            <>
              <div className="budget-numbers">
                <strong>{formatCurrency(budgetSummary.spent, currency)}</strong>
                <span>de {formatCurrency(budgetSummary.budget ?? 0, currency)}</span>
              </div>
              <div
                className="progress progress-lg"
                role="progressbar"
                aria-label="Avance del presupuesto mensual de gastos"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(
                  Math.min(100, Math.max(0, budgetSummary.budgetPct)),
                )}
              >
                <span
                  className={
                    budgetSummary.budgetPct > 100
                      ? 'fill-danger'
                      : budgetSummary.budgetPct >= 80
                        ? 'fill-warn'
                        : 'fill-dark'
                  }
                  style={{ width: `${Math.min(100, Math.max(0, budgetSummary.budgetPct))}%` }}
                />
              </div>
              <div className="budget-free-row">
                <span>{budgetSummary.free >= 0 ? 'Libre' : 'Excedido'}</span>
                <strong className={budgetSummary.free < 0 ? 'is-negative' : ''}>
                  {formatCurrency(Math.abs(budgetSummary.free), currency)}
                </strong>
              </div>
            </>
          ) : (
            <div className="budget-no-limit">
              <span>Sin presupuesto definido.</span>
              <button type="button" className="btn btn-soft btn-sm" onClick={onOpenSettings}>
                Definir presupuesto
              </button>
            </div>
          )}

          {hasFixed ? (
            <div className="budget-fixed">
              <div className="budget-fixed-head">
                <span>Gastos fijos</span>
                <strong>
                  {formatCurrency(budgetSummary.fixedPaid, currency)} de{' '}
                  {formatCurrency(budgetSummary.fixedPlanned, currency)}
                </strong>
              </div>
              <div
                className="progress"
                role="progressbar"
                aria-label="Avance de los gastos fijos del mes"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(Math.min(100, Math.max(0, budgetSummary.fixedPct)))}
              >
                <span
                  className={budgetSummary.fixedPct >= 100 ? 'fill-success' : 'fill-lime'}
                  style={{ width: `${Math.min(100, Math.max(0, budgetSummary.fixedPct))}%` }}
                />
              </div>
              <ul className="fixed-progress-list">
                {budgetSummary.fixed.map((item) => {
                  const Icon = item.icon
                  return (
                    <li key={item.id} className="fixed-progress-item">
                      <span
                        className="fixed-progress-icon"
                        style={{
                          backgroundColor: hexToRgba(item.color, 0.14),
                          color: item.color,
                        }}
                        aria-hidden="true"
                      >
                        <Icon size={15} strokeWidth={2.2} />
                      </span>
                      <div className="fixed-progress-main">
                        <div className="fixed-progress-top">
                          <strong>{item.label}</strong>
                          <span className={`fixed-status is-${item.status}`}>
                            {item.status === 'paid'
                              ? 'Pagado'
                              : item.status === 'partial'
                                ? 'Parcial'
                                : 'Pendiente'}
                          </span>
                        </div>
                        <div className="progress fixed-progress-bar">
                          <span
                            className={item.status === 'paid' ? 'fill-success' : 'fill-lime'}
                            style={{ width: `${Math.min(100, Math.max(0, item.pct))}%` }}
                          />
                        </div>
                        <div className="fixed-progress-amounts">
                          <span>
                            {formatCurrency(item.paid, currency)} de{' '}
                            {formatCurrency(item.planned, currency)}
                          </span>
                          <strong>
                            {item.remaining > 0
                              ? `Faltan ${formatCurrency(item.remaining, currency)}`
                              : 'Completo'}
                          </strong>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="budget-fixed-foot">
                <span>Falta por pagar</span>
                <strong>{formatCurrency(budgetSummary.fixedRemaining, currency)}</strong>
              </div>
            </div>
          ) : (
            <div className="budget-fixed-empty">
              <span>Sin gastos fijos.</span>
              <button type="button" className="btn btn-soft btn-sm" onClick={onOpenSettings}>
                Agregar gasto fijo
              </button>
            </div>
          )}

          <div className="budget-breakdown">
            <div>
              <span>Gastos fijos pagados</span>
              <strong>{formatCurrency(budgetSummary.fixedPaid, currency)}</strong>
            </div>
            <div>
              <span>Otros gastos</span>
              <strong>{formatCurrency(budgetSummary.otherExpenses, currency)}</strong>
            </div>
            <div>
              <span>Total gastado</span>
              <strong>{formatCurrency(budgetSummary.spent, currency)}</strong>
            </div>
            <div>
              <span>{budgetSummary.freeLabel}</span>
              <strong className={budgetSummary.free < 0 ? 'is-negative' : ''}>
                {formatCurrency(budgetSummary.free, currency)}
              </strong>
            </div>
          </div>
        </div>
      </section>
    ) : monthHasData ? (
      <section
        className="card insights-budget insights-budget-empty"
        aria-labelledby="ins-budget-empty-title"
      >
        <div className="insights-budget-head">
          <h2 id="ins-budget-empty-title" className="card-title">
            <span className="title-icon">
              <Target size={17} aria-hidden="true" />
            </span>
            Presupuesto mensual
          </h2>
        </div>
        <div className="insights-budget-body">
          <p className="budget-note">Sin presupuesto definido.</p>
          <button type="button" className="btn btn-soft btn-sm" onClick={onOpenSettings}>
            Definir presupuesto
          </button>
        </div>
      </section>
    ) : null

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1 className="page-title">Tus números en detalle</h1>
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

      {!monthHasData ? (
        <>
          <section className="card empty-state" aria-labelledby="insights-empty-title">
            <span className="empty-state-icon" aria-hidden="true">
              <ReceiptText size={28} />
            </span>
            <h2 id="insights-empty-title">Sin datos en {monthLabel(month)}</h2>
            <p>Registra ingresos y gastos para ver tu análisis.</p>
            <div className="empty-state-actions">
              <button type="button" className="btn btn-primary" onClick={onOpenQuickAdd}>
                <Plus size={18} aria-hidden="true" />
                Registrar movimiento
              </button>
            </div>
          </section>
          {trendCard}
        </>
      ) : (
        <>
          <div className="kpi-grid" aria-label="Indicadores del mes">
            <KpiCard label="Ingresos" value={formatCurrency(summary.income, currency)} icon={ArrowDownLeft} tone="income">
              <DeltaNote
                current={summary.income}
                previous={previous.income}
                previousLabel={previousLabel}
                goodWhenUp
              />
            </KpiCard>
            <KpiCard label="Gastos" value={formatCurrency(summary.expenses, currency)} icon={ArrowUpRight} tone="expense">
              <DeltaNote
                current={summary.expenses}
                previous={previous.expenses}
                previousLabel={previousLabel}
                goodWhenUp={false}
              />
            </KpiCard>
            <KpiCard label="Balance neto" value={formatCurrency(summary.balance, currency)} icon={Wallet} tone="balance">
              <DeltaNote
                current={summary.balance}
                previous={previous.balance}
                previousLabel={previousLabel}
                goodWhenUp
              />
            </KpiCard>
            <KpiCard
              label="Tasa de ahorro"
              value={summary.income > 0 ? formatPercent(summary.savingsRate, 0) : '—'}
              icon={Coins}
              tone="saving"
            />
          </div>

          {trendCard}
          {budgetCard}

          <div className="insights-grid">
            <section className="card cats-card area-ins-cats" aria-labelledby="ins-cats-title">
              <div className="card-head">
                <div>
                  <h2 id="ins-cats-title" className="card-title">
                    Gastos por categoría
                  </h2>

                </div>
              </div>
              {expenseDonut.length === 0 ? (
                <div className="empty-inline">
                  <span className="empty-inline-icon" aria-hidden="true">
                    <ReceiptText size={22} />
                  </span>
                  <p>No registraste gastos en {monthLabel(month)}.</p>
                  <button type="button" className="btn btn-soft btn-sm" onClick={onOpenQuickAdd}>
                    Agregar gasto
                  </button>
                </div>
              ) : (
                <div className="cats-body cats-body-insights">
                  <DonutChart
                    items={expenseDonut}
                    size={126}
                    thickness={16}
                    centerValue={formatCompactCurrency(summary.expenses, currency)}
                    centerLabel="Gastos"
                    ariaLabel={`Distribución de gastos de ${monthLabel(month)}: ${expenseDonut
                      .map((d) => `${d.label} ${formatPercent(d.pct, 0)}`)
                      .join(', ')}`}
                  />
                  <ul className="cat-list">
                    {expenseDonut.map((item) => (
                      <li key={item.id} className="cat-item">
                        <span
                          className="cat-dot"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="cat-name">{item.label}</span>
                        <span className="cat-pct">{formatPercent(item.pct, 0)}</span>
                        <span className="cat-amount">{formatCurrency(item.total, currency)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {expenseDonut.length > 0 ? (
                <div className="cats-foot">
                  <span>Total gastos del mes</span>
                  <strong>{formatCurrency(summary.expenses, currency)}</strong>
                </div>
              ) : null}
            </section>

            <section className="card uber-perf-card area-ins-uber" aria-labelledby="uber-perf-title">
              <div className="card-head">
                <div className="uber-perf-heading">
                  <span className="uber-icon uber-icon-sm" aria-hidden="true">
                    <Bike size={20} strokeWidth={2.3} />
                  </span>
                  <div>
                    <h2 id="uber-perf-title" className="card-title">
                      Rendimiento Uber
                    </h2>
                  </div>
                </div>
              </div>

              {!hasUberData ? (
                <div className="empty-inline">
                  <span className="empty-inline-icon" aria-hidden="true">
                    <Bike size={22} />
                  </span>
                  <p>Sin ingresos de Uber en {monthLabel(month)}.</p>
                  <button type="button" className="btn btn-soft btn-sm" onClick={onOpenQuickAdd}>
                    Registrar Uber
                  </button>
                </div>
              ) : (
                <>
                  <div className="perf-hero">
                    <div>
                      <span className="metric-label">Ganancia real de Uber</span>
                      <strong className={summary.uberRealProfit < 0 ? 'is-negative' : ''}>
                        {formatCurrency(summary.uberRealProfit, currency)}
                      </strong>
                      <p>Ingresos de Uber menos gastos de trabajo</p>
                    </div>
                    {percentChange(summary.uberIncome, previous.uberIncome) !== null ? (
                      <DeltaNote
                        current={summary.uberIncome}
                        previous={previous.uberIncome}
                        previousLabel={previousLabel}
                        goodWhenUp
                      />
                    ) : null}
                  </div>

                  <div className="perf-grid">
                    <div className="perf-item">
                      <span>Ingresos Uber</span>
                      <strong>{formatCurrency(summary.uberIncome, currency)}</strong>
                    </div>
                    <div className="perf-item">
                      <span>Gastos de trabajo</span>
                      <strong>
                        {summary.workExpenses > 0
                          ? `-${formatCurrency(summary.workExpenses, currency)}`
                          : formatCurrency(0, currency)}
                      </strong>
                    </div>
                    <div className="perf-item">
                      <span>
                        <Bike size={13} aria-hidden="true" /> Viajes
                      </span>
                      <strong>{summary.uberTrips > 0 ? formatNumber(summary.uberTrips) : '—'}</strong>
                    </div>
                    <div className="perf-item">
                      <span>
                        <Coins size={13} aria-hidden="true" /> Promedio por viaje
                      </span>
                      <strong>
                        {summary.uberTrips > 0 ? formatCurrency(summary.uberPerTrip, currency) : '—'}
                      </strong>
                    </div>
                  </div>

                  <div className="margin-block">
                    <div className="margin-top">
                      <span>Margen real</span>
                      <strong className={marginPct < 0 ? 'is-negative' : ''}>
                        {summary.uberIncome > 0 ? formatPercent(marginPct, 0) : '—'}
                      </strong>
                    </div>
                    <div
                      className="progress"
                      role="progressbar"
                      aria-label="Margen real de Uber"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(Math.min(100, Math.max(0, marginPct)))}
                    >
                      <span
                        className={marginPct < 0 ? 'fill-danger' : 'fill-lime'}
                        style={{ width: `${Math.min(100, Math.max(0, marginPct))}%` }}
                      />
                    </div>
                  </div>
                </>
              )}

              {uberGoal && uberGoal > 0 ? (
                <div className="goal-block uber-perf-goal">
                  <div className="goal-top">
                    <span>
                      <Flag size={14} aria-hidden="true" /> Meta de ingresos Uber
                    </span>
                    <strong>{formatPercent(goalPct, 0)}</strong>
                  </div>
                  <div
                    className="progress"
                    role="progressbar"
                    aria-label="Avance de la meta mensual de ingresos de Uber"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(Math.min(100, Math.max(0, goalPct)))}
                  >
                    <span
                      className={goalPct >= 100 ? 'fill-success' : 'fill-lime'}
                      style={{ width: `${Math.min(100, Math.max(0, goalPct))}%` }}
                    />
                  </div>
                  <p className="goal-note">
                    {goalPct >= 100
                      ? 'Meta cumplida'
                      : `${formatCurrency(summary.uberIncome, currency)} de ${formatCurrency(uberGoal, currency)}`}
                  </p>
                </div>
              ) : null}
            </section>

            <section className="card income-card area-ins-income" aria-labelledby="income-mix-title">
              <div className="card-head">
                <div>
                  <h2 id="income-mix-title" className="card-title">
                    ¿De dónde vienen tus ingresos?
                  </h2>
                </div>
              </div>
              {summary.income === 0 ? (
                <div className="empty-inline">
                  <span className="empty-inline-icon" aria-hidden="true">
                    <Wallet size={22} />
                  </span>
                  <p>No registraste ingresos en {monthLabel(month)}.</p>
                  <button type="button" className="btn btn-soft btn-sm" onClick={onOpenQuickAdd}>
                    Registrar ingreso
                  </button>
                </div>
              ) : (
                <>
                  <div
                    className="split-bar"
                    role="img"
                    aria-label={`Ingresos: Uber ${formatPercent(
                      uberIncomePct,
                      0,
                    )}, otros ingresos ${formatPercent(otherIncomePct, 0)}`}
                  >
                    {summary.uberIncome > 0 ? (
                      <span
                        className="split-seg seg-uber"
                        style={{ width: `${Math.max(uberIncomePct, 1.5)}%` }}
                      />
                    ) : null}
                    {summary.otherIncome > 0 ? (
                      <span
                        className="split-seg seg-other"
                        style={{ width: `${Math.max(otherIncomePct, 1.5)}%` }}
                      />
                    ) : null}
                  </div>
                  <ul className="income-mix-list">
                    <li>
                      <span className="mix-dot mix-uber" aria-hidden="true" />
                      <div className="mix-main">
                        <strong>Uber</strong>
                        <small>{formatCurrency(summary.uberIncome, currency)}</small>
                      </div>
                      <span className="mix-pct">{formatPercent(uberIncomePct, 0)}</span>
                    </li>
                    <li>
                      <span className="mix-dot mix-other" aria-hidden="true" />
                      <div className="mix-main">
                        <strong>Otros ingresos</strong>
                        <small>{formatCurrency(summary.otherIncome, currency)}</small>
                      </div>
                      <span className="mix-pct">{formatPercent(otherIncomePct, 0)}</span>
                    </li>
                  </ul>
                  <div className="cats-foot">
                    <span>Total ingresos del mes</span>
                    <strong>{formatCurrency(summary.income, currency)}</strong>
                  </div>
                </>
              )}
            </section>
          </div>

        </>
      )}
    </div>
  )
}
