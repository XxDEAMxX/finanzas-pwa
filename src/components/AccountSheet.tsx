import { useId, useState, type FormEvent } from 'react'
import { Banknote, Check, CircleAlert, Landmark, X } from 'lucide-react'
import type { AccountKind, CustomAccount } from '../types'
import {
  CUSTOM_COLOR_OPTIONS,
  CUSTOM_ICON_OPTIONS,
  getCustomIcon,
} from '../lib/categories'
import { hexToRgba } from '../lib/color'
import { Sheet } from './Sheet'

interface AccountSheetProps {
  initial?: CustomAccount
  /** Devuelve un mensaje de error o null si se guardó correctamente. */
  onSubmit: (data: Omit<CustomAccount, 'id'>, id?: string) => Promise<string | null>
  onClose: () => void
}

const DEFAULTS: Record<AccountKind, { icon: string; color: string }> = {
  account: { icon: 'wallet', color: '#2563EB' },
  cash: { icon: 'banknote', color: '#65A30D' },
}

export function AccountSheet({ initial, onSubmit, onClose }: AccountSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const editing = Boolean(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(initial?.kind ?? 'account')
  const [icon, setIcon] = useState(initial?.icon ?? DEFAULTS.account.icon)
  const [color, setColor] = useState(initial?.color ?? DEFAULTS.account.color)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const PreviewIcon = getCustomIcon(icon)
  const previewName = name.trim() || 'Nombre de la cuenta'

  const handleKindChange = (next: AccountKind) => {
    if (next === kind) return
    setKind(next)
    if (!editing) {
      setIcon(DEFAULTS[next].icon)
      setColor(DEFAULTS[next].color)
    }
    setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const clean = name.trim().replace(/\s+/g, ' ')
    if (!clean) {
      setError('Escribe un nombre para la cuenta.')
      return
    }
    if (clean.length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const message = await onSubmit({ name: clean, kind, icon, color }, initial?.id)
      if (message) setError(message)
      else onClose()
    } catch {
      setError('No se pudo guardar la cuenta. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="category-sheet account-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Cuentas</p>
          <h2 id={titleId} className="sheet-title">
            {editing ? 'Editar cuenta' : 'Nueva cuenta'}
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
              <strong>{previewName}</strong>
              <span>{kind === 'cash' ? 'Dinero en físico' : 'Cuenta digital'}</span>
            </div>
          </div>

          <div className="form-block">
            <span className="field-label" id={`${baseId}-kind`}>
              Tipo de cuenta
            </span>
            <div className="segmented segmented-origin" role="group" aria-labelledby={`${baseId}-kind`}>
              <button
                type="button"
                className={`seg-btn ${kind === 'account' ? 'is-active is-dark' : ''}`.trim()}
                onClick={() => handleKindChange('account')}
                aria-pressed={kind === 'account'}
              >
                <Landmark size={16} aria-hidden="true" />
                Cuenta
              </button>
              <button
                type="button"
                className={`seg-btn ${kind === 'cash' ? 'is-active is-dark' : ''}`.trim()}
                onClick={() => handleKindChange('cash')}
                aria-pressed={kind === 'cash'}
              >
                <Banknote size={16} aria-hidden="true" />
                Efectivo
              </button>
            </div>
            <p className="field-hint">
              Elige <strong>Cuenta</strong> para plataformas o bancos, o <strong>Efectivo</strong>{' '}
              si guardas dinero físico.
            </p>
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
              maxLength={32}
              placeholder="Ej: Bancolombia, PayPal, Zelle, Daviplata…"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (error) setError(null)
              }}
            />
            <p className="field-hint">Máximo 32 caracteres.</p>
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
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear cuenta'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
