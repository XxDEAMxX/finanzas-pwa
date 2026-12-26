import { describe, expect, it } from 'vitest'
import type { ExchangeRates, SavingsAccount, SavingsMovement } from '../../types'
import {
  amountToInputValue,
  convertCurrency,
  formatCurrency,
  formatRateLine,
  formatRateValue,
  formatSignedCurrency,
  parseCurrencyAmount,
  rebaseAmountValue,
  roundMoney,
  unitRate,
} from '../currencies'
import { accountBalance, accountMovements, savingsTotals } from '../savings'

const RATES: ExchangeRates = { usdCop: 4000, cadCop: 3000 }

describe('monedas y formato', () => {
  it('formatea COP sin decimales y USD/CAD con dos decimales', () => {
    expect(formatCurrency(1234567, 'COP')).toBe('$ 1.234.567')
    expect(formatCurrency(-50000, 'COP')).toBe('-$ 50.000')
    expect(formatCurrency(1234.5, 'USD')).toBe('US$ 1.234,50')
    expect(formatCurrency(0.5, 'CAD')).toBe('CA$ 0,50')
    expect(formatCurrency(12.345, 'USD')).toBe('US$ 12,35')
    expect(formatSignedCurrency(1200, 'income', 'USD')).toBe('+US$ 1.200,00')
    expect(formatSignedCurrency(1200, 'expense', 'CAD')).toBe('-CA$ 1.200,00')
  })

  it('redondea según la moneda', () => {
    expect(roundMoney(1234.6, 'COP')).toBe(1235)
    expect(roundMoney(12.345, 'USD')).toBe(12.35)
    expect(roundMoney(12.344, 'CAD')).toBe(12.34)
  })

  it('interpreta montos escritos en COP y en dólares', () => {
    expect(parseCurrencyAmount('1.234.567', 'COP')).toBe(1234567)
    expect(parseCurrencyAmount('1234,56', 'USD')).toBe(1234.56)
    expect(parseCurrencyAmount('12,5', 'CAD')).toBe(12.5)
    expect(parseCurrencyAmount('', 'USD')).toBe(0)
    expect(parseCurrencyAmount('abc', 'USD')).toBe(0)
    expect(amountToInputValue(1234.5, 'USD')).toBe('1234,5')
    expect(amountToInputValue(100, 'COP')).toBe('100')
    expect(rebaseAmountValue('1234,56', 'USD', 'COP')).toBe('1235')
    expect(rebaseAmountValue('100', 'COP', 'USD')).toBe('100')
  })
})

describe('conversión entre monedas', () => {
  it('convierte usando COP como moneda base', () => {
    expect(convertCurrency(100, 'USD', 'COP', RATES)).toBe(400000)
    expect(convertCurrency(400000, 'COP', 'USD', RATES)).toBe(100)
    expect(convertCurrency(3000, 'CAD', 'COP', RATES)).toBe(9000000)
    expect(convertCurrency(1, 'USD', 'CAD', RATES)).toBe(1.33)
    expect(convertCurrency(1, 'CAD', 'USD', RATES)).toBe(0.75)
    expect(convertCurrency(50, 'USD', 'USD', RATES)).toBe(50)
  })

  it('calcula la tasa unitaria y evita división por cero', () => {
    expect(unitRate('USD', 'COP', RATES)).toBe(4000)
    expect(unitRate('CAD', 'COP', RATES)).toBe(3000)
    expect(convertCurrency(100, 'USD', 'COP', { usdCop: 0, cadCop: 0 })).toBe(0)
  })

  it('muestra las tasas con precisión suficiente', () => {
    expect(formatRateLine('USD', 'COP', RATES)).toBe('1 USD = $ 4.000')
    expect(formatRateLine('USD', 'CAD', RATES)).toBe('1 USD = CA$ 1,33')
    expect(formatRateLine('COP', 'USD', RATES)).toBe('1 COP = US$ 0,00025')
    expect(formatRateValue(0.0002439024, 'USD')).toBe('US$ 0,000244')
    expect(formatRateValue(0.731707, 'USD')).toBe('US$ 0,7317')
    expect(formatRateValue(3427.8175, 'COP')).toBe('$ 3.427,82')
    expect(unitRate('COP', 'USD', RATES)).toBeCloseTo(0.00025, 8)
  })
})

describe('cuentas de ahorro', () => {
  const accounts: SavingsAccount[] = [
    { id: 'acc_cop', name: 'Ahorro COP', currency: 'COP', initialBalance: 500000, createdAt: '2026-12-01T10:00:00.000Z' },
    { id: 'acc_usd', name: 'Ahorro USD', currency: 'USD', initialBalance: 100, createdAt: '2026-12-01T11:00:00.000Z' },
    { id: 'acc_cad', name: 'Ahorro CAD', currency: 'CAD', initialBalance: 50, createdAt: '2026-12-01T12:00:00.000Z' },
  ]
  const movements: SavingsMovement[] = [
    { id: 'm1', accountId: 'acc_usd', type: 'deposit', amount: 25.5, date: '2026-12-02', note: '', createdAt: '2026-12-02T10:00:00.000Z' },
    { id: 'm2', accountId: 'acc_usd', type: 'withdrawal', amount: 0.5, date: '2026-12-03', note: '', createdAt: '2026-12-03T10:00:00.000Z' },
    { id: 'm3', accountId: 'acc_cad', type: 'withdrawal', amount: 10, date: '2026-12-04', note: '', createdAt: '2026-12-04T10:00:00.000Z' },
    { id: 'm4', accountId: 'acc_cop', type: 'deposit', amount: 100000, date: '2026-12-05', note: '', createdAt: '2026-12-05T10:00:00.000Z' },
  ]

  it('calcula el saldo de cada cuenta y ordena sus movimientos', () => {
    expect(accountBalance(accounts[0], movements)).toBe(600000)
    expect(accountBalance(accounts[1], movements)).toBe(125)
    expect(accountBalance(accounts[2], movements)).toBe(40)
    expect(accountMovements('acc_usd', movements).map((m) => m.id)).toEqual(['m2', 'm1'])
  })

  it('suma totales por moneda y el total general convertido', () => {
    const totals = savingsTotals(accounts, movements, 'COP', RATES)
    expect(totals.native).toEqual({ COP: 600000, USD: 125, CAD: 40 })
    expect(totals.counts).toEqual({ COP: 1, USD: 1, CAD: 1 })
    expect(totals.balances).toEqual({ acc_cop: 600000, acc_usd: 125, acc_cad: 40 })
    // 600.000 + 125*4000 + 40*3000 = 1.220.000
    expect(totals.totalCop).toBe(1220000)
    expect(totals.totalDisplay).toBe(1220000)

    const inUsd = savingsTotals(accounts, movements, 'USD', RATES)
    expect(inUsd.totalDisplay).toBe(305)
  })
})
