import { describe, expect, it } from 'vitest'
import type { Settings, Transaction } from '../../types'
import { computeBudgetSummary } from '../budget'

const SETTINGS: Settings = {
  userName: 'Juan',
  monthlyBudget: 1200000,
  uberGoal: null,
  theme: 'light',
  customCategories: [
    { id: 'custom_mascotas', label: 'Mascotas', type: 'expense', icon: 'paw', color: '#7C3AED' },
  ],
  exchangeRates: { usdCop: 4000, cadCop: 3000 },
  exchangeRatesUpdatedAt: null,
  exchangeRatesSource: null,
  accountTransfers: [],
  accountAdjustments: [],
  customAccounts: [],
  fixedExpenses: [
    { id: 'fx_1', categoryId: 'arriendo', amount: 450000 },
    { id: 'fx_2', categoryId: 'servicios', amount: 80000 },
    { id: 'fx_3', categoryId: 'transporte', amount: 120000 },
    { id: 'fx_4', categoryId: 'custom_mascotas', amount: 50000 },
  ],
}

const tx = (
  id: string,
  type: 'income' | 'expense',
  amount: number,
  category: string,
): Transaction => ({
  id,
  type,
  amount,
  currency: 'COP',
  date: '2026-12-26',
  category,
  description: '',
  paymentMethod: 'efectivo',
  accountId: 'cash',
  source: type === 'income' ? 'other' : undefined,
  scope: type === 'expense' ? 'personal' : undefined,
  createdAt: '2026-12-26T12:00:00.000Z',
  updatedAt: '2026-12-26T12:00:00.000Z',
})

describe('presupuesto mensual y gastos fijos', () => {
  const monthTx = [
    tx('i1', 'income', 1200000, 'salario'),
    tx('g1', 'expense', 450000, 'arriendo'),
    tx('g2', 'expense', 40000, 'servicios'),
    tx('g3', 'expense', 200000, 'alimentacion'),
    tx('g4', 'expense', 50000, 'custom_mascotas'),
  ]

  it('calcula gastado, libre y avance de cada gasto fijo', () => {
    const summary = computeBudgetSummary(SETTINGS, monthTx, 'COP', 1200000)
    expect(summary.budget).toBe(1200000)
    expect(summary.spent).toBe(740000)
    expect(summary.free).toBe(460000)
    expect(summary.freeLabel).toBe('Libre')
    expect(summary.budgetPct).toBeCloseTo((740000 / 1200000) * 100, 5)
    expect(summary.fixedPlanned).toBe(700000)
    expect(summary.fixedPaid).toBe(540000)
    expect(summary.fixedRemaining).toBe(160000)
    expect(summary.otherExpenses).toBe(200000)

    const byCategory = new Map(summary.fixed.map((item) => [item.categoryId, item]))
    expect(byCategory.get('arriendo')).toMatchObject({
      label: 'Arriendo / Hogar',
      planned: 450000,
      paid: 450000,
      remaining: 0,
      status: 'paid',
    })
    expect(byCategory.get('servicios')).toMatchObject({
      planned: 80000,
      paid: 40000,
      remaining: 40000,
      status: 'partial',
    })
    expect(byCategory.get('transporte')).toMatchObject({
      planned: 120000,
      paid: 0,
      remaining: 120000,
      status: 'pending',
    })
    expect(byCategory.get('custom_mascotas')).toMatchObject({
      label: 'Mascotas',
      planned: 50000,
      paid: 50000,
      status: 'paid',
    })
  })

  it('sin presupuesto usa el balance (ingresos − gastos) como libre', () => {
    const summary = computeBudgetSummary(
      { ...SETTINGS, monthlyBudget: null },
      monthTx,
      'COP',
      1200000,
    )
    expect(summary.budget).toBeNull()
    expect(summary.freeLabel).toBe('Balance')
    expect(summary.free).toBe(460000)
  })

  it('convierte el presupuesto y los gastos fijos a la moneda de visualización', () => {
    const usdTx = [
      tx('i1', 'income', 300, 'salario'),
      tx('g1', 'expense', 112.5, 'arriendo'),
      tx('g2', 'expense', 10, 'servicios'),
    ]
    const summary = computeBudgetSummary(SETTINGS, usdTx, 'USD', 300)
    expect(summary.budget).toBe(300)
    expect(summary.spent).toBe(122.5)
    expect(summary.free).toBe(177.5)
    expect(summary.fixedPlanned).toBe(175)
    expect(summary.fixedPaid).toBe(122.5)
    expect(summary.fixedRemaining).toBe(52.5)
    expect(summary.fixed.find((item) => item.categoryId === 'arriendo')).toMatchObject({
      planned: 112.5,
      paid: 112.5,
      status: 'paid',
    })
  })
})
