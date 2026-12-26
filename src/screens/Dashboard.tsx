import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  Clock,
  Coins,
  FileSpreadsheet,
  Flag,
  ReceiptText,
  Share,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  TrendingDown,
  Wallet,
  WifiOff,
} from 'lucide-react'
import type { QuickAddKind, Settings, Tab, Transaction } from '../types'
import {
  categoryTotals,
  donutItems,
  getMonthTransactions,
  sortTransactionsDesc,
  summarize,
  summarizeMonth,
} from '../lib/calc'
import { addMonths, monthLabel, monthLabelCapitalized } from '../lib/dates'
import {
  formatCompact,
  formatHours,
  formatMoney,
  formatNumber,
  formatPercent,
  percentChange,
  pluralize,
} from '../lib/format'
import { DonutChart } from '../components/DonutChart'
import { MonthToolbar } from '../components/MonthNav'
import { TxRow } from '../components/TxRow'

interface DashboardProps {
  transactions: Transaction[]
  settings: Settings
  month: string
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

const FEATURES = [
  {
    icon: Bike,
    title: 'Hecho para Uber Moto',
    text: 'Separa tus ingresos Uber de los demás y descubre tu ganancia real.',
  },
  {
    icon: WifiOff,
    title: 'Funciona sin internet',
    text: 'Instálala en tu iPhone y úsala en la calle aunque no tengas señal.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Exporta a Excel',
    text: 'Descarga todas tus cuentas en un .xlsx ordenado y listo para compartir.',
  },
  {
    icon: ShieldCheck,
    title: 'Tus datos son tuyos',
    text: 'Todo se guarda en tu dispositivo. Sin cuentas, sin nube, sin servidores.',
  },
]

export function Dashboard({
  transactions,
  settings,
  month,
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

  const monthTx = getMonthTransactions(transactions, month)
  const summary = summarize(monthTx, month)
  const previous = summarizeMonth(transactions, addMonths(month, -1))
  const expenseTotals = categoryTotals(monthTx, 'expense')
  const donut = donutItems(expenseTotals, 5)
  const recent = sortTransactionsDesc(monthTx).slice(0, 5)
  const uberDelta = percentChange(summary.uberIncome, previous.uberIncome)
  const budget = settings.monthlyBudget
  const budgetPct = budget && budget > 0 ? (summary.expenses / budget) * 100 : 0
  const budgetRemaining = budget ? budget - summary.expenses : 0
  const goal = settings.uberGoal
  const goalPct = goal && goal > 0 ? (summary.uberIncome / goal) * 100 : 0
  const balanceClass =
    summary.balance > 0 ? 'is-positive' : summary.balance < 0 ? 'is-negative' : ''

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">{allEmpty ? 'Bienvenido a Ruta' : 'Resumen general'}</p>
          <h1 className="page-title">{title}</h1>
          <p className="page-sub">
            {allEmpty
              ? 'Empieza a registrar tus ingresos y gastos.'
              : `Así van tus finanzas en ${monthLabel(month)}.`}
          </p>
        </div>
      </header>

      {allEmpty ? (
        <>
          <section className="welcome-card" aria-labelledby="welcome-title">
            <svg
              className="welcome-route"
              viewBox="0 0 520 420"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M-30 340C120 340 160 210 270 220C380 230 370 90 560 60"
                stroke="#C6F432"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="10 16"
                opacity="0.55"
              />
              <circle cx="270" cy="220" r="10" fill="#C6F432" opacity="0.9" />
              <circle cx="270" cy="220" r="22" stroke="#C6F432" strokeWidth="2" opacity="0.3" />
              <circle cx="455" cy="86" r="6" fill="#FFFFFF" opacity="0.75" />
              <circle cx="455" cy="86" r="18" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.22" />
              <path
                d="M363 330l22-42 22 42-22 12z"
                stroke="#C6F432"
                strokeWidth="2.5"
                strokeLinejoin="round"
                opacity="0.32"
              />
            </svg>
            <div className="welcome-content">
              <span className="welcome-pill">
                <Sparkles size={14} aria-hidden="true" />
                Tu copiloto financiero
              </span>
              <h2 id="welcome-title" className="welcome-title">
                Tus finanzas
                <br />
                sobre ruedas.
              </h2>
              <p className="welcome-text">
                Anota lo que ganas en Uber Moto, tus otros ingresos y cada gasto. Ruta
                calcula cuánto te queda de verdad y lo guarda todo en tu iPhone.
              </p>
              <div className="welcome-actions">
                <button
                  type="button"
                  className="btn btn-lime"
                  onClick={() => onQuickAdd('uber')}
                >
                  <Bike size={18} aria-hidden="true" />
                  Registrar Uber Moto
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-light"
                  onClick={() => onQuickAdd('expense')}
                >
                  <TrendingDown size={18} aria-hidden="true" />
                  Agregar gasto
                </button>
                <button
                  type="button"
                  className="btn btn-link-light"
                  onClick={() => onQuickAdd('income')}
                >
                  <Wallet size={16} aria-hidden="true" />
                  Otro ingreso
                </button>
              </div>
            </div>
          </section>

          <div className="feature-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon
              return (
                <article key={feature.title} className="feature-card">
                  <span className="feature-icon" aria-hidden="true">
                    <Icon size={20} strokeWidth={2.2} />
                  </span>
                  <div>
                    <h3>{feature.title}</h3>
                    <p>{feature.text}</p>
                  </div>
                </article>
              )
            })}
          </div>
          <p className="welcome-tip">
            <Share size={14} aria-hidden="true" />
            Consejo: en Safari toca Compartir → “Agregar a inicio” para usarla como app.
          </p>
        </>
      ) : (
        <>
          <MonthToolbar
            month={month}
            onChange={onMonthChange}
            onOpenPicker={onOpenMonthPicker}
            aside={`${summary.count} ${pluralize(summary.count, 'movimiento', 'movimientos')}`}
          />

          <div className="dashboard-grid">
            <section className={`hero-card area-hero`} aria-labelledby="hero-title">
              <svg className="hero-route" viewBox="0 0 300 280" fill="none" aria-hidden="true">
                <path
                  d="M35 265C55 175 135 220 150 150C164 86 226 95 262 26"
                  stroke="#C6F432"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="8 13"
                  opacity="0.4"
                />
                <circle cx="150" cy="150" r="7" fill="#C6F432" opacity="0.85" />
                <circle cx="150" cy="150" r="18" stroke="#C6F432" strokeWidth="1.5" opacity="0.25" />
                <circle cx="262" cy="26" r="5" fill="#FFFFFF" opacity="0.7" />
              </svg>
              <div className="hero-top">
                <span className="hero-chip" id="hero-title">
                  <Wallet size={14} aria-hidden="true" />
                  Balance del mes
                </span>
                <span className="hero-month">{monthLabelCapitalized(month)}</span>
              </div>
              <div className="hero-main">
                <div className={`hero-amount ${balanceClass}`.trim()}>
                  {formatMoney(summary.balance)}
                </div>
                <p className="hero-sub">
                  {summary.count === 0
                    ? 'Aún no tienes movimientos en este mes.'
                    : summary.balance > 0
                      ? 'Te quedó disponible después de todos tus gastos.'
                      : summary.balance === 0
                        ? 'Tus ingresos y gastos están empatados.'
                        : 'Tus gastos superaron tus ingresos este mes.'}
                </p>
              </div>
              <div className="hero-stats">
                <div className="hero-stat">
                  <span>
                    <i className="stat-dot income" aria-hidden="true" />
                    Ingresos
                  </span>
                  <strong>+{formatMoney(summary.income)}</strong>
                </div>
                <div className="hero-stat">
                  <span>
                    <i className="stat-dot expense" aria-hidden="true" />
                    Gastos
                  </span>
                  <strong>-{formatMoney(summary.expenses)}</strong>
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

            <div className="quick-row area-quick" aria-label="Registro rápido">
              <button
                type="button"
                className="quick-btn"
                onClick={() => onQuickAdd('uber')}
                aria-label="Registrar ingreso Uber Moto"
              >
                <span className="q-ico q-uber" aria-hidden="true">
                  <Bike size={20} strokeWidth={2.3} />
                </span>
                <span className="q-text">
                  <strong>Uber Moto</strong>
                  <small>Registrar ingreso</small>
                </span>
              </button>
              <button
                type="button"
                className="quick-btn"
                onClick={() => onQuickAdd('income')}
                aria-label="Registrar otro ingreso"
              >
                <span className="q-ico q-income" aria-hidden="true">
                  <Wallet size={20} strokeWidth={2.3} />
                </span>
                <span className="q-text">
                  <strong>Otro ingreso</strong>
                  <small>Salario, ventas…</small>
                </span>
              </button>
              <button
                type="button"
                className="quick-btn"
                onClick={() => onQuickAdd('expense')}
                aria-label="Registrar gasto"
              >
                <span className="q-ico q-expense" aria-hidden="true">
                  <TrendingDown size={20} strokeWidth={2.3} />
                </span>
                <span className="q-text">
                  <strong>Gasto</strong>
                  <small>Gasolina, comida…</small>
                </span>
              </button>
            </div>

            <section className="card uber-card area-uber" aria-labelledby="uber-title">
              <div className="uber-head">
                <span className="uber-icon" aria-hidden="true">
                  <Bike size={23} strokeWidth={2.3} />
                </span>
                <div className="uber-head-text">
                  <h2 id="uber-title" className="uber-title">
                    Uber Moto
                  </h2>
                  <p className="uber-sub">Tu negocio sobre ruedas</p>
                </div>
                {uberDelta !== null ? (
                  <span
                    className={`delta-chip ${uberDelta >= 0 ? 'is-up' : 'is-down'}`}
                    aria-label={`Ingresos Uber ${uberDelta >= 0 ? 'subieron' : 'bajaron'} ${formatPercent(
                      Math.abs(uberDelta),
                      Math.abs(uberDelta) < 10 ? 1 : 0,
                    )} frente al mes anterior`}
                  >
                    <ArrowUpRight
                      size={13}
                      style={{ transform: uberDelta < 0 ? 'rotate(90deg)' : undefined }}
                      aria-hidden="true"
                    />
                    {formatPercent(Math.abs(uberDelta), Math.abs(uberDelta) < 10 ? 1 : 0)}
                  </span>
                ) : null}
              </div>

              <div className="uber-main">
                <span className="metric-label">Ingresos Uber Moto</span>
                <strong className="uber-value">{formatMoney(summary.uberIncome)}</strong>
              </div>

              <div className="uber-split">
                <div className="uber-mini">
                  <span>Gastos de trabajo</span>
                  <strong>
                    {summary.workExpenses > 0
                      ? `-${formatMoney(summary.workExpenses)}`
                      : formatMoney(0)}
                  </strong>
                </div>
                <div className="uber-mini uber-mini-highlight">
                  <span>Ganancia real</span>
                  <strong className={summary.uberRealProfit < 0 ? 'is-negative' : ''}>
                    {formatMoney(summary.uberRealProfit)}
                  </strong>
                </div>
              </div>

              <div className="uber-stats">
                <div className="uber-stat">
                  <span>
                    <RouteIcon /> Viajes
                  </span>
                  <strong>{summary.uberTrips > 0 ? formatNumber(summary.uberTrips) : '—'}</strong>
                </div>
                <div className="uber-stat">
                  <span>
                    <Coins size={13} aria-hidden="true" /> Por viaje
                  </span>
                  <strong>
                    {summary.uberTrips > 0 ? formatMoney(Math.round(summary.uberPerTrip)) : '—'}
                  </strong>
                </div>
                <div className="uber-stat">
                  <span>
                    <Clock size={13} aria-hidden="true" /> Horas
                  </span>
                  <strong>{summary.uberHours > 0 ? formatHours(summary.uberHours) : '—'}</strong>
                </div>
                <div className="uber-stat">
                  <span>
                    <Timer size={13} aria-hidden="true" /> Por hora
                  </span>
                  <strong>
                    {summary.uberHours > 0 ? formatMoney(Math.round(summary.uberPerHour)) : '—'}
                  </strong>
                </div>
              </div>

              {summary.uberTrips === 0 && summary.uberIncome > 0 ? (
                <p className="uber-hint">
                  Agrega los viajes y las horas al registrar para ver tus promedios.
                </p>
              ) : null}

              {goal && goal > 0 ? (
                <div className="goal-block">
                  <div className="goal-top">
                    <span>
                      <Flag size={14} aria-hidden="true" /> Meta Uber Moto
                    </span>
                    <strong>{formatPercent(goalPct, 0)}</strong>
                  </div>
                  <div
                    className="progress"
                    role="progressbar"
                    aria-label="Avance de la meta de ingresos Uber Moto"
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
                      ? `¡Meta cumplida! Superaste tu meta de ${formatMoney(goal)}.`
                      : `Llevas ${formatMoney(summary.uberIncome)} de ${formatMoney(goal)}.`}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  className="goal-prompt"
                  onClick={() => onNavigate('settings')}
                >
                  <Flag size={15} aria-hidden="true" />
                  Define tu meta mensual de Uber Moto
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
            </section>

            <section className="card budget-card area-budget" aria-labelledby="budget-title">
              <div className="card-head">
                <div>
                  <h2 id="budget-title" className="card-title">
                    <span className="title-icon">
                      <Target size={17} aria-hidden="true" />
                    </span>
                    Presupuesto mensual
                  </h2>
                </div>
                {budget && budget > 0 ? (
                  <span
                    className={`status-pill ${
                      budgetPct > 100 ? 'is-danger' : budgetPct >= 80 ? 'is-warn' : 'is-ok'
                    }`}
                  >
                    {formatPercent(budgetPct, 0)}
                  </span>
                ) : null}
              </div>
              {budget && budget > 0 ? (
                <>
                  <div className="budget-numbers">
                    <strong>{formatMoney(summary.expenses)}</strong>
                    <span>de {formatMoney(budget)}</span>
                  </div>
                  <div
                    className="progress progress-lg"
                    role="progressbar"
                    aria-label="Avance del presupuesto mensual de gastos"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(Math.min(100, Math.max(0, budgetPct)))}
                  >
                    <span
                      className={
                        budgetPct > 100
                          ? 'fill-danger'
                          : budgetPct >= 80
                            ? 'fill-warn'
                            : 'fill-dark'
                      }
                      style={{ width: `${Math.min(100, Math.max(0, budgetPct))}%` }}
                    />
                  </div>
                  <p className="budget-note">
                    {budgetRemaining >= 0 ? (
                      <>
                        Te quedan <strong>{formatMoney(budgetRemaining)}</strong> para gastar este
                        mes.
                      </>
                    ) : (
                      <>
                        Te pasaste por <strong>{formatMoney(-budgetRemaining)}</strong>. Ajusta tus
                        gastos o tu presupuesto.
                      </>
                    )}
                  </p>
                </>
              ) : (
                <div className="budget-empty">
                  <p>
                    Ponle un límite a tus gastos del mes y mira qué tan cerca estás de cumplirlo.
                  </p>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onNavigate('settings')}
                  >
                    Definir presupuesto
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
            </section>

            <section className="card cats-card area-cats" aria-labelledby="cats-title">
              <div className="card-head">
                <div>
                  <h2 id="cats-title" className="card-title">
                    Gastos por categoría
                  </h2>
                  <p className="card-sub">{monthLabelCapitalized(month)}</p>
                </div>
                {donut.length > 0 ? (
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => onNavigate('insights')}
                  >
                    Ver análisis
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              {donut.length === 0 ? (
                <div className="empty-inline">
                  <span className="empty-inline-icon" aria-hidden="true">
                    <ReceiptText size={22} />
                  </span>
                  <p>Aún no registras gastos en {monthLabel(month)}.</p>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onQuickAdd('expense')}
                  >
                    Agregar gasto
                  </button>
                </div>
              ) : (
                <div className="cats-body">
                  <DonutChart
                    items={donut}
                    size={116}
                    thickness={15}
                    centerValue={formatCompact(summary.expenses)}
                    centerLabel="Gastos"
                    ariaLabel={`Gastos por categoría en ${monthLabel(month)}: ${donut
                      .map((d) => `${d.label} ${formatPercent(d.pct, 0)}`)
                      .join(', ')}`}
                  />
                  <ul className="cat-list">
                    {donut.map((item) => (
                      <li key={item.id} className="cat-item">
                        <span
                          className="cat-dot"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="cat-name">{item.label}</span>
                        <span className="cat-pct">{formatPercent(item.pct, 0)}</span>
                        <span className="cat-amount">{formatMoney(item.total)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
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
                  <p>No hay movimientos en {monthLabel(month)}.</p>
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
                    <TxRow key={tx.id} tx={tx} onClick={onEdit} compact showChevron />
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function RouteIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="6" cy="19" r="2.2" stroke="currentColor" strokeWidth="2" />
      <circle cx="18" cy="5" r="2.2" stroke="currentColor" strokeWidth="2" />
      <path
        d="M8 18h5a4 4 0 0 0 0-8h-2a4 4 0 0 1 0-8h4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
