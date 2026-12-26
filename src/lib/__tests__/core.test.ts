import { describe, expect, it } from 'vitest'
import {
  addMonths,
  currentMonthKey,
  dateGroupLabel,
  isValidDateKey,
  lastNMonths,
  monthKeyOf,
  monthLabel,
  monthShortYear,
  toDateKey,
} from '../dates'
import {
  formatCompact,
  formatMoney,
  formatPercent,
  formatSignedMoney,
  parseDecimalInput,
  percentChange,
  sanitizeDigits,
} from '../format'
import {
  categoryTotals,
  categoryMonthRows,
  donutItems,
  summarize,
  summarizeMonth,
  trendSeries,
} from '../calc'
import {
  categoriesFor,
  defaultCategoryId,
  domainLabel,
  paymentLabel,
  resolveCategoryForTransaction,
} from '../categories'
import type { Transaction } from '../../types'

function tx(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amount' | 'date'>): Transaction {
  const now = '2026-12-23T15:00:00.000Z'
  return {
    category: partial.type === 'income' ? 'otros_ingresos' : 'alimentacion',
    description: '',
    paymentMethod: 'efectivo',
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

const SAMPLE: Transaction[] = [
  tx({ id: 'u1', type: 'income', amount: 185000, date: '2026-12-23', source: 'uber', category: 'uber_viajes' }),
  tx({ id: 'u2', type: 'income', amount: 95000, date: '2026-12-19', source: 'uber', category: 'uber_viajes' }),
  tx({ id: 'u3', type: 'income', amount: 30000, date: '2026-12-20', source: 'other', category: 'bonos', paymentMethod: 'transferencia' }),
  tx({ id: 'o1', type: 'income', amount: 620000, date: '2026-12-15', source: 'other', category: 'salario' }),
  tx({ id: 'g1', type: 'expense', amount: 45000, date: '2026-12-23', scope: 'work', category: 'gasolina' }),
  tx({ id: 'g2', type: 'expense', amount: 85000, date: '2026-12-21', scope: 'work', category: 'mantenimiento' }),
  tx({ id: 'g3', type: 'expense', amount: 750000, date: '2026-12-20', scope: 'personal', category: 'arriendo' }),
  tx({ id: 'g4', type: 'expense', amount: 20000, date: '2026-12-22', scope: 'personal', category: 'alimentacion' }),
  tx({ id: 'u4', type: 'income', amount: 410000, date: '2026-11-28', source: 'uber', category: 'uber_viajes' }),
  tx({ id: 'g5', type: 'expense', amount: 38000, date: '2026-11-10', scope: 'work', category: 'gasolina' }),
  tx({ id: 'o2', type: 'income', amount: 580000, date: '2026-11-05', source: 'other', category: 'salario' }),
]

describe('fechas', () => {
  it('maneja correctamente meses y años', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-03', -3)).toBe('2025-12')
    expect(lastNMonths('2026-02', 4)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
  })

  it('valida fechas reales y rechaza imposibles', () => {
    expect(isValidDateKey('2026-12-23')).toBe(true)
    expect(isValidDateKey('2024-02-29')).toBe(true)
    expect(isValidDateKey('2026-02-29')).toBe(false)
    expect(isValidDateKey('2026-13-01')).toBe(false)
    expect(isValidDateKey('23/12/2026')).toBe(false)
  })

  it('etiqueta meses y fechas en español', () => {
    expect(monthLabel('2026-12')).toBe('diciembre de 2026')
    expect(monthShortYear('2026-12')).toBe('dic 2026')
    expect(monthKeyOf('2026-12-23')).toBe('2026-12')
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })

  it('usa Hoy y Ayer según la fecha local', () => {
    expect(dateGroupLabel(toDateKey(new Date()))).toBe('Hoy')
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    expect(dateGroupLabel(toDateKey(yesterday))).toBe('Ayer')
    expect(currentMonthKey()).toMatch(/^\d{4}-\d{2}$/)
  })
})

describe('formato', () => {
  it('formatea pesos colombianos', () => {
    expect(formatMoney(0)).toBe('$ 0')
    expect(formatMoney(1234567)).toBe('$ 1.234.567')
    expect(formatMoney(-4500)).toBe('-$ 4.500')
    expect(formatSignedMoney(15000, 'income')).toBe('+$ 15.000')
    expect(formatSignedMoney(15000, 'expense')).toBe('-$ 15.000')
  })

  it('formatea valores compactos y porcentajes', () => {
    expect(formatCompact(1_200_000)).toBe('$ 1,2 M')
    expect(formatCompact(450000)).toBe('$ 450 mil')
    expect(formatCompact(12500)).toBe('$ 12.500')
    expect(formatPercent(66.7, 0)).toBe('67%')
    expect(formatPercent(-12.34, 1)).toBe('-12,3%')
  })

  it('sanea montos y decimales', () => {
    expect(sanitizeDigits('$ 1.234.567')).toBe('1234567')
    expect(sanitizeDigits('00045')).toBe('45')
    expect(sanitizeDigits('1234567890123', 10)).toBe('1234567890')
    expect(parseDecimalInput('6,5')).toBe(6.5)
    expect(parseDecimalInput('7.25')).toBe(7.25)
    expect(parseDecimalInput('')).toBeNaN()
    expect(parseDecimalInput('6,5,5')).toBeNaN()
    expect(parseDecimalInput('-3')).toBeNaN()
  })

  it('calcula variaciones y evita división por cero', () => {
    expect(percentChange(120, 100)).toBe(20)
    expect(percentChange(50, 100)).toBe(-50)
    expect(percentChange(100, 0)).toBeNull()
    expect(percentChange(-50, -100)).toBeCloseTo(50)
  })
})

describe('cálculos financieros', () => {
  const dec = SAMPLE.filter((t) => t.date.startsWith('2026-12'))

  it('resume ingresos, gastos, ahorro y rendimiento de Uber', () => {
    const s = summarize(dec, '2026-12')
    expect(s.income).toBe(930000)
    expect(s.expenses).toBe(900000)
    expect(s.balance).toBe(30000)
    expect(s.uberIncome).toBe(280000)
    expect(s.otherIncome).toBe(650000)
    expect(s.workExpenses).toBe(130000)
    expect(s.personalExpenses).toBe(770000)
    expect(s.uberRealProfit).toBe(150000)
    // Cada ingreso de la categoría Uber cuenta como un viaje.
    expect(s.uberTrips).toBe(2)
    expect(s.uberPerTrip).toBeCloseTo(280000 / 2)
    expect(s.uberPerHour).toBeUndefined()
    expect(s.uberHours).toBeUndefined()
    expect(s.savingsRate).toBeCloseTo((30000 / 930000) * 100)
    expect(s.count).toBe(8)
  })

  it('maneja meses vacíos sin dividir por cero', () => {
    const s = summarizeMonth(SAMPLE, '2026-10')
    expect(s).toMatchObject({ income: 0, expenses: 0, balance: 0, uberTrips: 0, uberPerTrip: 0, savingsRate: 0, count: 0 })
  })

  it('calcula la ganancia real aunque sea negativa', () => {
    const s = summarize(
      [
        tx({ id: 'a', type: 'income', amount: 100000, date: '2026-12-01', source: 'uber', category: 'uber_viajes' }),
        tx({ id: 'b', type: 'expense', amount: 150000, date: '2026-12-02', scope: 'work', category: 'mantenimiento' }),
      ],
      '2026-12',
    )
    expect(s.uberRealProfit).toBe(-50000)
    expect(s.balance).toBe(-50000)
    expect(s.savingsRate).toBe(-50)
    expect(s.uberPerTrip).toBe(100000) // 1 ingreso de Uber = 1 viaje
  })

  it('agrupa gastos por categoría, ordena y calcula porcentajes', () => {
    const totals = categoryTotals(dec, 'expense')
    expect(totals.map((t) => t.category.id)).toEqual(['arriendo', 'mantenimiento', 'gasolina', 'alimentacion'])
    expect(totals[0].total).toBe(750000)
    expect(totals.reduce((sum, t) => sum + t.pct, 0)).toBeCloseTo(100)
    expect(totals[0].count).toBe(1)
    expect(totals[1].pct).toBeCloseTo((85000 / 900000) * 100)
  })

  it('agrupa categorías menores en Otros para la dona', () => {
    const totals = categoryTotals(dec, 'expense')
    const donut = donutItems(totals, 3)
    expect(donut).toHaveLength(3)
    expect(donut[0].label).toBe('Arriendo / Hogar')
    expect(donut[1].label).toBe('Mantenimiento')
    expect(donut[2].label).toBe('Otros (2)')
    expect(donut[2].total).toBe(65000)
    expect(donut.reduce((sum, d) => sum + d.total, 0)).toBe(900000)
    expect(donut.reduce((sum, d) => sum + d.pct, 0)).toBeCloseTo(100)
    // Si caben todas, no agrupa
    expect(donutItems(totals, 6)).toHaveLength(4)
    expect(donutItems([], 5)).toEqual([])
  })

  it('construye la serie de tendencia de 6 meses', () => {
    const series = trendSeries(SAMPLE, '2026-12', 6)
    expect(series.map((s) => s.month)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
    expect(series[4]).toMatchObject({ income: 990000, expenses: 38000, balance: 952000, uberIncome: 410000, workExpenses: 38000 })
    expect(series[3]).toMatchObject({ income: 0, expenses: 0 })
  })

  it('genera filas mensuales por categoría para Excel', () => {
    const rows = categoryMonthRows(SAMPLE)
    const decExpenseRows = rows.filter((r) => r.month === '2026-12' && r.type === 'expense')
    expect(decExpenseRows).toHaveLength(4)
    expect(decExpenseRows[0]).toMatchObject({ category: 'Arriendo / Hogar', domain: 'Personal', total: 750000, count: 1 })
    const decIncomeRows = rows.filter((r) => r.month === '2026-12' && r.type === 'income')
    expect(decIncomeRows.map((r) => r.category)).toEqual(['Salario', 'Uber', 'Bonos'])
    expect(decIncomeRows[0].pct).toBeCloseTo((620000 / 930000) * 100)
    expect(rows.filter((r) => r.month === '2026-11' && r.type === 'income' && r.categoryId === 'uber_viajes')[0]).toMatchObject({ domain: 'Uber', category: 'Uber', total: 410000 })
  })
})

describe('categorías y etiquetas', () => {
  it('filtra categorías por tipo y ámbito', () => {
    const incomeIds = ['uber_viajes', 'salario', 'negocio', 'ventas', 'bonos', 'propinas', 'prestamo', 'regalo', 'otros_ingresos']
    expect(categoriesFor({ type: 'income' }).map((c) => c.id)).toEqual(incomeIds)
    // Los ingresos son una lista única: Uber es una categoría más.
    expect(categoriesFor({ type: 'income', source: 'uber' }).map((c) => c.id)).toEqual(incomeIds)
    expect(categoriesFor({ type: 'income', source: 'other' }).map((c) => c.id)).toEqual(incomeIds)
    expect(categoriesFor({ type: 'expense', scope: 'work' }).map((c) => c.id)).toEqual([
      'gasolina', 'mantenimiento', 'peajes', 'parqueadero', 'lavado', 'soat', 'celular', 'accesorios', 'otros_trabajo',
    ])
    expect(categoriesFor({ type: 'expense', scope: 'personal' }).map((c) => c.id)).toContain('alimentacion')
  })

  it('elige categorías por defecto y resuelve categorías inválidas', () => {
    expect(defaultCategoryId({ type: 'income', source: 'uber' })).toBe('uber_viajes')
    expect(defaultCategoryId({ type: 'income', source: 'other' })).toBe('otros_ingresos')
    expect(defaultCategoryId({ type: 'expense', scope: 'work' })).toBe('gasolina')
    expect(defaultCategoryId({ type: 'expense', scope: 'personal' })).toBe('alimentacion')
    expect(resolveCategoryForTransaction({ type: 'expense', scope: 'work', category: 'gasolina' }).id).toBe('gasolina')
    // La categoría válida manda sobre un ámbito incoherente.
    expect(resolveCategoryForTransaction({ type: 'expense', scope: 'work', category: 'alimentacion' }).id).toBe('alimentacion')
    expect(resolveCategoryForTransaction({ type: 'expense', scope: 'work', category: 'no_existe' }).id).toBe('otros_trabajo')
    expect(resolveCategoryForTransaction({ type: 'income', source: 'uber', category: 'no_existe' }).id).toBe('uber_viajes')
    // Categorías antiguas de Uber se migran a categorías generales.
    expect(resolveCategoryForTransaction({ type: 'income', source: 'uber', category: 'uber_bonos' }).id).toBe('bonos')
    expect(resolveCategoryForTransaction({ type: 'income', source: 'uber', category: 'uber_propinas' }).id).toBe('propinas')
  })

  it('etiqueta origen, ámbito y métodos de pago', () => {
    expect(domainLabel({ type: 'income', source: 'uber' })).toBe('Uber')
    expect(domainLabel({ type: 'income', source: 'other' })).toBe('Otro ingreso')
    expect(domainLabel({ type: 'expense', scope: 'work' })).toBe('Trabajo · Uber')
    expect(domainLabel({ type: 'expense', scope: 'personal' })).toBe('Personal')
    expect(paymentLabel('nequi')).toBe('Nequi')
    expect(paymentLabel('desconocido')).toBe('Otro')
  })
})
