import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react'
import {
  Briefcase,
  Check,
  CircleAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
  X,
} from 'lucide-react'
import type {
  CurrencyCode,
  CustomAccount,
  CustomCategory,
  ExpenseScope,
  PaymentMethod,
  Transaction,
  TxFormSeed,
  TxType,
} from '../types'
import {
  categoriesFor,
  defaultCategoryId,
  resolveCategoryForTransaction,
} from '../lib/categories'
import {
  accountForPaymentMethod,
  allAccounts,
  isAccountId,
  paymentMethodForAccount,
} from '../lib/accounts'
import { hexToRgba } from '../lib/color'
import {
  CURRENCY_CODES,
  amountToInputValue,
  currencyMeta,
  parseCurrencyAmount,
  rebaseAmountValue,
} from '../lib/currencies'
import { isValidDateKey, todayKey, yesterdayKey } from '../lib/dates'
import { newId } from '../lib/validate'
import { AmountInput } from './AmountInput'
import { Sheet } from './Sheet'

interface TransactionSheetProps {
  initial?: Transaction
  seed?: TxFormSeed
  customCategories: CustomCategory[]
  customAccounts: CustomAccount[]
  onSave: (tx: Transaction) => void
  onDelete?: (tx: Transaction) => void
  onClose: () => void
}

function paymentFor(type: TxType, isUber: boolean): PaymentMethod {
  if (type === 'income' && isUber) return 'transferencia'
  return 'efectivo'
}

export function TransactionSheet({
  initial,
  seed,
  customCategories,
  customAccounts,
  onSave,
  onDelete,
  onClose,
}: TransactionSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const amountRef = useRef<HTMLInputElement>(null)

  const initialValues = useMemo(() => {
    if (initial) {
      const cat = resolveCategoryForTransaction(initial, customCategories)
      const currency: CurrencyCode = initial.currency ?? 'COP'
      const accountId =
        initial.accountId && isAccountId(initial.accountId, customAccounts)
          ? initial.accountId
          : accountForPaymentMethod(initial.paymentMethod)
      return {
        type: initial.type,
        scope: initial.scope ?? 'personal',
        category: cat.id,
        currency,
        amount: amountToInputValue(initial.amount, currency),
        date: initial.date,
        description: initial.description,
        accountId,
      }
    }
    const type: TxType = seed?.type ?? 'expense'
    const scope: ExpenseScope = seed?.scope ?? 'personal'
    const currency: CurrencyCode = seed?.currency ?? 'COP'
    const allowed = categoriesFor({ type, scope, custom: customCategories })
    const category =
      seed?.category && allowed.some((c) => c.id === seed.category)
        ? seed.category
        : defaultCategoryId({ type, scope, source: seed?.source })
    const paymentMethod =
      seed?.paymentMethod ?? paymentFor(type, category === 'uber_viajes')
    return {
      type,
      scope,
      category,
      currency,
      amount: '',
      date: seed?.date ?? todayKey(),
      description: '',
      accountId: accountForPaymentMethod(paymentMethod),
    }
  }, [initial, seed, customCategories, customAccounts])

  const [type, setType] = useState<TxType>(initialValues.type)
  const [scope, setScope] = useState<ExpenseScope>(initialValues.scope)
  const [category, setCategory] = useState(initialValues.category)
  const [currency, setCurrency] = useState<CurrencyCode>(initialValues.currency)
  const [amount, setAmount] = useState(initialValues.amount)
  const [date, setDate] = useState(initialValues.date)
  const [description, setDescription] = useState(initialValues.description)
  const [accountId, setAccountId] = useState(initialValues.accountId)
  const [error, setError] = useState<string | null>(null)
  const [invalidField, setInvalidField] = useState<string | null>(null)

  const categories = useMemo(
    () => categoriesFor({ type, scope, custom: customCategories }),
    [type, scope, customCategories],
  )
  const accounts = useMemo(() => allAccounts(customAccounts), [customAccounts])
  const isUber = type === 'income' && category === 'uber_viajes'
  const editing = Boolean(initial)

  const clearError = () => {
    if (error) setError(null)
    if (invalidField) setInvalidField(null)
  }

  const handleTypeChange = (next: TxType) => {
    if (next === type) return
    clearError()
    setType(next)
    if (next === 'income') {
      setScope('personal')
      setCategory('otros_ingresos')
      setAccountId('cash')
    } else {
      setScope('personal')
      setCategory(defaultCategoryId({ type: 'expense', scope: 'personal' }))
      setAccountId('cash')
    }
  }

  const handleScopeChange = (next: ExpenseScope) => {
    if (next === scope) return
    clearError()
    setScope(next)
    setCategory(defaultCategoryId({ type: 'expense', scope: next }))
  }

  const handleCurrencyChange = (next: CurrencyCode) => {
    if (next === currency) return
    clearError()
    setAmount((prev) => rebaseAmountValue(prev, currency, next))
    setCurrency(next)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const amountNumber = parseCurrencyAmount(amount, currency)
    if (!(amountNumber > 0)) {
      setError('Ingresa un monto mayor a 0 para poder guardar el movimiento.')
      setInvalidField('amount')
      amountRef.current?.focus()
      return
    }
    if (!isValidDateKey(date)) {
      setError('Selecciona una fecha válida.')
      setInvalidField('date')
      return
    }

    const allowed = categoriesFor({ type, scope, custom: customCategories })
    const finalCategory = allowed.some((c) => c.id === category)
      ? category
      : defaultCategoryId({ type, scope })
    const now = new Date().toISOString()

    const paymentMethod = paymentMethodForAccount(accountId)
    const tx: Transaction = {
      id: initial?.id ?? newId(),
      type,
      amount: amountNumber,
      currency,
      date,
      category: finalCategory,
      description: description.trim().slice(0, 140),
      paymentMethod,
      accountId,
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    }
    if (type === 'income') tx.source = isUber ? 'uber' : 'other'
    else tx.scope = scope
    onSave(tx)
  }

  const saveLabel = editing
    ? 'Guardar cambios'
    : type === 'income'
      ? isUber
        ? 'Guardar ingreso de Uber'
        : 'Guardar ingreso'
      : 'Guardar gasto'

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="tx-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">{editing ? 'Editando movimiento' : 'Nuevo movimiento'}</p>
          <h2 id={titleId} className="sheet-title">
            {editing ? 'Edita los datos' : type === 'income' ? 'Registra tu ingreso' : 'Registra tu gasto'}
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <div className="segmented segmented-type" role="group" aria-label="Tipo de movimiento">
            <button
              type="button"
              className={`seg-btn ${type === 'expense' ? 'is-active is-expense' : ''}`.trim()}
              onClick={() => handleTypeChange('expense')}
              aria-pressed={type === 'expense'}
            >
              <TrendingDown size={16} aria-hidden="true" />
              Gasto
            </button>
            <button
              type="button"
              className={`seg-btn ${type === 'income' ? 'is-active is-income' : ''}`.trim()}
              onClick={() => handleTypeChange('income')}
              aria-pressed={type === 'income'}
            >
              <TrendingUp size={16} aria-hidden="true" />
              Ingreso
            </button>
          </div>

          <div className={`amount-block ${invalidField === 'amount' ? 'has-error' : ''}`.trim()}>
            <div className="amount-head">
              <label className="field-label" htmlFor={`${baseId}-amount`}>
                Monto en {currencyMeta(currency).name.toLowerCase()}
              </label>
              <div className="currency-chips" role="group" aria-label="Moneda del movimiento">
                {CURRENCY_CODES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`currency-chip ${currency === code ? 'is-active' : ''}`.trim()}
                    onClick={() => handleCurrencyChange(code)}
                    aria-pressed={currency === code}
                    aria-label={`Moneda ${code} — ${currencyMeta(code).name}`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
            <div className="amount-field">
              <AmountInput
                id={`${baseId}-amount`}
                value={amount}
                onChange={(raw) => {
                  setAmount(raw)
                  clearError()
                }}
                inputRef={amountRef}
                invalid={invalidField === 'amount'}
                ariaLabel="Monto"
                decimals={currency === 'COP' ? 0 : 2}
                symbol={currencyMeta(currency).symbol}
              />
            </div>
            <p className="field-hint">
              {type === 'income'
                ? isUber
                  ? 'Escribe el monto neto que recibiste de Uber (después de la comisión).'
                  : 'Escribe el monto que recibiste.'
                : 'Escribe cuánto pagaste.'}
            </p>
          </div>

          {type === 'expense' ? (
            <div className="form-block">
              <span className="field-label" id={`${baseId}-origin`}>
                ¿Para qué fue?
              </span>
              <div
                className="segmented segmented-origin"
                role="group"
                aria-labelledby={`${baseId}-origin`}
              >
                <button
                  type="button"
                  className={`seg-btn ${scope === 'personal' ? 'is-active is-dark' : ''}`.trim()}
                  onClick={() => handleScopeChange('personal')}
                  aria-pressed={scope === 'personal'}
                >
                  <User size={16} aria-hidden="true" />
                  Personal
                </button>
                <button
                  type="button"
                  className={`seg-btn ${scope === 'work' ? 'is-active is-dark' : ''}`.trim()}
                  onClick={() => handleScopeChange('work')}
                  aria-pressed={scope === 'work'}
                >
                  <Briefcase size={16} aria-hidden="true" />
                  Trabajo Uber
                </button>
              </div>
              {scope === 'work' ? (
                <p className="field-hint field-hint-tight">
                  Se descuenta de tus ingresos de Uber para calcular tu ganancia real.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="form-block">
            <span className="field-label" id={`${baseId}-category`}>
              Categoría
            </span>
            <div className="cat-grid" role="group" aria-labelledby={`${baseId}-category`}>
              {categories.map((cat) => {
                const Icon = cat.icon
                const selected = category === cat.id
                const style = { '--cat-color': cat.color } as CSSProperties
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`cat-chip ${selected ? 'is-selected' : ''}`.trim()}
                    style={
                      selected
                        ? {
                            ...style,
                            borderColor: cat.color,
                            backgroundColor: hexToRgba(cat.color, 0.1),
                          }
                        : style
                    }
                    onClick={() => {
                      setCategory(cat.id)
                      clearError()
                    }}
                    aria-pressed={selected}
                  >
                    <span
                      className="cat-chip-icon"
                      style={{
                        backgroundColor: hexToRgba(cat.color, 0.14),
                        color: cat.color,
                      }}
                      aria-hidden="true"
                    >
                      <Icon size={17} strokeWidth={2.2} />
                    </span>
                    <span className="cat-chip-label">{cat.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {isUber ? (
            <p className="field-hint field-hint-tight uber-trip-hint">
              Cada ingreso que registres en la categoría Uber cuenta como un viaje. El promedio
              por viaje se calcula automáticamente.
            </p>
          ) : null}

          <div className="form-block">
            <div className="label-row">
              <label className="field-label" htmlFor={`${baseId}-date`}>
                Fecha
              </label>
              <div className="mini-chips">
                <button
                  type="button"
                  className={`mini-chip ${date === todayKey() ? 'is-active' : ''}`.trim()}
                  onClick={() => {
                    setDate(todayKey())
                    clearError()
                  }}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  className={`mini-chip ${date === yesterdayKey() ? 'is-active' : ''}`.trim()}
                  onClick={() => {
                    setDate(yesterdayKey())
                    clearError()
                  }}
                >
                  Ayer
                </button>
              </div>
            </div>
            <input
              id={`${baseId}-date`}
              className={`input date-input ${invalidField === 'date' ? 'is-invalid' : ''}`.trim()}
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value)
                clearError()
              }}
              aria-invalid={invalidField === 'date' || undefined}
            />
          </div>

          <div className="form-block">
            <span className="field-label" id={`${baseId}-method`}>
              {type === 'income' ? '¿En qué cuenta recibiste el pago?' : '¿Con qué cuenta pagaste?'}
            </span>
            <div className="method-chips" role="group" aria-labelledby={`${baseId}-method`}>
              {accounts.map((account) => {
                const AccountIcon = account.icon
                const selected = accountId === account.id
                return (
                  <button
                    key={account.id}
                    type="button"
                    className={`method-chip ${selected ? 'is-selected' : ''}`.trim()}
                    onClick={() => setAccountId(account.id)}
                    aria-pressed={selected}
                  >
                    <AccountIcon size={14} strokeWidth={2.2} aria-hidden="true" />
                    {account.name}
                  </button>
                )
              })}
            </div>
            <p className="field-hint">
              ¿No aparece tu cuenta? Créala en la pestaña <strong>Cuentas</strong>.
            </p>
          </div>

          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-description`}>
              Descripción <span className="optional">opcional</span>
            </label>
            <input
              id={`${baseId}-description`}
              className="input"
              type="text"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={140}
              placeholder={
                isUber
                  ? 'Ej: centro → norte'
                  : type === 'income'
                    ? 'Ej: quincena, venta de…'
                    : scope === 'work'
                      ? 'Ej: tanqueada, cambio de aceite'
                      : 'Ej: almuerzo, mercado, arriendo'
              }
              value={description}
              onChange={(event) => setDescription(event.target.value)}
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
            {editing && onDelete && initial ? (
              <button
                type="button"
                className="btn btn-delete"
                onClick={() => onDelete(initial)}
              >
                <Trash2 size={17} aria-hidden="true" />
                Eliminar
              </button>
            ) : null}
            <button type="submit" className="btn btn-primary btn-save">
              <Check size={18} aria-hidden="true" />
              {saveLabel}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
