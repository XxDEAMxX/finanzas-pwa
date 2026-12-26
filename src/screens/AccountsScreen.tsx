import { useId, useRef, useState, type FormEvent } from 'react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Check,
  ChevronDown,
  CircleAlert,
  Landmark,
  Pencil,
  Plus,
  ReceiptText,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import type {
  AccountAdjustment,
  AccountId,
  AccountTransfer,
  CurrencyCode,
  CustomAccount,
  Settings,
  Transaction,
} from '../types'
import {
  CURRENCY_CODES,
  amountToInputValue,
  currencyMeta,
  formatAmount,
  formatCurrency,
  parseCurrencyAmount,
  roundMoney,
} from '../lib/currencies'
import { dateGroupLabel, isValidDateKey, todayKey } from '../lib/dates'
import { hexToRgba } from '../lib/color'
import {
  allAccounts,
  accountBalances,
  accountDisplayBalance,
  accountMovements,
  accountName,
  accountTotals,
  type AccountBalances,
  type AccountMovement,
} from '../lib/accounts'
import { resolveCategoryForTransaction } from '../lib/categories'
import { normalizeText } from '../lib/format'
import { AccountSheet } from '../components/AccountSheet'
import { AmountInput } from '../components/AmountInput'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'

interface AccountsScreenProps {
  transactions: Transaction[]
  settings: Settings
  displayCurrency: CurrencyCode
  onDisplayCurrencyChange: (currency: CurrencyCode) => void
  onAddTransfer: (input: Omit<AccountTransfer, 'id' | 'createdAt'>) => Promise<boolean>
  onAddAdjustment: (input: Omit<AccountAdjustment, 'id' | 'createdAt'>) => Promise<boolean>
  onAddAccount: (input: Omit<CustomAccount, 'id'>) => Promise<boolean>
  onUpdateAccount: (account: CustomAccount) => Promise<boolean>
  onDeleteAccount: (accountId: string) => Promise<boolean>
  onOpenQuickAdd: () => void
}

function signedAmount(amount: number, currency: CurrencyCode): string {
  const sign = amount > 0 ? '+' : amount < 0 ? '-' : ''
  return `${sign}${formatCurrency(Math.abs(amount), currency)}`
}

// ── Hoja: mover dinero entre cuentas ──────────────────────────────────────

interface TransferSheetProps {
  balances: AccountBalances
  customAccounts: CustomAccount[]
  initialFrom: AccountId
  onSubmit: (data: Omit<AccountTransfer, 'id' | 'createdAt'>) => Promise<string | null>
  onClose: () => void
}

function TransferSheet({
  balances,
  customAccounts,
  initialFrom,
  onSubmit,
  onClose,
}: TransferSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const [fromAccountId, setFromAccountId] = useState<AccountId>(initialFrom)
  const [toAccountId, setToAccountId] = useState<AccountId>(() =>
    initialFrom === 'cash' ? 'nu' : 'cash',
  )
  const [currency, setCurrency] = useState<CurrencyCode>('COP')
  const [amountRaw, setAmountRaw] = useState('')
  const [date, setDate] = useState(todayKey())
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const meta = currencyMeta(currency)
  const accounts = allAccounts(customAccounts)
  const available = balances[fromAccountId]?.[currency] ?? 0

  const handleFrom = (next: AccountId) => {
    setFromAccountId(next)
    if (toAccountId === next) {
      setToAccountId(accounts.find((account) => account.id !== next)?.id ?? 'otro')
    }
    if (error) setError(null)
  }

  const handleCurrency = (next: CurrencyCode) => {
    if (next === currency) return
    setCurrency(next)
    setAmountRaw('')
    if (error) setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    if (fromAccountId === toAccountId) {
      setError('Elige dos cuentas diferentes.')
      return
    }
    const amount = parseCurrencyAmount(amountRaw, currency)
    if (!(amount > 0)) {
      setError('Ingresa un monto mayor a 0.')
      return
    }
    if (amount > available + 0.001) {
      setError(
        `No tienes saldo suficiente en ${accountName(fromAccountId, customAccounts)} (${formatCurrency(
          available,
          currency,
        )}).`,
      )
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
        fromAccountId,
        toAccountId,
        amount: roundMoney(amount, currency),
        currency,
        date,
        note: note.trim().slice(0, 120),
      })
      if (message) setError(message)
      else onClose()
    } catch {
      setError('No se pudo guardar la transferencia. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="transfer-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Cuentas</p>
          <h2 id={titleId} className="sheet-title">
            Mover dinero
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-from`}>
              Desde
            </label>
            <div className="select-wrap">
              <select
                id={`${baseId}-from`}
                className="input select-input"
                value={fromAccountId}
                onChange={(event) => handleFrom(event.target.value as AccountId)}
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="select-caret" aria-hidden="true" />
            </div>
          </div>

          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-to`}>
              Hacia
            </label>
            <div className="select-wrap">
              <select
                id={`${baseId}-to`}
                className="input select-input"
                value={toAccountId}
                onChange={(event) => {
                  setToAccountId(event.target.value as AccountId)
                  if (error) setError(null)
                }}
              >
                {accounts
                  .filter((account) => account.id !== fromAccountId)
                  .map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
              </select>
              <ChevronDown size={16} className="select-caret" aria-hidden="true" />
            </div>
          </div>

          <div className="form-block">
            <span className="field-label">Moneda</span>
            <div className="currency-chips" role="group" aria-label="Moneda de la transferencia">
              {CURRENCY_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`currency-chip ${currency === code ? 'is-active' : ''}`.trim()}
                  onClick={() => handleCurrency(code)}
                  aria-pressed={currency === code}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="transfer-available">
            <span>Saldo disponible en {accountName(fromAccountId, customAccounts)}</span>
            <strong>{formatCurrency(available, currency)}</strong>
          </div>

          <div className="amount-block">
            <label className="field-label" htmlFor={`${baseId}-amount`}>
              Monto a mover en {meta.name.toLowerCase()}
            </label>
            <div className="amount-field">
              <AmountInput
                id={`${baseId}-amount`}
                value={amountRaw}
                onChange={(raw) => {
                  setAmountRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Monto a transferir"
                decimals={currency === 'COP' ? 0 : 2}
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
              placeholder="Ej: pasé efectivo a Nu"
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
              {saving ? 'Guardando…' : 'Transferir'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

// ── Hoja: ajustar saldo real de una cuenta ────────────────────────────────

interface AdjustSheetProps {
  accountId: AccountId
  balances: AccountBalances
  customAccounts: CustomAccount[]
  onSubmit: (data: Omit<AccountAdjustment, 'id' | 'createdAt'>) => Promise<string | null>
  onClose: () => void
}

function AdjustSheet({
  accountId,
  balances,
  customAccounts,
  onSubmit,
  onClose,
}: AdjustSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const [currency, setCurrency] = useState<CurrencyCode>('COP')
  const [targetRaw, setTargetRaw] = useState(() =>
    amountToInputValue(balances[accountId].COP, 'COP'),
  )
  const [date, setDate] = useState(todayKey())
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const meta = currencyMeta(currency)
  const current = balances[accountId][currency]

  const handleCurrency = (next: CurrencyCode) => {
    if (next === currency) return
    setCurrency(next)
    setTargetRaw(amountToInputValue(balances[accountId][next], next))
    if (error) setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const target = parseCurrencyAmount(targetRaw, currency)
    const delta = roundMoney(target - current, currency)
    if (delta === 0) {
      setError('El saldo ya es ese. Escribe un valor diferente.')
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
        accountId,
        amount: delta,
        currency,
        date,
        note: note.trim().slice(0, 120) || 'Ajuste de saldo',
      })
      if (message) setError(message)
      else onClose()
    } catch {
      setError('No se pudo guardar el ajuste. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="adjust-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Cuentas</p>
          <h2 id={titleId} className="sheet-title">
            Ajustar saldo de {accountName(accountId, customAccounts)}
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <p className="field-hint rates-help">
            Fija cuánto dinero tienes realmente en esta cuenta. Ruta registra la diferencia como
            un ajuste en la trazabilidad.
          </p>

          <div className="form-block">
            <span className="field-label">Moneda</span>
            <div className="currency-chips" role="group" aria-label="Moneda del ajuste">
              {CURRENCY_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`currency-chip ${currency === code ? 'is-active' : ''}`.trim()}
                  onClick={() => handleCurrency(code)}
                  aria-pressed={currency === code}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="transfer-available">
            <span>Saldo actual</span>
            <strong>{formatCurrency(current, currency)}</strong>
          </div>

          <div className="amount-block">
            <label className="field-label" htmlFor={`${baseId}-target`}>
              Nuevo saldo en {meta.name.toLowerCase()}
            </label>
            <div className="amount-field">
              <AmountInput
                id={`${baseId}-target`}
                value={targetRaw}
                onChange={(raw) => {
                  setTargetRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Nuevo saldo"
                decimals={currency === 'COP' ? 0 : 2}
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
              placeholder="Ej: saldo inicial, conteo de caja"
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
              {saving ? 'Guardando…' : 'Guardar ajuste'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

// ── Pantalla de Cuentas ───────────────────────────────────────────────────

export function AccountsScreen({
  transactions,
  settings,
  displayCurrency,
  onDisplayCurrencyChange,
  onAddTransfer,
  onAddAdjustment,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onOpenQuickAdd,
}: AccountsScreenProps) {
  const rates = settings.exchangeRates
  const accounts = allAccounts(settings.customAccounts)
  const balances = accountBalances(
    transactions,
    settings.accountTransfers,
    settings.accountAdjustments,
    settings.customAccounts,
  )
  const totals = accountTotals(balances, displayCurrency, rates, settings.customAccounts)
  const movements = accountMovements(
    transactions,
    settings.accountTransfers,
    settings.accountAdjustments,
    settings.customAccounts,
  )
  const [historyFilter, setHistoryFilter] = useState<AccountId | 'ALL'>('ALL')
  const [transferSheet, setTransferSheet] = useState<{
    fromAccountId: AccountId
    key: number
  } | null>(null)
  const [adjustSheet, setAdjustSheet] = useState<{
    accountId: AccountId
    key: number
  } | null>(null)
  const [accountSheet, setAccountSheet] = useState<{
    initial?: CustomAccount
    key: number
  } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CustomAccount | null>(null)
  const [deleting, setDeleting] = useState(false)
  const sheetSeq = useRef(0)

  const nextSheetKey = () => {
    sheetSeq.current += 1
    return sheetSeq.current
  }

  const filteredMovements =
    historyFilter === 'ALL'
      ? movements
      : movements.filter(
          (movement) =>
            movement.accountId === historyFilter || movement.toAccountId === historyFilter,
        )

  const handleTransferSubmit = async (
    data: Omit<AccountTransfer, 'id' | 'createdAt'>,
  ): Promise<string | null> => {
    const ok = await onAddTransfer(data)
    return ok ? null : 'No se pudo guardar la transferencia. Intenta de nuevo.'
  }

  const handleAdjustSubmit = async (
    data: Omit<AccountAdjustment, 'id' | 'createdAt'>,
  ): Promise<string | null> => {
    const ok = await onAddAdjustment(data)
    return ok ? null : 'No se pudo guardar el ajuste. Intenta de nuevo.'
  }

  const handleAccountSubmit = async (
    data: Omit<CustomAccount, 'id'>,
    id?: string,
  ): Promise<string | null> => {
    const key = normalizeText(data.name)
    if (accounts.some((account) => account.id !== id && normalizeText(account.name) === key)) {
      return 'Ya existe una cuenta con ese nombre.'
    }
    if (id) {
      const ok = await onUpdateAccount({ ...data, id })
      return ok ? null : 'No se pudo guardar la cuenta. Intenta de nuevo.'
    }
    const ok = await onAddAccount(data)
    return ok ? null : 'No se pudo crear la cuenta. Intenta de nuevo.'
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

  const renderMovement = (movement: AccountMovement) => {
    const Icon =
      movement.kind === 'transaction'
        ? movement.amount >= 0
          ? ArrowDownLeft
          : ArrowUpRight
        : movement.kind === 'transfer'
          ? ArrowLeftRight
          : SlidersHorizontal
    let title = movement.title
    let subtitle = ''
    let amountText = ''
    let amountClass = 'is-transfer'

    if (movement.kind === 'transaction' && movement.tx) {
      const category = resolveCategoryForTransaction(movement.tx, settings.customCategories)
      title = category.label
      subtitle = [movement.note, accountName(movement.accountId, settings.customAccounts)]
        .filter(Boolean)
        .join(' · ')
      amountText = signedAmount(movement.amount, movement.currency)
      amountClass = movement.amount >= 0 ? 'is-income' : 'is-expense'
    } else if (movement.kind === 'transfer' && movement.transfer) {
      const from = accountName(movement.transfer.fromAccountId, settings.customAccounts)
      const to = accountName(movement.transfer.toAccountId, settings.customAccounts)
      title = `Transferencia ${from} → ${to}`
      subtitle = movement.note
      if (historyFilter === 'ALL') {
        amountText = formatCurrency(movement.transfer.amount, movement.currency)
        amountClass = 'is-transfer'
      } else if (historyFilter === movement.transfer.fromAccountId) {
        amountText = `-${formatCurrency(movement.transfer.amount, movement.currency)}`
        amountClass = 'is-expense'
      } else {
        amountText = `+${formatCurrency(movement.transfer.amount, movement.currency)}`
        amountClass = 'is-income'
      }
    } else if (movement.kind === 'adjustment' && movement.adjustment) {
      title = 'Ajuste de saldo'
      subtitle = [movement.note, accountName(movement.accountId, settings.customAccounts)]
        .filter(Boolean)
        .join(' · ')
      amountText = signedAmount(movement.amount, movement.currency)
      amountClass = movement.amount >= 0 ? 'is-income' : 'is-expense'
    }

    return (
      <li key={movement.id} className="account-movement">
        <span className={`account-movement-icon ${amountClass}`} aria-hidden="true">
          <Icon size={17} />
        </span>
        <div className="account-movement-main">
          <strong>{title}</strong>
          <span>{subtitle || dateGroupLabel(movement.date)}</span>
        </div>
        <div className="account-movement-side">
          <strong className={amountClass}>{amountText}</strong>
          <small>{dateGroupLabel(movement.date)}</small>
        </div>
      </li>
    )
  }

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Cuentas</p>
          <h1 className="page-title">Tu dinero por cuenta</h1>
          <p className="page-sub">
            Mira cuánto tienes en efectivo y en tus cuentas (Nu, Nequi, Daviplata, Banco y más),
            y mueve dinero entre ellas.
          </p>
        </div>
      </header>

      <div className="accounts-stack">
        <section className="accounts-hero" aria-labelledby="accounts-total-title">
          <div className="accounts-hero-head">
            <div>
              <span className="accounts-hero-label" id="accounts-total-title">
                Dinero total
              </span>
              <strong className="accounts-total">
                {formatCurrency(totals.totalDisplay, displayCurrency)}
              </strong>
              <p className="accounts-total-sub">
                En físico: {formatCurrency(totals.cashDisplay, displayCurrency)} · En cuentas:{' '}
                {formatCurrency(totals.accountsDisplay, displayCurrency)}
              </p>
            </div>
            <div className="accounts-display" role="group" aria-label="Ver el dinero total en">
              {CURRENCY_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`accounts-display-btn ${displayCurrency === code ? 'is-active' : ''}`.trim()}
                  onClick={() => onDisplayCurrencyChange(code)}
                  aria-pressed={displayCurrency === code}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="accounts-currency-grid">
            {CURRENCY_CODES.map((code) => {
              const meta = currencyMeta(code)
              return (
                <div key={code} className="accounts-currency-tile">
                  <span className="accounts-currency-name">
                    {code} <small>{meta.name}</small>
                  </span>
                  <strong>{formatAmount(totals.total[code], code)}</strong>
                </div>
              )
            })}
          </div>
        </section>

        <div className="accounts-split">
          <div className="card accounts-split-card">
            <span className="accounts-split-icon is-cash" aria-hidden="true">
              <Banknote size={19} />
            </span>
            <div>
              <span>En físico</span>
              <strong>{formatCurrency(totals.cashDisplay, displayCurrency)}</strong>
              <small>Efectivo</small>
            </div>
          </div>
          <div className="card accounts-split-card">
            <span className="accounts-split-icon is-account" aria-hidden="true">
              <Landmark size={19} />
            </span>
            <div>
              <span>En cuentas</span>
              <strong>{formatCurrency(totals.accountsDisplay, displayCurrency)}</strong>
              <small>Tus cuentas digitales</small>
            </div>
          </div>
        </div>

        <section className="accounts-section" aria-labelledby="accounts-list-title">
          <div className="accounts-section-head">
            <div>
              <h2 id="accounts-list-title" className="section-heading">
                Cuentas y plataformas
              </h2>
              <p className="card-sub">
                Cada cuenta muestra su saldo real. Crea tus propias cuentas, mueve dinero entre
                ellas o ajusta el saldo cuando quieras.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setAccountSheet({ key: nextSheetKey() })}
            >
              <Plus size={15} aria-hidden="true" />
              Nueva cuenta
            </button>
          </div>

          <div className="account-card-list">
            {accounts.map((account) => {
              const Icon = account.icon
              const nonzero = CURRENCY_CODES.filter(
                (code) => balances[account.id][code] !== 0,
              )
              const lines = nonzero.length > 0 ? nonzero : (['COP'] as CurrencyCode[])
              const displayBalance = accountDisplayBalance(
                balances,
                account.id,
                displayCurrency,
                rates,
              )
              const showConverted = lines.some((code) => code !== displayCurrency)
              return (
                <article key={account.id} className="card account-card">
                  <div className="account-card-main">
                    <span
                      className="account-card-icon"
                      style={{
                        backgroundColor: hexToRgba(account.color, 0.14),
                        color: account.color,
                      }}
                      aria-hidden="true"
                    >
                      <Icon size={21} strokeWidth={2.2} />
                    </span>
                    <div className="account-card-info">
                      <h3>{account.name}</h3>
                      <span>{account.kind === 'cash' ? 'Dinero en físico' : 'Cuenta digital'}</span>
                    </div>
                    <span className={`account-kind-badge is-${account.kind}`}>
                      {account.kind === 'cash' ? 'Físico' : 'Cuenta'}
                    </span>
                  </div>

                  <div className="account-card-balances">
                    {lines.map((code) => (
                      <div key={code} className="account-balance-line">
                        <span>{code}</span>
                        <strong>{formatAmount(balances[account.id][code], code)}</strong>
                      </div>
                    ))}
                    {showConverted ? (
                      <small className="account-balance-converted">
                        ≈ {formatCurrency(displayBalance, displayCurrency)}
                      </small>
                    ) : null}
                  </div>

                  <div className="account-card-actions">
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() =>
                        setTransferSheet({
                          fromAccountId: account.id,
                          key: nextSheetKey(),
                        })
                      }
                    >
                      <ArrowLeftRight size={15} aria-hidden="true" />
                      Transferir
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setAdjustSheet({ accountId: account.id, key: nextSheetKey() })
                      }
                    >
                      <SlidersHorizontal size={15} aria-hidden="true" />
                      Ajustar saldo
                    </button>
                    {account.custom ? (
                      <>
                        <span className="account-card-spacer" />
                        <button
                          type="button"
                          className="mini-icon-btn"
                          onClick={() => {
                            const custom = settings.customAccounts.find(
                              (item) => item.id === account.id,
                            )
                            if (custom) {
                              setAccountSheet({ initial: custom, key: nextSheetKey() })
                            }
                          }}
                          aria-label={`Editar cuenta ${account.name}`}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="mini-icon-btn is-danger"
                          onClick={() => {
                            const custom = settings.customAccounts.find(
                              (item) => item.id === account.id,
                            )
                            if (custom) setDeleteTarget(custom)
                          }}
                          aria-label={`Eliminar cuenta ${account.name}`}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <section className="card account-history-card" aria-labelledby="account-history-title">
          <div className="card-head">
            <div>
              <h2 id="account-history-title" className="card-title">
                <span className="title-icon">
                  <ArrowLeftRight size={17} aria-hidden="true" />
                </span>
                Trazabilidad de movimientos
              </h2>
              <p className="card-sub">
                Ingresos, gastos, transferencias y ajustes que afectan tus cuentas.
              </p>
            </div>
          </div>

          <div className="account-history-filter">
            <label className="field-label" htmlFor="account-history-filter">
              Filtrar por cuenta
            </label>
            <div className="select-wrap">
              <select
                id="account-history-filter"
                className="input select-input"
                value={historyFilter}
                onChange={(event) =>
                  setHistoryFilter(event.target.value as AccountId | 'ALL')
                }
              >
                <option value="ALL">Todas las cuentas</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="select-caret" aria-hidden="true" />
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <div className="empty-inline">
              <span className="empty-inline-icon" aria-hidden="true">
                <ReceiptText size={22} />
              </span>
              <p>Aún no hay movimientos en tus cuentas.</p>
              <button type="button" className="btn btn-soft btn-sm" onClick={onOpenQuickAdd}>
                Registrar movimiento
              </button>
            </div>
          ) : (
            <ul className="account-movement-list">{filteredMovements.map(renderMovement)}</ul>
          )}
        </section>
      </div>

      {transferSheet ? (
        <TransferSheet
          key={transferSheet.key}
          balances={balances}
          customAccounts={settings.customAccounts}
          initialFrom={transferSheet.fromAccountId}
          onSubmit={handleTransferSubmit}
          onClose={() => setTransferSheet(null)}
        />
      ) : null}

      {adjustSheet ? (
        <AdjustSheet
          key={adjustSheet.key}
          accountId={adjustSheet.accountId}
          balances={balances}
          customAccounts={settings.customAccounts}
          onSubmit={handleAdjustSubmit}
          onClose={() => setAdjustSheet(null)}
        />
      ) : null}

      {accountSheet ? (
        <AccountSheet
          key={accountSheet.key}
          initial={accountSheet.initial}
          onSubmit={handleAccountSubmit}
          onClose={() => setAccountSheet(null)}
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
              Se eliminará la cuenta <strong>“{deleteTarget.name}”</strong>. Sus movimientos,
              transferencias y ajustes se moverán a <strong>“Otro”</strong>. Esta acción no se
              puede deshacer.
            </p>
          }
        />
      ) : null}
    </div>
  )
}
