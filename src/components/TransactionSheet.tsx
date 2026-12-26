import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react'
import {
  Bike,
  Briefcase,
  Check,
  CircleAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
  Wallet,
  X,
} from 'lucide-react'
import type {
  ExpenseScope,
  IncomeSource,
  PaymentMethod,
  Transaction,
  TxFormSeed,
  TxType,
} from '../types'
import {
  PAYMENT_METHODS,
  categoriesFor,
  defaultCategoryId,
  resolveCategoryForTransaction,
} from '../lib/categories'
import { hexToRgba } from '../lib/color'
import { isValidDateKey, todayKey, yesterdayKey } from '../lib/dates'
import {
  digitsToNumber,
  parseDecimalInput,
  sanitizeDigits,
} from '../lib/format'
import { newId } from '../lib/validate'
import { AmountInput } from './AmountInput'
import { Sheet } from './Sheet'

interface TransactionSheetProps {
  initial?: Transaction
  seed?: TxFormSeed
  onSave: (tx: Transaction) => void
  onDelete?: (tx: Transaction) => void
  onClose: () => void
}

function paymentFor(type: TxType, source: IncomeSource): PaymentMethod {
  if (type === 'income' && source === 'uber') return 'transferencia'
  return 'efectivo'
}

function sanitizeHoursInput(raw: string): string {
  const cleaned = raw.replace('.', ',').replace(/[^\d,]/g, '')
  const firstComma = cleaned.indexOf(',')
  if (firstComma === -1) return cleaned.slice(0, 2)
  const intPart = cleaned.slice(0, firstComma).slice(0, 2)
  const decPart = cleaned.slice(firstComma + 1).replace(/,/g, '').slice(0, 2)
  return `${intPart},${decPart}`
}

export function TransactionSheet({
  initial,
  seed,
  onSave,
  onDelete,
  onClose,
}: TransactionSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const amountRef = useRef<HTMLInputElement>(null)

  const initialValues = useMemo(() => {
    if (initial) {
      const cat = resolveCategoryForTransaction(initial)
      return {
        type: initial.type,
        source: initial.source ?? 'other',
        scope: initial.scope ?? 'personal',
        category: cat.id,
        amount: String(initial.amount),
        date: initial.date,
        description: initial.description,
        paymentMethod: initial.paymentMethod,
        trips: initial.trips ? String(initial.trips) : '',
        hours: initial.hours ? String(initial.hours).replace('.', ',') : '',
      }
    }
    const type: TxType = seed?.type ?? 'expense'
    const source: IncomeSource = seed?.source ?? 'uber'
    const scope: ExpenseScope = seed?.scope ?? 'personal'
    const allowed = categoriesFor({ type, source, scope })
    const category =
      seed?.category && allowed.some((c) => c.id === seed.category)
        ? seed.category
        : defaultCategoryId({ type, source, scope })
    return {
      type,
      source,
      scope,
      category,
      amount: '',
      date: seed?.date ?? todayKey(),
      description: '',
      paymentMethod: seed?.paymentMethod ?? paymentFor(type, source),
      trips: '',
      hours: '',
    }
  }, [initial, seed])

  const [type, setType] = useState<TxType>(initialValues.type)
  const [source, setSource] = useState<IncomeSource>(initialValues.source)
  const [scope, setScope] = useState<ExpenseScope>(initialValues.scope)
  const [category, setCategory] = useState(initialValues.category)
  const [amount, setAmount] = useState(initialValues.amount)
  const [date, setDate] = useState(initialValues.date)
  const [description, setDescription] = useState(initialValues.description)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialValues.paymentMethod,
  )
  const [trips, setTrips] = useState(initialValues.trips)
  const [hours, setHours] = useState(initialValues.hours)
  const [error, setError] = useState<string | null>(null)
  const [invalidField, setInvalidField] = useState<string | null>(null)

  const categories = useMemo(
    () => categoriesFor({ type, source, scope }),
    [type, source, scope],
  )
  const isUber = type === 'income' && source === 'uber'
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
      setSource('uber')
      setScope('personal')
      setCategory(defaultCategoryId({ type: 'income', source: 'uber' }))
      setPaymentMethod('transferencia')
    } else {
      setSource('other')
      setScope('personal')
      setCategory(defaultCategoryId({ type: 'expense', scope: 'personal' }))
      setPaymentMethod('efectivo')
    }
  }

  const handleSourceChange = (next: IncomeSource) => {
    if (next === source) return
    clearError()
    setSource(next)
    setCategory(defaultCategoryId({ type: 'income', source: next }))
    setPaymentMethod(paymentFor('income', next))
  }

  const handleScopeChange = (next: ExpenseScope) => {
    if (next === scope) return
    clearError()
    setScope(next)
    setCategory(defaultCategoryId({ type: 'expense', scope: next }))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const amountNumber = digitsToNumber(amount)
    if (amountNumber <= 0) {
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

    let tripsNumber: number | undefined
    if (isUber && trips.trim()) {
      const parsedTrips = Number(trips)
      if (!Number.isInteger(parsedTrips) || parsedTrips <= 0 || parsedTrips > 1000) {
        setError('Los viajes deben ser un número entero entre 1 y 1000.')
        setInvalidField('trips')
        return
      }
      tripsNumber = parsedTrips
    }

    let hoursNumber: number | undefined
    if (isUber && hours.trim()) {
      const parsedHours = parseDecimalInput(hours)
      if (!Number.isFinite(parsedHours) || parsedHours <= 0 || parsedHours > 24) {
        setError('Las horas deben estar entre 0 y 24 (por ejemplo, 6,5).')
        setInvalidField('hours')
        return
      }
      hoursNumber = Math.round(parsedHours * 100) / 100
    }

    const allowed = categoriesFor({ type, source, scope })
    const finalCategory = allowed.some((c) => c.id === category)
      ? category
      : defaultCategoryId({ type, source, scope })
    const now = new Date().toISOString()

    const tx: Transaction = {
      id: initial?.id ?? newId(),
      type,
      amount: amountNumber,
      date,
      category: finalCategory,
      description: description.trim().slice(0, 140),
      paymentMethod,
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    }
    if (type === 'income') {
      tx.source = source
      if (source === 'uber') {
        if (tripsNumber !== undefined) tx.trips = tripsNumber
        if (hoursNumber !== undefined) tx.hours = hoursNumber
      }
    } else {
      tx.scope = scope
    }
    onSave(tx)
  }

  const saveLabel = editing
    ? 'Guardar cambios'
    : type === 'income'
      ? isUber
        ? 'Guardar ingreso Uber Moto'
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
            <label className="field-label" htmlFor={`${baseId}-amount`}>
              Monto en pesos colombianos
            </label>
            <div className="amount-field">
              <AmountInput
                id={`${baseId}-amount`}
                value={amount}
                onChange={(digits) => {
                  setAmount(digits)
                  clearError()
                }}
                inputRef={amountRef}
                invalid={invalidField === 'amount'}
                ariaLabel="Monto"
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

          <div className="form-block">
            <span className="field-label" id={`${baseId}-origin`}>
              {type === 'income' ? '¿De dónde viene?' : '¿Para qué fue?'}
            </span>
            {type === 'income' ? (
              <div className="segmented segmented-origin" role="group" aria-labelledby={`${baseId}-origin`}>
                <button
                  type="button"
                  className={`seg-btn ${source === 'uber' ? 'is-active is-uber' : ''}`.trim()}
                  onClick={() => handleSourceChange('uber')}
                  aria-pressed={source === 'uber'}
                >
                  <Bike size={17} aria-hidden="true" />
                  Uber Moto
                </button>
                <button
                  type="button"
                  className={`seg-btn ${source === 'other' ? 'is-active is-income' : ''}`.trim()}
                  onClick={() => handleSourceChange('other')}
                  aria-pressed={source === 'other'}
                >
                  <Wallet size={17} aria-hidden="true" />
                  Otro ingreso
                </button>
              </div>
            ) : (
              <>
                <div className="segmented segmented-origin" role="group" aria-labelledby={`${baseId}-origin`}>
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
                    Trabajo Uber Moto
                  </button>
                </div>
                {scope === 'work' ? (
                  <p className="field-hint field-hint-tight">
                    Se resta de tus ingresos Uber Moto para calcular tu ganancia real.
                  </p>
                ) : null}
              </>
            )}
          </div>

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
            <div className="form-block">
              <div className="two-col">
                <div className="field-col">
                  <label className="field-label" htmlFor={`${baseId}-trips`}>
                    Viajes <span className="optional">opcional</span>
                  </label>
                  <input
                    id={`${baseId}-trips`}
                    className={`input ${invalidField === 'trips' ? 'is-invalid' : ''}`.trim()}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    enterKeyHint="next"
                    placeholder="Ej: 12"
                    value={trips}
                    onChange={(event) => {
                      setTrips(sanitizeDigits(event.target.value, 4))
                      clearError()
                    }}
                    aria-invalid={invalidField === 'trips' || undefined}
                  />
                </div>
                <div className="field-col">
                  <label className="field-label" htmlFor={`${baseId}-hours`}>
                    Horas conectado <span className="optional">opcional</span>
                  </label>
                  <div className="input-with-suffix">
                    <input
                      id={`${baseId}-hours`}
                      className={`input ${invalidField === 'hours' ? 'is-invalid' : ''}`.trim()}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      enterKeyHint="next"
                      placeholder="Ej: 6,5"
                      value={hours}
                      onChange={(event) => {
                        setHours(sanitizeHoursInput(event.target.value))
                        clearError()
                      }}
                      aria-invalid={invalidField === 'hours' || undefined}
                    />
                    <span aria-hidden="true">h</span>
                  </div>
                </div>
              </div>
              <p className="field-hint field-hint-tight">
                Con estos datos calculamos tu promedio por viaje y por hora.
              </p>
            </div>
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
              {type === 'income' ? '¿Cómo recibiste el pago?' : '¿Cómo pagaste?'}
            </span>
            <div className="method-chips" role="group" aria-labelledby={`${baseId}-method`}>
              {PAYMENT_METHODS.map((method) => (
                <button
                  key={method.id}
                  type="button"
                  className={`method-chip ${paymentMethod === method.id ? 'is-selected' : ''}`.trim()}
                  onClick={() => setPaymentMethod(method.id)}
                  aria-pressed={paymentMethod === method.id}
                >
                  {method.label}
                </button>
              ))}
            </div>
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
                  ? 'Ej: turno de la mañana'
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
