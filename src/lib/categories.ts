import {
  Banknote,
  Bike,
  BriefcaseBusiness,
  Bus,
  CircleDollarSign,
  CirclePlus,
  Cog,
  CreditCard,
  Droplets,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Landmark,
  Lightbulb,
  Milestone,
  MoreHorizontal,
  Shirt,
  ShoppingBag,
  ShieldCheck,
  Smartphone,
  Sparkles,
  SquareParking,
  Store,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import type {
  ExpenseScope,
  IncomeSource,
  PaymentMethod,
  Transaction,
  TxType,
} from '../types'

export interface CategoryDef {
  id: string
  label: string
  type: TxType
  scope?: ExpenseScope
  source?: IncomeSource
  icon: LucideIcon
  color: string
}

export const CATEGORIES: CategoryDef[] = [
  // ── Ingresos ────────────────────────────────────────────────────────
  {
    id: 'uber_viajes',
    label: 'Uber',
    type: 'income',
    source: 'uber',
    icon: Bike,
    color: '#14201B',
  },
  {
    id: 'salario',
    label: 'Salario',
    type: 'income',
    source: 'other',
    icon: BriefcaseBusiness,
    color: '#2563EB',
  },
  {
    id: 'negocio',
    label: 'Negocio',
    type: 'income',
    source: 'other',
    icon: Store,
    color: '#7C3AED',
  },
  {
    id: 'ventas',
    label: 'Ventas',
    type: 'income',
    source: 'other',
    icon: ShoppingBag,
    color: '#DB2777',
  },
  {
    id: 'bonos',
    label: 'Bonos',
    type: 'income',
    source: 'other',
    icon: Sparkles,
    color: '#B58900',
  },
  {
    id: 'propinas',
    label: 'Propinas',
    type: 'income',
    source: 'other',
    icon: HandCoins,
    color: '#0E9F6E',
  },
  {
    id: 'prestamo',
    label: 'Préstamo',
    type: 'income',
    source: 'other',
    icon: Landmark,
    color: '#0891B2',
  },
  {
    id: 'regalo',
    label: 'Regalo',
    type: 'income',
    source: 'other',
    icon: Gift,
    color: '#EA580C',
  },
  {
    id: 'otros_ingresos',
    label: 'Otros',
    type: 'income',
    source: 'other',
    icon: CirclePlus,
    color: '#64748B',
  },
  // ── Gastos del trabajo (Uber) ───────────────────────────────────────
  {
    id: 'gasolina',
    label: 'Gasolina',
    type: 'expense',
    scope: 'work',
    icon: Fuel,
    color: '#EA8A1B',
  },
  {
    id: 'mantenimiento',
    label: 'Mantenimiento',
    type: 'expense',
    scope: 'work',
    icon: Cog,
    color: '#3B82F6',
  },
  {
    id: 'peajes',
    label: 'Peajes',
    type: 'expense',
    scope: 'work',
    icon: Milestone,
    color: '#8B5CF6',
  },
  {
    id: 'parqueadero',
    label: 'Parqueadero',
    type: 'expense',
    scope: 'work',
    icon: SquareParking,
    color: '#0891B2',
  },
  {
    id: 'lavado',
    label: 'Lavado',
    type: 'expense',
    scope: 'work',
    icon: Droplets,
    color: '#0EA5E9',
  },
  {
    id: 'soat',
    label: 'SOAT / Tecno',
    type: 'expense',
    scope: 'work',
    icon: ShieldCheck,
    color: '#4F46E5',
  },
  {
    id: 'celular',
    label: 'Celular / Datos',
    type: 'expense',
    scope: 'work',
    icon: Smartphone,
    color: '#DB2777',
  },
  {
    id: 'accesorios',
    label: 'Repuestos',
    type: 'expense',
    scope: 'work',
    icon: Cog,
    color: '#64748B',
  },
  {
    id: 'otros_trabajo',
    label: 'Otros',
    type: 'expense',
    scope: 'work',
    icon: MoreHorizontal,
    color: '#94A3B8',
  },
  // ── Gastos personales ──────────────────────────────────────────────
  {
    id: 'alimentacion',
    label: 'Alimentación',
    type: 'expense',
    scope: 'personal',
    icon: Utensils,
    color: '#E5484D',
  },
  {
    id: 'arriendo',
    label: 'Arriendo / Hogar',
    type: 'expense',
    scope: 'personal',
    icon: House,
    color: '#0D9488',
  },
  {
    id: 'servicios',
    label: 'Servicios',
    type: 'expense',
    scope: 'personal',
    icon: Lightbulb,
    color: '#EA580C',
  },
  {
    id: 'transporte',
    label: 'Transporte',
    type: 'expense',
    scope: 'personal',
    icon: Bus,
    color: '#65A30D',
  },
  {
    id: 'salud',
    label: 'Salud',
    type: 'expense',
    scope: 'personal',
    icon: HeartPulse,
    color: '#E11D48',
  },
  {
    id: 'educacion',
    label: 'Educación',
    type: 'expense',
    scope: 'personal',
    icon: GraduationCap,
    color: '#2563EB',
  },
  {
    id: 'ocio',
    label: 'Ocio',
    type: 'expense',
    scope: 'personal',
    icon: Gamepad2,
    color: '#9333EA',
  },
  {
    id: 'ropa',
    label: 'Ropa',
    type: 'expense',
    scope: 'personal',
    icon: Shirt,
    color: '#C026D3',
  },
  {
    id: 'familia',
    label: 'Familia',
    type: 'expense',
    scope: 'personal',
    icon: Users,
    color: '#059669',
  },
  {
    id: 'deudas',
    label: 'Deudas',
    type: 'expense',
    scope: 'personal',
    icon: CreditCard,
    color: '#78716C',
  },
  {
    id: 'otros_personal',
    label: 'Otros',
    type: 'expense',
    scope: 'personal',
    icon: MoreHorizontal,
    color: '#94A3B8',
  },
]

const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.id, c]))

/** IDs de versiones anteriores que se migran a las categorías generales. */
export const LEGACY_CATEGORY_ALIASES: Record<string, string> = {
  uber_bonos: 'bonos',
  uber_propinas: 'propinas',
}

export function canonicalCategoryId(id: string): string {
  return LEGACY_CATEGORY_ALIASES[id] ?? id
}

export const FALLBACK_CATEGORIES: Record<
  'uber' | 'other_income' | 'work' | 'personal',
  CategoryDef
> = {
  uber: {
    id: 'uber_viajes',
    label: 'Uber',
    type: 'income',
    source: 'uber',
    icon: Bike,
    color: '#14201B',
  },
  other_income: {
    id: 'otros_ingresos',
    label: 'Otros',
    type: 'income',
    source: 'other',
    icon: CircleDollarSign,
    color: '#64748B',
  },
  work: {
    id: 'otros_trabajo',
    label: 'Otros',
    type: 'expense',
    scope: 'work',
    icon: MoreHorizontal,
    color: '#94A3B8',
  },
  personal: {
    id: 'otros_personal',
    label: 'Otros',
    type: 'expense',
    scope: 'personal',
    icon: MoreHorizontal,
    color: '#94A3B8',
  },
}

export function getCategory(id: string): CategoryDef {
  return CATEGORY_MAP.get(canonicalCategoryId(id)) ?? FALLBACK_CATEGORIES.personal
}

/**
 * Categorías disponibles en el formulario.
 * Los ingresos son una lista única (Uber es una categoría más);
 * los gastos se filtran por ámbito personal o del trabajo.
 */
export function categoriesFor(params: {
  type: TxType
  source?: IncomeSource
  scope?: ExpenseScope
}): CategoryDef[] {
  if (params.type === 'income') {
    return CATEGORIES.filter((c) => c.type === 'income')
  }
  const scope = params.scope ?? 'personal'
  return CATEGORIES.filter((c) => c.type === 'expense' && c.scope === scope)
}

export function defaultCategoryId(params: {
  type: TxType
  source?: IncomeSource
  scope?: ExpenseScope
}): string {
  if (params.type === 'income') {
    return params.source === 'uber' ? 'uber_viajes' : 'otros_ingresos'
  }
  return params.scope === 'work' ? 'gasolina' : 'alimentacion'
}

export function resolveCategoryForTransaction(tx: {
  type: TxType
  source?: IncomeSource
  scope?: ExpenseScope
  category?: string
}): CategoryDef {
  const canonical = tx.category ? canonicalCategoryId(tx.category) : ''
  const found = canonical ? CATEGORY_MAP.get(canonical) : undefined
  if (found && found.type === tx.type) return found
  if (tx.type === 'income') {
    return tx.source === 'uber'
      ? FALLBACK_CATEGORIES.uber
      : FALLBACK_CATEGORIES.other_income
  }
  return tx.scope === 'work'
    ? FALLBACK_CATEGORIES.work
    : FALLBACK_CATEGORIES.personal
}

export const PAYMENT_METHODS: { id: PaymentMethod; label: string; icon: LucideIcon }[] = [
  { id: 'efectivo', label: 'Efectivo', icon: Banknote },
  { id: 'nequi', label: 'Nequi', icon: Smartphone },
  { id: 'daviplata', label: 'Daviplata', icon: Smartphone },
  { id: 'transferencia', label: 'Transferencia', icon: Landmark },
  { id: 'tarjeta', label: 'Tarjeta', icon: CreditCard },
  { id: 'otro', label: 'Otro', icon: CircleDollarSign },
]

const PAYMENT_LABEL_MAP = new Map(PAYMENT_METHODS.map((m) => [m.id, m.label]))

export function paymentLabel(method: PaymentMethod | string): string {
  return PAYMENT_LABEL_MAP.get(method as PaymentMethod) ?? 'Otro'
}

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === 'string' && PAYMENT_LABEL_MAP.has(value as PaymentMethod)
}

/** Etiqueta del origen (ingreso) o ámbito (gasto) de un movimiento. */
export function domainLabel(tx: {
  type: TxType
  source?: IncomeSource
  scope?: ExpenseScope
}): string {
  if (tx.type === 'income') {
    return tx.source === 'uber' ? 'Uber' : 'Otro ingreso'
  }
  return tx.scope === 'work' ? 'Trabajo · Uber' : 'Personal'
}

export function domainShortLabel(tx: {
  type: TxType
  source?: IncomeSource
  scope?: ExpenseScope
}): string {
  if (tx.type === 'income') {
    return tx.source === 'uber' ? 'Uber' : 'Otro ingreso'
  }
  return tx.scope === 'work' ? 'Trabajo' : 'Personal'
}

export type { Transaction }
