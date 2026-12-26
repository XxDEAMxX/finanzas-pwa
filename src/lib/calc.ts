import type { Transaction } from '../types'
import {
  resolveCategoryForTransaction,
  type CategoryDef,
} from './categories'
import { addMonths, lastNMonths, monthLabel, monthShortYear } from './dates'

export interface MonthSummary {
  month: string
  income: number
  expenses: number
  balance: number
  uberIncome: number
  otherIncome: number
  workExpenses: number
  personalExpenses: number
  /** Ingresos Uber Moto menos gastos de trabajo. */
  uberRealProfit: number
  uberTrips: number
  uberHours: number
  /** Ingreso Uber promedio por viaje (0 si no hay viajes). */
  uberPerTrip: number
  /** Ingreso Uber promedio por hora (0 si no hay horas). */
  uberPerHour: number
  /** (Balance / Ingresos) * 100. */
  savingsRate: number
  count: number
}

export interface CategoryTotal {
  category: CategoryDef
  total: number
  count: number
  pct: number
}

export interface DonutItem {
  id: string
  label: string
  color: string
  total: number
  count: number
  pct: number
}

export function getMonthTransactions(
  transactions: Transaction[],
  monthKey: string,
): Transaction[] {
  return transactions.filter((t) => t.date.startsWith(`${monthKey}-`))
}

export function summarize(
  transactions: Transaction[],
  monthKey = '',
): MonthSummary {
  const summary: MonthSummary = {
    month: monthKey,
    income: 0,
    expenses: 0,
    balance: 0,
    uberIncome: 0,
    otherIncome: 0,
    workExpenses: 0,
    personalExpenses: 0,
    uberRealProfit: 0,
    uberTrips: 0,
    uberHours: 0,
    uberPerTrip: 0,
    uberPerHour: 0,
    savingsRate: 0,
    count: transactions.length,
  }

  for (const tx of transactions) {
    if (tx.type === 'income') {
      summary.income += tx.amount
      if (tx.source === 'uber') {
        summary.uberIncome += tx.amount
        summary.uberTrips += tx.trips ?? 0
        summary.uberHours += tx.hours ?? 0
      } else {
        summary.otherIncome += tx.amount
      }
    } else {
      summary.expenses += tx.amount
      if (tx.scope === 'work') summary.workExpenses += tx.amount
      else summary.personalExpenses += tx.amount
    }
  }

  summary.balance = summary.income - summary.expenses
  summary.uberRealProfit = summary.uberIncome - summary.workExpenses
  summary.uberPerTrip = summary.uberTrips > 0 ? summary.uberIncome / summary.uberTrips : 0
  summary.uberPerHour = summary.uberHours > 0 ? summary.uberIncome / summary.uberHours : 0
  summary.savingsRate = summary.income > 0 ? (summary.balance / summary.income) * 100 : 0
  summary.uberHours = Math.round(summary.uberHours * 100) / 100
  return summary
}

export function summarizeMonth(
  transactions: Transaction[],
  monthKey: string,
): MonthSummary {
  return summarize(getMonthTransactions(transactions, monthKey), monthKey)
}

/** Serie mensual ascendente para los meses indicados. */
export function summarizeMonths(
  transactions: Transaction[],
  months: string[],
): MonthSummary[] {
  return months.map((m) => summarizeMonth(transactions, m))
}

/** Serie de los últimos n meses (ascendente) terminando en endMonth. */
export function trendSeries(
  transactions: Transaction[],
  endMonth: string,
  n = 6,
): MonthSummary[] {
  return summarizeMonths(transactions, lastNMonths(endMonth, n))
}

/** Totales por categoría para un tipo de movimiento, de mayor a menor. */
export function categoryTotals(
  transactions: Transaction[],
  type: 'income' | 'expense',
): CategoryTotal[] {
  const filtered = transactions.filter((t) => t.type === type)
  const total = filtered.reduce((sum, t) => sum + t.amount, 0)
  const map = new Map<string, { category: CategoryDef; total: number; count: number }>()

  for (const tx of filtered) {
    const category = resolveCategoryForTransaction(tx)
    const key = category.id
    const current = map.get(key)
    if (current) {
      current.total += tx.amount
      current.count += 1
    } else {
      map.set(key, { category, total: tx.amount, count: 1 })
    }
  }

  return Array.from(map.values())
    .map((entry) => ({
      ...entry,
      pct: total > 0 ? (entry.total / total) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total)
}

/** Agrupa las categorías menos relevantes en "Otros" para gráficas. */
export function donutItems(totals: CategoryTotal[], maxSlices = 5): DonutItem[] {
  if (totals.length === 0) return []
  const grandTotal = totals.reduce((sum, t) => sum + t.total, 0)
  if (totals.length <= maxSlices) {
    return totals.map((t) => ({
      id: t.category.id,
      label: t.category.label,
      color: t.category.color,
      total: t.total,
      count: t.count,
      pct: grandTotal > 0 ? (t.total / grandTotal) * 100 : 0,
    }))
  }
  const head = totals.slice(0, maxSlices - 1)
  const tail = totals.slice(maxSlices - 1)
  const tailTotal = tail.reduce((sum, t) => sum + t.total, 0)
  const tailCount = tail.reduce((sum, t) => sum + t.count, 0)
  return [
    ...head.map((t) => ({
      id: t.category.id,
      label: t.category.label,
      color: t.category.color,
      total: t.total,
      count: t.count,
      pct: grandTotal > 0 ? (t.total / grandTotal) * 100 : 0,
    })),
    {
      id: '__otros__',
      label: `Otros (${tail.length})`,
      color: '#C3CCC5',
      total: tailTotal,
      count: tailCount,
      pct: grandTotal > 0 ? (tailTotal / grandTotal) * 100 : 0,
    },
  ]
}

/** Totales de todos los meses con datos (sin duplicar). */
export function summarizeAll(transactions: Transaction[]): MonthSummary {
  return summarize(transactions)
}

export function allMonthsWithData(transactions: Transaction[]): string[] {
  const set = new Set<string>()
  for (const tx of transactions) set.add(tx.date.slice(0, 7))
  return Array.from(set).sort()
}

/** Meses continuos entre el primero y el último con datos (ascendente). */
export function monthRange(first: string, last: string): string[] {
  if (!first || !last || first > last) return []
  const out: string[] = []
  let cursor = first
  let guard = 0
  while (cursor <= last && guard < 600) {
    out.push(cursor)
    cursor = addMonths(cursor, 1)
    guard += 1
  }
  return out
}

/** Filas mensuales completas (rellena meses vacíos) para reportes. */
export function completeMonthlySeries(transactions: Transaction[]): MonthSummary[] {
  const months = allMonthsWithData(transactions)
  if (months.length === 0) return []
  return summarizeMonths(transactions, monthRange(months[0], months[months.length - 1]))
}

/** Detalle mensual por categoría para el reporte de Excel. */
export interface CategoryMonthRow {
  month: string
  monthLabel: string
  type: 'income' | 'expense'
  domain: string
  category: string
  categoryId: string
  color: string
  count: number
  total: number
  pct: number
}

export function categoryMonthRows(transactions: Transaction[]): CategoryMonthRow[] {
  const months = allMonthsWithData(transactions)
  const rows: CategoryMonthRow[] = []
  for (const month of months) {
    const txMonth = getMonthTransactions(transactions, month)
    for (const type of ['expense', 'income'] as const) {
      const totals = categoryTotals(txMonth, type)
      for (const t of totals) {
        const domain =
          type === 'income'
            ? t.category.source === 'uber'
              ? 'Uber Moto'
              : 'Otro ingreso'
            : t.category.scope === 'work'
              ? 'Trabajo · Uber Moto'
              : 'Personal'
        rows.push({
          month,
          monthLabel: monthShortYear(month),
          type,
          domain,
          category: t.category.label,
          categoryId: t.category.id,
          color: t.category.color,
          count: t.count,
          total: t.total,
          pct: t.pct,
        })
      }
    }
  }
  return rows
}

export function monthTitle(monthKey: string): string {
  return monthLabel(monthKey)
}

/** Ordena movimientos del más reciente al más antiguo. */
export function sortTransactionsDesc(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    return a.createdAt < b.createdAt ? 1 : -1
  })
}

/** Ordena movimientos del más antiguo al más reciente (para reportes). */
export function sortTransactionsAsc(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1
    return a.createdAt > b.createdAt ? 1 : -1
  })
}
