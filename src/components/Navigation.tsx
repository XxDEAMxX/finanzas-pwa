import {
  ArrowLeftRight,
  ChartColumn,
  House,
  PiggyBank,
  Plus,
  Settings as SettingsIcon,
  ShieldCheck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Tab } from '../types'
import { formatNumber, pluralize } from '../lib/format'
import { Brand } from './Brand'

const NAV_ITEMS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Inicio', icon: House },
  { id: 'movements', label: 'Movimientos', icon: ArrowLeftRight },
  { id: 'savings', label: 'Ahorros', icon: PiggyBank },
  { id: 'insights', label: 'Análisis', icon: ChartColumn },
  { id: 'settings', label: 'Ajustes', icon: SettingsIcon },
]

interface SidebarProps {
  tab: Tab
  count: number
  onNavigate: (tab: Tab) => void
  onNew: () => void
}

export function Sidebar({ tab, count, onNavigate, onNew }: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Barra lateral">
      <button
        type="button"
        className="sidebar-brand-btn"
        onClick={() => onNavigate('home')}
        aria-label="Ruta, ir a Inicio"
      >
        <Brand subtitle="Finanzas personales" markSize={42} />
      </button>

      <button type="button" className="btn btn-lime sidebar-new" onClick={onNew}>
        <Plus size={19} strokeWidth={2.5} aria-hidden="true" />
        Nuevo movimiento
      </button>

      <nav className="side-nav" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`side-nav-item ${active ? 'is-active' : ''}`.trim()}
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
            >
              <span className="side-nav-icon" aria-hidden="true">
                <Icon size={19} strokeWidth={2.2} />
              </span>
              {item.label}
              {active ? <span className="side-nav-dot" aria-hidden="true" /> : null}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-spacer" />

      <div className="sidebar-tip">
        <span className="sidebar-tip-icon" aria-hidden="true">
          <ShieldCheck size={18} />
        </span>
        <div>
          <strong>Tus datos, en tu bolsillo</strong>
          <span>
            {count === 0
              ? 'Sin movimientos todavía'
              : `${formatNumber(count)} ${pluralize(count, 'movimiento guardado', 'movimientos guardados')}`}
          </span>
        </div>
      </div>
      <p className="sidebar-version">Ruta 1.5.0 · Finanzas personales</p>
    </aside>
  )
}

interface BottomNavProps {
  tab: Tab
  onNavigate: (tab: Tab) => void
  onNew: () => void
}

export function BottomNav({ tab, onNavigate, onNew }: BottomNavProps) {
  const left = NAV_ITEMS.slice(0, 2)
  const right = NAV_ITEMS.slice(2)

  const renderItem = (item: (typeof NAV_ITEMS)[number]) => {
    const Icon = item.icon
    const active = tab === item.id
    return (
      <button
        key={item.id}
        type="button"
        className={`bnav-item ${active ? 'is-active' : ''}`.trim()}
        onClick={() => onNavigate(item.id)}
        aria-current={active ? 'page' : undefined}
      >
        <span className="bnav-icon" aria-hidden="true">
          <Icon size={21} strokeWidth={active ? 2.5 : 2} />
        </span>
        <span>{item.label}</span>
      </button>
    )
  }

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {left.map(renderItem)}
      <div className="bnav-fab-slot">
        <button
          type="button"
          className="fab"
          onClick={onNew}
          aria-label="Registrar nuevo movimiento"
        >
          <Plus size={27} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>
      {right.map(renderItem)}
    </nav>
  )
}
