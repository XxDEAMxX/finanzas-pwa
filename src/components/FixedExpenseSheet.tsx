import { useId, useState, type FormEvent } from 'react'
import { Check, ChevronDown, CircleAlert, X } from 'lucide-react'
import type { FixedExpense } from '../types'
import type { CategoryDef } from '../lib/categories'
import { AmountInput } from './AmountInput'
import { Sheet } from './Sheet'

interface FixedExpenseSheetProps {
  categories: CategoryDef[]
  initial?: FixedExpense
  onSubmit: (data: Omit<FixedExpense, 'id'>, id?: string) => Promise<string | null>
  onClose: () => void
}

export function FixedExpenseSheet({
  categories,
  initial,
  onSubmit,
  onClose,
}: FixedExpenseSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const editing = Boolean(initial)
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? categories[0]?.id ?? '',
  )
  const [amountDigits, setAmountDigits] = useState(
    initial ? String(initial.amount) : '',
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    if (!categoryId) {
      setError('Elige una categoría.')
      return
    }
    const amount = Number(amountDigits || '0')
    if (!(amount > 0)) {
      setError('Ingresa un monto mayor a 0.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const message = await onSubmit({ categoryId, amount }, initial?.id)
      if (message) setError(message)
      else onClose()
    } catch {
      setError('No se pudo guardar el gasto fijo. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="category-sheet fixed-expense-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Presupuesto</p>
          <h2 id={titleId} className="sheet-title">
            {editing ? 'Editar gasto fijo' : 'Nuevo gasto fijo'}
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-category`}>
              Categoría
            </label>
            <div className="select-wrap">
              <select
                id={`${baseId}-category`}
                className="input select-input"
                value={categoryId}
                onChange={(event) => {
                  setCategoryId(event.target.value)
                  if (error) setError(null)
                }}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="select-caret" aria-hidden="true" />
            </div>
          </div>

          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-amount`}>
              Monto mensual
            </label>
            <AmountInput
              id={`${baseId}-amount`}
              compact
              value={amountDigits}
              onChange={(raw) => {
                setAmountDigits(raw)
                if (error) setError(null)
              }}
              ariaLabel="Monto mensual del gasto fijo"
              placeholder="0"
              decimals={0}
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
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Agregar gasto fijo'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
