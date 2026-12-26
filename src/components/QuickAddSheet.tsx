import { useId } from 'react'
import { Bike, ChevronRight, TrendingDown, Wallet, X } from 'lucide-react'
import type { QuickAddKind } from '../types'
import { Sheet } from './Sheet'

interface QuickAddSheetProps {
  onPick: (kind: QuickAddKind) => void
  onClose: () => void
}

const OPTIONS: {
  kind: QuickAddKind
  title: string
  subtitle: string
  icon: typeof Bike
  tone: string
}[] = [
  {
    kind: 'income',
    title: 'Ingreso',
    subtitle: 'Salario, negocio, ventas, bonos, propinas…',
    icon: Wallet,
    tone: 'income',
  },
  {
    kind: 'expense',
    title: 'Gasto',
    subtitle: 'Comida, arriendo, servicios, gasolina…',
    icon: TrendingDown,
    tone: 'expense',
  },
  {
    kind: 'uber',
    title: 'Ingreso de Uber',
    subtitle: 'Viajes, bonos o propinas que recibiste de Uber',
    icon: Bike,
    tone: 'uber',
  },
]

export function QuickAddSheet({ onPick, onClose }: QuickAddSheetProps) {
  const titleId = useId()
  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="quick-add-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Registro rápido</p>
          <h2 id={titleId} className="sheet-title">
            ¿Qué vas a registrar?
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="sheet-body quick-add-body">
        <div className="quick-options">
          {OPTIONS.map((option) => {
            const Icon = option.icon
            return (
              <button
                key={option.kind}
                type="button"
                className={`quick-option quick-option-${option.tone}`}
                onClick={() => onPick(option.kind)}
              >
                <span className="quick-option-icon" aria-hidden="true">
                  <Icon size={24} strokeWidth={2.2} />
                </span>
                <span className="quick-option-text">
                  <strong>{option.title}</strong>
                  <small>{option.subtitle}</small>
                </span>
                <ChevronRight size={20} className="quick-option-arrow" aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <button type="button" className="btn btn-ghost btn-block quick-cancel" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </Sheet>
  )
}
