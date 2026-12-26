import type { LucideIcon } from 'lucide-react'
import type {
  CurrencyCode,
  Settings,
  Transaction,
} from '../types'
import { convertCurrency, roundMoney } from './currencies'
import { getAllCategories } from './categories'

export interface FixedExpenseProgress {
  id: string
  categoryId: string
  label: string
  icon: LucideIcon
  color: string
  planned: number
  paid: number
  remaining: number
  pct: number
  status: 'paid' | 'partial' | 'pending'
}

export interface BudgetSummary {
  /** Presupuesto total del mes en la moneda de visualización (null si no hay). */
  budget: number | null
  spent: number
  /** Libre = presupuesto − gastado; si no hay presupuesto, balance = ingresos − gastado. */
  free: number
  freeLabel: 'Libre' | 'Balance'
  budgetPct: number
  fixed: FixedExpenseProgress[]
  fixedPlanned: number
  fixedPaid: number
  fixedRemaining: number
  fixedPct: number
  otherExpenses: number
}

/**
 * Calcula el avance del presupuesto mensual y de los gastos fijos por categoría.
 * `monthTx` debe venir ya filtrado por moneda y convertido a `displayCurrency`.
 */
export function computeBudgetSummary(
  settings: Settings,
  monthTx: Transaction[],
  displayCurrency: CurrencyCode,
  income: number,
): BudgetSummary {
  const rates = settings.exchangeRates
  const budget =
    settings.monthlyBudget && settings.monthlyBudget > 0
      ? convertCurrency(settings.monthlyBudget, 'COP', displayCurrency, rates)
      : null
  const spent = roundMoney(
    monthTx
      .filter((tx) => tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0),
    displayCurrency,
  )
  const free =
    budget !== null
      ? roundMoney(budget - spent, displayCurrency)
      : roundMoney(income - spent, displayCurrency)
  const freeLabel: BudgetSummary['freeLabel'] = budget !== null ? 'Libre' : 'Balance'
  const budgetPct = budget && budget > 0 ? (spent / budget) * 100 : 0

  const categories = getAllCategories(settings.customCategories ?? [])
  const fixed: FixedExpenseProgress[] = []
  let fixedPlanned = 0
  let fixedPaid = 0
  let fixedRemaining = 0

  for (const item of settings.fixedExpenses ?? []) {
    const category = categories.find(
      (candidate) => candidate.id === item.categoryId && candidate.type === 'expense',
    )
    if (!category) continue
    const planned = convertCurrency(item.amount, 'COP', displayCurrency, rates)
    const paid = roundMoney(
      monthTx
        .filter((tx) => tx.type === 'expense' && tx.category === item.categoryId)
        .reduce((sum, tx) => sum + tx.amount, 0),
      displayCurrency,
    )
    const remaining = Math.max(0, roundMoney(planned - paid, displayCurrency))
    const pct = planned > 0 ? (paid / planned) * 100 : 0
    const status: FixedExpenseProgress['status'] =
      paid >= planned ? 'paid' : paid > 0 ? 'partial' : 'pending'
    fixed.push({
      id: item.id,
      categoryId: item.categoryId,
      label: category.label,
      icon: category.icon,
      color: category.color,
      planned,
      paid,
      remaining,
      pct,
      status,
    })
    fixedPlanned = roundMoney(fixedPlanned + planned, displayCurrency)
    fixedPaid = roundMoney(fixedPaid + paid, displayCurrency)
    fixedRemaining = roundMoney(fixedRemaining + remaining, displayCurrency)
  }

  const fixedPct = fixedPlanned > 0 ? (fixedPaid / fixedPlanned) * 100 : 0
  const otherExpenses = Math.max(0, roundMoney(spent - fixedPaid, displayCurrency))

  return {
    budget,
    spent,
    free,
    freeLabel,
    budgetPct,
    fixed,
    fixedPlanned,
    fixedPaid,
    fixedRemaining,
    fixedPct,
    otherExpenses,
  }
}
