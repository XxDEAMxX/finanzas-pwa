import { useId, useState, type FormEvent } from 'react'
import { Check, CircleAlert, TrendingDown, TrendingUp, X } from 'lucide-react'
import type { CustomCategory, TxType } from '../types'
import {
  CUSTOM_COLOR_OPTIONS,
  CUSTOM_ICON_OPTIONS,
  getCustomIcon,
} from '../lib/categories'
import { hexToRgba } from '../lib/color'
import { Sheet } from './Sheet'

interface CategorySheetProps {
  initialType: TxType
  initial?: CustomCategory
  /** Devuelve un mensaje de error o null si se guardó correctamente. */
  onSubmit: (data: Omit<CustomCategory, 'id'>, id?: string) => Promise<string | null>
  onClose: () => void
}

const DEFAULT_EXPENSE = { icon: 'tag', color: '#E5484D' }
const DEFAULT_INCOME = { icon: 'banknote', color: '#059669' }

export function CategorySheet({
  initialType,
  initial,
  onSubmit,
  onClose,
}: CategorySheetProps) {
  const titleId = useId()
  const baseId = useId()
  const editing = Boolean(initial)
  const [type, setType] = useState<TxType>(initial?.type ?? initialType)
  const [label, setLabel] = useState(initial?.label ?? '')
  const [icon, setIcon] = useState(
    initial?.icon ?? (initialType === 'income' ? DEFAULT_INCOME.icon : DEFAULT_EXPENSE.icon),
  )
  const [color, setColor] = useState(
    initial?.color ?? (initialType === 'income' ? DEFAULT_INCOME.color : DEFAULT_EXPENSE.color),
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const PreviewIcon = getCustomIcon(icon)
  const previewLabel = label.trim() || 'Nombre de la categoría'

  const handleTypeChange = (next: TxType) => {
    if (editing || next === type) return
    setType(next)
    const defaults = next === 'income' ? DEFAULT_INCOME : DEFAULT_EXPENSE
    setIcon(defaults.icon)
    setColor(defaults.color)
    setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const clean = label.trim().replace(/\s+/g, ' ')
    if (!clean) {
      setError('Escribe un nombre para la categoría.')
      return
    }
    if (clean.length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const message = await onSubmit({ label: clean, type, icon, color }, initial?.id)
      if (message) setError(message)
      else onClose()
    } catch {
      setError('No se pudo guardar la categoría. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="category-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Categorías</p>
          <h2 id={titleId} className="sheet-title">
            {editing ? 'Editar categoría' : 'Nueva categoría'}
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body category-body">
          <div className="category-preview" aria-hidden="true">
            <span
              className="category-preview-icon"
              style={{ backgroundColor: hexToRgba(color, 0.14), color }}
            >
              <PreviewIcon size={22} strokeWidth={2.2} />
            </span>
            <div className="category-preview-text">
              <strong>{previewLabel}</strong>
              <span>{type === 'income' ? 'Ingreso' : 'Gasto'}</span>
            </div>
          </div>

          <div className="form-block">
            <span className="field-label" id={`${baseId}-type`}>
              Tipo
            </span>
            <div className="segmented segmented-origin" role="group" aria-labelledby={`${baseId}-type`}>
              <button
                type="button"
                className={`seg-btn ${type === 'expense' ? 'is-active is-expense' : ''}`.trim()}
                onClick={() => handleTypeChange('expense')}
                aria-pressed={type === 'expense'}
                disabled={editing}
              >
                <TrendingDown size={16} aria-hidden="true" />
                Gasto
              </button>
              <button
                type="button"
                className={`seg-btn ${type === 'income' ? 'is-active is-income' : ''}`.trim()}
                onClick={() => handleTypeChange('income')}
                aria-pressed={type === 'income'}
                disabled={editing}
              >
                <TrendingUp size={16} aria-hidden="true" />
                Ingreso
              </button>
            </div>
            {editing ? (
              <p className="field-hint field-hint-tight">
                El tipo de una categoría existente no se puede cambiar.
              </p>
            ) : null}
          </div>

          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-name`}>
              Nombre
            </label>
            <input
              id={`${baseId}-name`}
              className={`input ${error ? 'is-invalid' : ''}`.trim()}
              type="text"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={24}
              placeholder={
                type === 'income'
                  ? 'Ej: Freelance, Arriendos, Regalías…'
                  : 'Ej: Mascotas, Gimnasio, Café…'
              }
              value={label}
              onChange={(event) => {
                setLabel(event.target.value)
                if (error) setError(null)
              }}
            />
            <p className="field-hint">Máximo 24 caracteres.</p>
          </div>

          <div className="form-block">
            <span className="field-label" id={`${baseId}-icon`}>
              Ícono
            </span>
            <div className="icon-picker" role="group" aria-labelledby={`${baseId}-icon`}>
              {CUSTOM_ICON_OPTIONS.map((option) => {
                const OptionIcon = option.icon
                const selected = option.id === icon
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`icon-option ${selected ? 'is-selected' : ''}`.trim()}
                    style={
                      selected
                        ? { backgroundColor: color, borderColor: color, color: '#ffffff' }
                        : undefined
                    }
                    onClick={() => {
                      setIcon(option.id)
                      setError(null)
                    }}
                    aria-label={`Ícono ${option.id}`}
                    aria-pressed={selected}
                  >
                    <OptionIcon size={18} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                )
              })}
            </div>
          </div>

          <div className="form-block">
            <span className="field-label" id={`${baseId}-color`}>
              Color
            </span>
            <div className="color-picker" role="group" aria-labelledby={`${baseId}-color`}>
              {CUSTOM_COLOR_OPTIONS.map((option) => {
                const selected = option.toLowerCase() === color.toLowerCase()
                return (
                  <button
                    key={option}
                    type="button"
                    className={`color-option ${selected ? 'is-selected' : ''}`.trim()}
                    style={{ backgroundColor: option }}
                    onClick={() => {
                      setColor(option)
                      setError(null)
                    }}
                    aria-label={`Color ${option}`}
                    aria-pressed={selected}
                  >
                    {selected ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : null}
                  </button>
                )
              })}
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
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear categoría'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
