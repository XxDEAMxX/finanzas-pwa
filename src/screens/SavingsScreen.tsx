import { useId, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  CircleAlert,
  Minus,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import type {
  CurrencyCode,
  ExchangeRates,
  SavingsAccount,
  SavingsMovement,
  SavingsMovementType,
  Settings,
} from '../types'
import {
  CURRENCY_CODES,
  amountToInputValue,
  convertCurrency,
  currencyMeta,
  formatCurrency,
  formatRateLine,
  formatRateValue,
  parseCurrencyAmount,
  rebaseAmountValue,
  roundMoney,
} from '../lib/currencies'
import { formatDateTime, isValidDateKey, todayKey } from '../lib/dates'
import { normalizeText } from '../lib/format'
import { hexToRgba } from '../lib/color'
import { accountBalance, savingsTotals } from '../lib/savings'
import { AmountInput } from '../components/AmountInput'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'

interface SavingsScreenProps {
  settings: Settings
  online: boolean
  ratesRefreshing: boolean
  onRefreshRates: () => Promise<boolean>
  onAddAccount: (
    input: Omit<SavingsAccount, 'id' | 'createdAt'>,
  ) => Promise<boolean>
  onRenameAccount: (id: string, name: string) => Promise<boolean>
  onDeleteAccount: (id: string) => Promise<boolean>
  onAddMovement: (
    input: Omit<SavingsMovement, 'id' | 'createdAt'>,
  ) => Promise<boolean>
  onUpdateRates: (rates: ExchangeRates) => Promise<boolean>
}

// ── Hoja: nueva cuenta / editar nombre ────────────────────────────────────

interface AccountSheetProps {
  initial?: SavingsAccount
  onSubmit: (
    data: { name: string; currency: CurrencyCode; initialBalance: number },
    id?: string,
  ) => Promise<string | null>
  onClose: () => void
}

function AccountSheet({ initial, onSubmit, onClose }: AccountSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const editing = Boolean(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? 'COP')
  const [initialRaw, setInitialRaw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleCurrency = (next: CurrencyCode) => {
    if (next === currency) return
    setInitialRaw((prev) => rebaseAmountValue(prev, currency, next))
    setCurrency(next)
    if (error) setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const clean = name.trim().replace(/\s+/g, ' ')
    if (clean.length < 2) {
      setError('Escribe un nombre de al menos 2 caracteres.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const message = await onSubmit(
        {
          name: clean,
          currency,
          initialBalance: editing ? initial?.initialBalance ?? 0 : parseCurrencyAmount(initialRaw, currency),
        },
        initial?.id,
      )
      if (message) setError(message)
      else onClose()
    } catch {
      setError('No se pudo guardar la cuenta. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="account-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Ahorros</p>
          <h2 id={titleId} className="sheet-title">
            {editing ? 'Editar cuenta' : 'Nueva cuenta de ahorro'}
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-name`}>
              Nombre de la cuenta
            </label>
            <input
              id={`${baseId}-name`}
              className={`input ${error ? 'is-invalid' : ''}`.trim()}
              type="text"
              autoComplete="off"
              enterKeyHint="next"
              maxLength={32}
              placeholder="Ej: Ahorro viaje, Colchón, Cuenta USD…"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (error) setError(null)
              }}
            />
          </div>

          <div className="form-block">
            <span className="field-label" id={`${baseId}-currency`}>
              Moneda
            </span>
            <div className="segmented segmented-filter account-currency-tabs" role="group" aria-labelledby={`${baseId}-currency`}>
              {CURRENCY_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`seg-btn ${currency === code ? 'is-active is-dark' : ''}`.trim()}
                  onClick={() => handleCurrency(code)}
                  aria-pressed={currency === code}
                  disabled={editing}
                >
                  {code}
                </button>
              ))}
            </div>
            <p className="field-hint">
              {currencyMeta(currency).name}
              {editing ? ' · La moneda no se puede cambiar.' : ''}
            </p>
          </div>

          {!editing ? (
            <div className="form-block">
              <label className="field-label" htmlFor={`${baseId}-initial`}>
                Saldo inicial <span className="optional">opcional</span>
              </label>
              <AmountInput
                id={`${baseId}-initial`}
                compact
                value={initialRaw}
                onChange={(raw) => {
                  setInitialRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Saldo inicial"
                decimals={currency === 'COP' ? 0 : 2}
                symbol={currencyMeta(currency).symbol}
              />
              <p className="field-hint">
                Puedes dejarlo en 0 y abonar después. Se guarda en {currency}.
              </p>
            </div>
          ) : (
            <p className="field-hint">
              Para cambiar el saldo usa <strong>Abonar</strong> o <strong>Retirar</strong> en la
              cuenta.
            </p>
          )}
        </div>
        <div className="sheet-footer tx-footer">
          {error ? (
            <p className="form-error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}
          <div className="tx-footer-actions">
            <button type="submit" className="btn btn-primary btn-save" disabled={saving}>
              <Check size={18} aria-hidden="true" />
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear cuenta'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

// ── Hoja: abonar / retirar ────────────────────────────────────────────────

interface MovementSheetProps {
  account: SavingsAccount
  balance: number
  type: SavingsMovementType
  onSubmit: (data: {
    accountId: string
    type: SavingsMovementType
    amount: number
    date: string
    note: string
  }) => Promise<string | null>
  onClose: () => void
}

function MovementSheet({
  account,
  balance,
  type,
  onSubmit,
  onClose,
}: MovementSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const meta = currencyMeta(account.currency)
  const [amountRaw, setAmountRaw] = useState('')
  const [date, setDate] = useState(todayKey())
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const isWithdrawal = type === 'withdrawal'

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const amount = parseCurrencyAmount(amountRaw, account.currency)
    if (!(amount > 0)) {
      setError('Ingresa un monto mayor a 0.')
      return
    }
    if (isWithdrawal && amount > balance + 0.001) {
      setError(`El monto supera el saldo disponible (${formatCurrency(balance, account.currency)}).`)
      return
    }
    if (!isValidDateKey(date)) {
      setError('Selecciona una fecha válida.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const message = await onSubmit({
        accountId: account.id,
        type,
        amount: roundMoney(amount, account.currency),
        date,
        note: note.trim().slice(0, 120),
      })
      if (message) setError(message)
      else onClose()
    } catch {
      setError('No se pudo guardar el movimiento. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="savings-movement-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Ahorros</p>
          <h2 id={titleId} className="sheet-title">
            {isWithdrawal ? 'Retirar de' : 'Abonar a'} {account.name}
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <div className="savings-movement-summary">
            <span className="metric-label">Saldo disponible</span>
            <strong>{formatCurrency(balance, account.currency)}</strong>
            <small>
              {account.currency} · {meta.name}
            </small>
          </div>

          <div className={`amount-block ${error && !amountRaw ? 'has-error' : ''}`.trim()}>
            <label className="field-label" htmlFor={`${baseId}-amount`}>
              Monto en {meta.name.toLowerCase()}
            </label>
            <div className="amount-field">
              <AmountInput
                id={`${baseId}-amount`}
                value={amountRaw}
                onChange={(raw) => {
                  setAmountRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Monto"
                decimals={account.currency === 'COP' ? 0 : 2}
                symbol={meta.symbol}
              />
            </div>
          </div>

          <div className="form-block">
            <div className="label-row">
              <label className="field-label" htmlFor={`${baseId}-date`}>
                Fecha
              </label>
              <div className="mini-chips">
                <button
                  type="button"
                  className={`mini-chip ${date === todayKey() ? 'is-active' : ''}`.trim()}
                  onClick={() => setDate(todayKey())}
                >
                  Hoy
                </button>
              </div>
            </div>
            <input
              id={`${baseId}-date`}
              className="input date-input"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value)
                if (error) setError(null)
              }}
            />
          </div>

          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-note`}>
              Nota <span className="optional">opcional</span>
            </label>
            <input
              id={`${baseId}-note`}
              className="input"
              type="text"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={120}
              placeholder={isWithdrawal ? 'Ej: retiro para viaje' : 'Ej: ahorro de la quincena'}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
        </div>
        <div className="sheet-footer tx-footer">
          {error ? (
            <p className="form-error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}
          <div className="tx-footer-actions">
            <button type="submit" className="btn btn-primary btn-save" disabled={saving}>
              <Check size={18} aria-hidden="true" />
              {saving
                ? 'Guardando…'
                : isWithdrawal
                  ? 'Registrar retiro'
                  : 'Registrar abono'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

// ── Hoja: editar tasas de cambio ──────────────────────────────────────────

interface RatesSheetProps {
  rates: ExchangeRates
  onSubmit: (rates: ExchangeRates) => Promise<boolean>
  onClose: () => void
}

function RatesSheet({ rates, onSubmit, onClose }: RatesSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const [usdRaw, setUsdRaw] = useState(amountToInputValue(rates.usdCop, 'USD'))
  const [cadRaw, setCadRaw] = useState(amountToInputValue(rates.cadCop, 'USD'))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const usdCop = parseCurrencyAmount(usdRaw, 'USD')
    const cadCop = parseCurrencyAmount(cadRaw, 'USD')
    if (!(usdCop > 0) || !(cadCop > 0)) {
      setError('Escribe una tasa mayor a 0 para cada moneda.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const saved = await onSubmit({ usdCop, cadCop })
      if (!saved) setError('No se pudieron guardar las tasas. Intenta de nuevo.')
      else onClose()
    } catch {
      setError('No se pudieron guardar las tasas. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="rates-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Conversión</p>
          <h2 id={titleId} className="sheet-title">
            Tasas de cambio
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <p className="field-hint rates-help">
            Las tasas se actualizan automáticamente desde una fuente pública cuando hay
            conexión. Si no hay conexión, se mantienen las últimas guardadas. También puedes
            editarlas manualmente aquí; se usan para el total general, las equivalencias y el
            convertidor.
          </p>
          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-usd`}>
              1 dólar americano (USD) = ? pesos colombianos
            </label>
            <div className="rate-input-row">
              <span className="rate-prefix">1 USD =</span>
              <AmountInput
                id={`${baseId}-usd`}
                compact
                value={usdRaw}
                onChange={(raw) => {
                  setUsdRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Pesos colombianos por un dólar americano"
                decimals={2}
              />
              <span className="rate-suffix">COP</span>
            </div>
          </div>
          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-cad`}>
              1 dólar canadiense (CAD) = ? pesos colombianos
            </label>
            <div className="rate-input-row">
              <span className="rate-prefix">1 CAD =</span>
              <AmountInput
                id={`${baseId}-cad`}
                compact
                value={cadRaw}
                onChange={(raw) => {
                  setCadRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Pesos colombianos por un dólar canadiense"
                decimals={2}
              />
              <span className="rate-suffix">COP</span>
            </div>
          </div>
        </div>
        <div className="sheet-footer tx-footer">
          {error ? (
            <p className="form-error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}
          <div className="tx-footer-actions">
            <button type="submit" className="btn btn-primary btn-save" disabled={saving}>
              <Check size={18} aria-hidden="true" />
              {saving ? 'Guardando…' : 'Guardar tasas'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

// ── Pantalla de Ahorros ───────────────────────────────────────────────────

export function SavingsScreen({
  settings,
  online,
  ratesRefreshing,
  onRefreshRates,
  onAddAccount,
  onRenameAccount,
  onDeleteAccount,
  onAddMovement,
  onUpdateRates,
}: SavingsScreenProps) {
  const accounts = settings.savingsAccounts
  const movements = settings.savingsMovements
  const rates = settings.exchangeRates
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>('COP')
  const [accountSheet, setAccountSheet] = useState<{
    initial?: SavingsAccount
    key: number
  } | null>(null)
  const [movementSheet, setMovementSheet] = useState<{
    account: SavingsAccount
    type: SavingsMovementType
    key: number
  } | null>(null)
  const [ratesOpen, setRatesOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<SavingsAccount | null>(null)
  const [deleting, setDeleting] = useState(false)
  const sheetSeq = useRef(0)

  const [convAmount, setConvAmount] = useState('100')
  const [convFrom, setConvFrom] = useState<CurrencyCode>('USD')
  const [convTo, setConvTo] = useState<CurrencyCode>('COP')

  const totals = savingsTotals(accounts, movements, displayCurrency, rates)
  const sortedAccounts = [...accounts].sort((a, b) => {
    const order: Record<CurrencyCode, number> = { COP: 0, USD: 1, CAD: 2 }
    if (order[a.currency] !== order[b.currency]) return order[a.currency] - order[b.currency]
    return a.createdAt < b.createdAt ? -1 : 1
  })

  const nextSheetKey = () => {
    sheetSeq.current += 1
    return sheetSeq.current
  }

  const openNewAccount = () => setAccountSheet({ key: nextSheetKey() })
  const openEditAccount = (initial: SavingsAccount) =>
    setAccountSheet({ initial, key: nextSheetKey() })
  const openMovement = (account: SavingsAccount, type: SavingsMovementType) =>
    setMovementSheet({ account, type, key: nextSheetKey() })

  const handleAccountSubmit = async (
    data: { name: string; currency: CurrencyCode; initialBalance: number },
    id?: string,
  ): Promise<string | null> => {
    const key = normalizeText(data.name)
    if (accounts.some((a) => a.id !== id && normalizeText(a.name) === key)) {
      return 'Ya existe una cuenta con ese nombre.'
    }
    if (id) {
      const ok = await onRenameAccount(id, data.name)
      return ok ? null : 'No se pudo guardar la cuenta. Intenta de nuevo.'
    }
    const ok = await onAddAccount({
      name: data.name,
      currency: data.currency,
      initialBalance: roundMoney(data.initialBalance, data.currency),
    })
    return ok ? null : 'No se pudo crear la cuenta. Intenta de nuevo.'
  }

  const handleMovementSubmit = async (data: {
    accountId: string
    type: SavingsMovementType
    amount: number
    date: string
    note: string
  }): Promise<string | null> => {
    const ok = await onAddMovement(data)
    return ok ? null : 'No se pudo guardar el movimiento. Intenta de nuevo.'
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      await onDeleteAccount(deleteTarget.id)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const convValue = parseCurrencyAmount(convAmount, convFrom)
  const convResult = convertCurrency(convValue, convFrom, convTo, rates)

  const changeConvFrom = (next: CurrencyCode) => {
    setConvAmount((prev) => rebaseAmountValue(prev, convFrom, next))
    setConvFrom(next)
  }

  const swapCurrencies = () => {
    setConvAmount((prev) => rebaseAmountValue(prev, convFrom, convTo))
    setConvFrom(convTo)
    setConvTo(convFrom)
  }

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Ahorros</p>
          <h1 className="page-title">Tus ahorros</h1>
          <p className="page-sub">
            Cuentas en pesos colombianos, dólares canadienses y dólares americanos.
          </p>
        </div>
      </header>

      <div className="savings-stack">
        {/* Total general y totales por moneda */}
        <section className="savings-hero" aria-labelledby="savings-total-title">
          <div className="savings-hero-head">
            <div>
              <span className="savings-hero-label" id="savings-total-title">
                Ahorro total
              </span>
              <strong className="savings-total">
                {formatCurrency(totals.totalDisplay, displayCurrency)}
              </strong>
              <p className="savings-total-sub">
                {displayCurrency === 'COP'
                  ? `${accounts.length} ${accounts.length === 1 ? 'cuenta' : 'cuentas'} en total`
                  : `≈ ${formatCurrency(totals.totalCop, 'COP')} · ${accounts.length} ${
                      accounts.length === 1 ? 'cuenta' : 'cuentas'
                    }`}
              </p>
            </div>
            <div className="savings-display" role="group" aria-label="Ver el total general en">
              {CURRENCY_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`savings-display-btn ${displayCurrency === code ? 'is-active' : ''}`.trim()}
                  onClick={() => setDisplayCurrency(code)}
                  aria-pressed={displayCurrency === code}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="savings-currency-grid">
            {CURRENCY_CODES.map((code) => {
              const meta = currencyMeta(code)
              const count = totals.counts[code]
              return (
                <div key={code} className="savings-currency-tile">
                  <span className="savings-currency-name">
                    {code} <small>{meta.name}</small>
                  </span>
                  <strong>{formatCurrency(totals.native[code], code)}</strong>
                  <small>
                    {count} {count === 1 ? 'cuenta' : 'cuentas'}
                  </small>
                </div>
              )
            })}
          </div>
        </section>

        {/* Cuentas */}
        <section className="savings-accounts-section" aria-labelledby="accounts-title">
          <div className="savings-section-head">
            <div>
              <h2 id="accounts-title" className="section-heading">
                Mis cuentas
              </h2>
              <p className="card-sub">Abona o retira en la moneda de cada cuenta.</p>
            </div>
            <button type="button" className="btn btn-soft btn-sm" onClick={openNewAccount}>
              <Plus size={15} aria-hidden="true" />
              Nueva cuenta
            </button>
          </div>

          {sortedAccounts.length === 0 ? (
            <div className="card empty-state empty-state-compact savings-empty">
              <span className="empty-state-icon" aria-hidden="true">
                <PiggyBank size={28} />
              </span>
              <h3>Aún no tienes cuentas de ahorro</h3>
              <p>
                Crea una cuenta en pesos colombianos, dólares canadienses o dólares americanos y
                empieza a registrar tus abonos.
              </p>
              <button type="button" className="btn btn-primary" onClick={openNewAccount}>
                <Plus size={17} aria-hidden="true" />
                Crear cuenta
              </button>
            </div>
          ) : (
            <div className="savings-account-list">
              {sortedAccounts.map((account) => {
                const meta = currencyMeta(account.currency)
                const balance = totals.balances[account.id] ?? accountBalance(account, movements)
                const converted = convertCurrency(
                  balance,
                  account.currency,
                  displayCurrency,
                  rates,
                )
                return (
                  <article key={account.id} className="card savings-account">
                    <div className="savings-account-main">
                      <span
                        className="savings-account-icon"
                        style={{
                          backgroundColor: hexToRgba(meta.color, 0.14),
                          color: meta.color,
                        }}
                        aria-hidden="true"
                      >
                        <PiggyBank size={21} strokeWidth={2.2} />
                      </span>
                      <div className="savings-account-info">
                        <h3>{account.name}</h3>
                        <span>
                          {account.currency} · {meta.name}
                        </span>
                      </div>
                      <div className="savings-account-balance">
                        <strong>{formatCurrency(balance, account.currency)}</strong>
                        {account.currency !== displayCurrency ? (
                          <small>≈ {formatCurrency(converted, displayCurrency)}</small>
                        ) : null}
                      </div>
                    </div>
                    <div className="savings-account-actions">
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => openMovement(account, 'deposit')}
                      >
                        <Plus size={15} aria-hidden="true" />
                        Abonar
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openMovement(account, 'withdrawal')}
                        disabled={balance <= 0}
                      >
                        <Minus size={15} aria-hidden="true" />
                        Retirar
                      </button>
                      <span className="savings-account-spacer" />
                      <button
                        type="button"
                        className="mini-icon-btn"
                        onClick={() => openEditAccount(account)}
                        aria-label={`Editar cuenta ${account.name}`}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn is-danger"
                        onClick={() => setDeleteTarget(account)}
                        aria-label={`Eliminar cuenta ${account.name}`}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {/* Convertidor */}
        <section className="card converter-card" aria-labelledby="converter-title">
          <div className="card-head">
            <div>
              <h2 id="converter-title" className="card-title">
                <span className="title-icon">
                  <ArrowLeftRight size={17} aria-hidden="true" />
                </span>
                Convertidor de monedas
              </h2>
              <p className="card-sub">Calcula equivalencias entre COP, USD y CAD.</p>
            </div>
            <div className="converter-actions">
              <button
                type="button"
                className="text-btn converter-refresh"
                onClick={() => void onRefreshRates()}
                disabled={ratesRefreshing}
              >
                <RefreshCw
                  size={13}
                  className={ratesRefreshing ? 'is-spinning' : undefined}
                  aria-hidden="true"
                />
                {ratesRefreshing ? 'Actualizando…' : 'Actualizar'}
              </button>
              <button
                type="button"
                className="text-btn converter-edit-rates"
                onClick={() => setRatesOpen(true)}
              >
                <Pencil size={13} aria-hidden="true" />
                Editar tasas
              </button>
            </div>
          </div>

          <div className="converter-amount">
            <label className="field-label" htmlFor="converter-amount-input">
              Monto a convertir
            </label>
            <AmountInput
              id="converter-amount-input"
              compact
              value={convAmount}
              onChange={setConvAmount}
              ariaLabel="Monto a convertir"
              decimals={convFrom === 'COP' ? 0 : 2}
              symbol={currencyMeta(convFrom).symbol}
            />
          </div>

          <div className="converter-row">
            <div className="converter-select-field">
              <label className="field-label" htmlFor="converter-from">
                De
              </label>
              <div className="select-wrap">
                <select
                  id="converter-from"
                  className="input select-input"
                  value={convFrom}
                  onChange={(event) => changeConvFrom(event.target.value as CurrencyCode)}
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code} · {currencyMeta(code).symbol}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} className="select-caret" aria-hidden="true" />
              </div>
            </div>
            <button
              type="button"
              className="icon-btn converter-swap"
              onClick={swapCurrencies}
              aria-label="Invertir monedas"
            >
              <ArrowLeftRight size={17} aria-hidden="true" />
            </button>
            <div className="converter-select-field">
              <label className="field-label" htmlFor="converter-to">
                A
              </label>
              <div className="select-wrap">
                <select
                  id="converter-to"
                  className="input select-input"
                  value={convTo}
                  onChange={(event) => setConvTo(event.target.value as CurrencyCode)}
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code} · {currencyMeta(code).symbol}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} className="select-caret" aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="converter-result" aria-live="polite">
            <span>
              {formatCurrency(convValue, convFrom)} =
            </span>
            <strong>{formatCurrency(convResult, convTo)}</strong>
            <small>{formatRateLine(convFrom, convTo, rates)}</small>
          </div>

          <div className="converter-rates-line">
            <span>1 USD = {formatRateValue(rates.usdCop, 'COP')}</span>
            <span>1 CAD = {formatRateValue(rates.cadCop, 'COP')}</span>
          </div>
          <p className="rates-status" role="status">
            {!online
              ? 'Sin conexión: se usan las últimas tasas guardadas.'
              : ratesRefreshing
                ? 'Consultando tasas públicas…'
                : settings.exchangeRatesUpdatedAt
                  ? settings.exchangeRatesSource === 'manual'
                    ? `Tasas editadas manualmente: ${formatDateTime(settings.exchangeRatesUpdatedAt)}`
                    : `Tasas actualizadas: ${formatDateTime(settings.exchangeRatesUpdatedAt)} · ${
                        settings.exchangeRatesSource ?? 'fuente pública'
                      }`
                  : 'Tasas guardadas; aún no se han actualizado.'}
          </p>
        </section>
      </div>

      {accountSheet ? (
        <AccountSheet
          key={accountSheet.key}
          initial={accountSheet.initial}
          onSubmit={handleAccountSubmit}
          onClose={() => setAccountSheet(null)}
        />
      ) : null}

      {movementSheet ? (
        <MovementSheet
          key={movementSheet.key}
          account={movementSheet.account}
          balance={
            totals.balances[movementSheet.account.id] ??
            accountBalance(movementSheet.account, movements)
          }
          type={movementSheet.type}
          onSubmit={handleMovementSubmit}
          onClose={() => setMovementSheet(null)}
        />
      ) : null}

      {ratesOpen ? (
        <RatesSheet
          rates={rates}
          onSubmit={onUpdateRates}
          onClose={() => setRatesOpen(false)}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="¿Eliminar esta cuenta?"
          icon={Trash2}
          tone="danger"
          confirmLabel="Eliminar cuenta"
          busy={deleting}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
          message={
            <p>
              Se eliminará la cuenta <strong>“{deleteTarget.name}”</strong> (
              {formatCurrency(totals.balances[deleteTarget.id] ?? 0, deleteTarget.currency)}) y su
              historial de abonos y retiros. Esta acción no se puede deshacer.
            </p>
          }
        />
      ) : null}
    </div>
  )
}
