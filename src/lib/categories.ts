import {
  Baby,
  Banknote,
  Bike,
  BookOpen,
  Camera,
  BriefcaseBusiness,
  Bus,
  Car,
  Coffee,
  CircleDollarSign,
  CirclePlus,
  Cog,
  CreditCard,
  Droplets,
  Dumbbell,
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
  Music,
  PawPrint,
  PiggyBank,
  Plane,
  Scissors,
  Shirt,
  ShoppingBag,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sparkles,
  SquareParking,
  Star,
  Store,
  Users,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  Tag,
  type LucideIcon,
} from 'lucide-react'
import type {
  CustomCategory,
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
    color: '#4C6FFF',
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

/** Paleta e íconos disponibles para las categorías personalizadas. */
export const CUSTOM_COLOR_OPTIONS = [
  '#E5484D',
  '#EA580C',
  '#EA8A1B',
  '#B58900',
  '#65A30D',
  '#059669',
  '#0D9488',
  '#0891B2',
  '#2563EB',
  '#4C6FFF',
  '#7C3AED',
  '#9333EA',
  '#C026D3',
  '#DB2777',
  '#78716C',
  '#64748B',
] as const

export const CUSTOM_ICON_OPTIONS: { id: string; icon: LucideIcon }[] = [
  { id: 'tag', icon: Tag },
  { id: 'shopping-cart', icon: ShoppingCart },
  { id: 'coffee', icon: Coffee },
  { id: 'car', icon: Car },
  { id: 'bike', icon: Bike },
  { id: 'house', icon: House },
  { id: 'heart', icon: HeartPulse },
  { id: 'briefcase', icon: BriefcaseBusiness },
  { id: 'piggy-bank', icon: PiggyBank },
  { id: 'gift', icon: Gift },
  { id: 'book', icon: BookOpen },
  { id: 'music', icon: Music },
  { id: 'paw', icon: PawPrint },
  { id: 'plane', icon: Plane },
  { id: 'wrench', icon: Wrench },
  { id: 'baby', icon: Baby },
  { id: 'dumbbell', icon: Dumbbell },
  { id: 'gamepad', icon: Gamepad2 },
  { id: 'shirt', icon: Shirt },
  { id: 'smartphone', icon: Smartphone },
  { id: 'star', icon: Star },
  { id: 'zap', icon: Zap },
  { id: 'utensils', icon: Utensils },
  { id: 'bus', icon: Bus },
  { id: 'wallet', icon: Wallet },
  { id: 'banknote', icon: Banknote },
  { id: 'landmark', icon: Landmark },
  { id: 'credit-card', icon: CreditCard },
  { id: 'scissors', icon: Scissors },
  { id: 'camera', icon: Camera },
]

const CUSTOM_ICON_MAP = new Map(CUSTOM_ICON_OPTIONS.map((option) => [option.id, option.icon]))
const DEFAULT_CUSTOM_ICON = Tag

export function isCustomIconId(value: unknown): value is string {
  return typeof value === 'string' && CUSTOM_ICON_MAP.has(value)
}

export function getCustomIcon(id: string | undefined): LucideIcon {
  return (id && CUSTOM_ICON_MAP.get(id)) || DEFAULT_CUSTOM_ICON
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

/** Convierte las categorías del usuario en definiciones usables por la UI. */
export function customCategoryDefs(custom: CustomCategory[] = []): CategoryDef[] {
  return custom.map((category) => ({
    id: category.id,
    label: category.label,
    type: category.type,
    icon: getCustomIcon(category.icon),
    color: category.color,
  }))
}

export function getAllCategories(custom: CustomCategory[] = []): CategoryDef[] {
  return [...CATEGORIES, ...customCategoryDefs(custom)]
}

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
    color: '#4C6FFF',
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

export function getCategory(id: string, custom: CustomCategory[] = []): CategoryDef {
  const canonical = canonicalCategoryId(id)
  const builtin = CATEGORY_MAP.get(canonical)
  if (builtin) return builtin
  const customDef = customCategoryDefs(custom).find((c) => c.id === canonical)
  return customDef ?? FALLBACK_CATEGORIES.personal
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
  custom?: CustomCategory[]
}): CategoryDef[] {
  const customDefs = customCategoryDefs(params.custom ?? []).filter(
    (c) => c.type === params.type,
  )
  if (params.type === 'income') {
    return [...CATEGORIES.filter((c) => c.type === 'income'), ...customDefs]
  }
  const scope = params.scope ?? 'personal'
  // Las categorías propias de gasto están disponibles en Personal y en Trabajo Uber.
  return [...CATEGORIES.filter((c) => c.type === 'expense' && c.scope === scope), ...customDefs]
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

export function resolveCategoryForTransaction(
  tx: {
    type: TxType
    source?: IncomeSource
    scope?: ExpenseScope
    category?: string
  },
  custom: CustomCategory[] = [],
): CategoryDef {
  const canonical = tx.category ? canonicalCategoryId(tx.category) : ''
  if (canonical) {
    const builtin = CATEGORY_MAP.get(canonical)
    if (builtin && builtin.type === tx.type) return builtin
    const customDef = customCategoryDefs(custom).find(
      (c) => c.id === canonical && c.type === tx.type,
    )
    if (customDef) return customDef
  }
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
  { id: 'nu', label: 'Nu', icon: Smartphone },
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
